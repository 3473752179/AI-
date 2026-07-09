from __future__ import annotations

import random
import re

from api.app.schemas.models import QuizDifficulty, QuizQuestion
from api.app.services.llm_service import invoke_json

DIFFICULTY_GUIDANCE = {
    "easy": {
        "label": "基础",
        "focus": "优先考察定义、概念识别、基本作用、直接事实，不要绕弯。",
        "stem_rule": "题干要直白，学生通过记忆和基础理解即可作答。",
        "distractor_rule": "干扰项要明显但不能离谱。",
    },
    "medium": {
        "label": "进阶",
        "focus": "优先考察原理理解、步骤顺序、方法比较、简单应用场景。",
        "stem_rule": "题干需要学生理解知识点之间的关系，再做判断。",
        "distractor_rule": "干扰项应与正确答案相近，具有一定迷惑性。",
    },
    "hard": {
        "label": "挑战",
        "focus": "优先考察综合分析、易错点辨析、条件变化下的方法选择和错误排查。",
        "stem_rule": "题干应体现推理性，避免纯记忆题。",
        "distractor_rule": "干扰项要基于常见误区设计，不能是随便凑的无关表述。",
    },
}

STOPWORDS = {
    "课程",
    "资料",
    "内容",
    "学习",
    "章节",
    "知识点",
    "流程",
    "步骤",
    "功能",
    "作用",
    "系统",
    "页面",
    "模块",
    "操作",
    "配置",
    "开始",
    "结束",
    "相关",
    "问题",
    "分析",
    "进行",
    "使用",
    "通过",
    "以及",
    "其中",
    "需要",
    "可以",
    "通常",
}
FRAGMENT_ENDINGS = set("的了和与及或、由从对将把在按逐并等及其")
ASCII_LIST_RE = re.compile(r"^(?:[A-Za-z][A-Za-z0-9_-]*\s*,\s*){2,}[A-Za-z][A-Za-z0-9_-]*$")
CHINESE_TERM_RE = re.compile(r"[\u4e00-\u9fff]{2,10}")
ENGLISH_TERM_RE = re.compile(r"\b[A-Za-z][A-Za-z0-9_-]{1,24}\b")


def filter_questions(
    questions: list[QuizQuestion],
    chapter_id: str,
    difficulty: QuizDifficulty,
    question_count: int,
) -> list[QuizQuestion]:
    matched = [item for item in questions if item.chapter_id == chapter_id and item.difficulty == difficulty]
    fallback = [item for item in questions if item.chapter_id == chapter_id]
    result = matched or fallback
    return result[:question_count]


def _clean_text(text: str) -> str:
    normalized = re.sub(r"\s+", " ", text.replace("->", "到").replace("-->", "到"))
    normalized = re.sub(r"[•●■◆]+", " ", normalized)
    normalized = re.sub(r"[\"'“”‘’]+", "", normalized)
    return normalized.strip(" ，。；：、 \t\r\n")


def _normalize_option(text: str) -> str:
    cleaned = re.sub(r"^[A-DＡ-Ｄ][\.\:：、\s\)\(]+", "", _clean_text(text))
    return cleaned.strip()


def _dedupe_keep_order(items: list[str]) -> list[str]:
    seen: set[str] = set()
    result: list[str] = []
    for item in items:
        normalized = item.strip()
        if not normalized or normalized in seen:
            continue
        seen.add(normalized)
        result.append(normalized)
    return result


def _normalize_signature(text: str) -> str:
    return re.sub(r"[^A-Za-z0-9\u4e00-\u9fff]", "", text).lower()


def _looks_like_fragment(text: str) -> bool:
    if not text:
        return True
    if len(text) < 8 or len(text) > 88:
        return True
    if ASCII_LIST_RE.fullmatch(text):
        return True
    if text[-1] in FRAGMENT_ENDINGS:
        return True
    if text.count("，") >= 3 and len(text) < 18:
        return True
    return False


def _is_valid_sentence(text: str) -> bool:
    normalized = _clean_text(text)
    if _looks_like_fragment(normalized):
        return False
    if "http" in normalized.lower():
        return False
    if normalized.count("到") >= 3 and len(normalized) < 20:
        return False
    return True


def _extract_sentence_candidates(context_text: str) -> list[str]:
    raw_chunks = re.split(r"[。！？；\n]", context_text)
    candidates = [_clean_text(item) for item in raw_chunks]
    return _dedupe_keep_order([item for item in candidates if _is_valid_sentence(item)])


def _extract_keyword(text: str, chapter_title: str) -> str:
    chapter_signature = _normalize_signature(chapter_title)
    english_terms = [term for term in ENGLISH_TERM_RE.findall(text) if _normalize_option(term).lower() not in {"api", "json"}]
    for term in english_terms:
        normalized = _normalize_signature(term)
        if normalized and normalized not in chapter_signature:
            return term
    for term in CHINESE_TERM_RE.findall(text):
        if term in STOPWORDS:
            continue
        if _normalize_signature(term) in chapter_signature:
            continue
        return term
    return chapter_title.replace("第", "").replace("章", "").strip() or "本章知识点"


def _build_single_choice_distractors(clue: str, difficulty: QuizDifficulty) -> list[str]:
    variants = {
        "easy": [
            f"把{clue}理解为只影响页面配色，与课程方法无关",
            f"认为{clue}只需要记名词，不需要理解具体作用",
            f"将{clue}解释为与本章主题无关的外围设置",
        ],
        "medium": [
            f"认为{clue}可以脱离前置条件单独理解，不必结合步骤关系",
            f"把{clue}看成纯展示概念，不需要考虑应用场景",
            f"认为使用{clue}时不需要分析上下文和输入输出",
        ],
        "hard": [
            f"认为即使误解{clue}的条件限制，也不会影响最终判断",
            f"将{clue}与其他知识点完全割裂，不必进行综合辨析",
            f"认为{clue}出现异常时无需排查，结果依然可靠",
        ],
    }
    return variants[difficulty]


def _build_single_choice_question(
    chapter_id: str,
    chapter_title: str,
    difficulty: QuizDifficulty,
    index: int,
    seed_sentence: str,
    randomizer: random.Random,
) -> QuizQuestion:
    clue = _extract_keyword(seed_sentence, chapter_title)
    stem_map = {
        "easy": f"根据《{chapter_title}》内容，下列哪一项最符合“{clue}”的直接表述？",
        "medium": f"在《{chapter_title}》的学习场景中，以下哪项对“{clue}”的理解更合理？",
        "hard": f"结合《{chapter_title}》中的常见误区，围绕“{clue}”的哪项判断最准确？",
    }
    explanation_map = {
        "easy": f"课程资料对“{clue}”有直接说明，正确选项与原文表述保持一致。",
        "medium": f"本题考察对“{clue}”作用和使用场景的理解，而不是机械记忆名词。",
        "hard": f"本题要求辨析“{clue}”在综合场景下的真实含义，避免落入常见误区。",
    }
    correct_answer = seed_sentence
    options = [correct_answer, *_build_single_choice_distractors(clue, difficulty)]
    options = _dedupe_keep_order([_normalize_option(option) for option in options])[:4]
    randomizer.shuffle(options)
    return QuizQuestion(
        id=f"{chapter_id}-{difficulty}-fallback-sc-{index}",
        chapter_id=chapter_id,
        difficulty=difficulty,
        type="single_choice",
        stem=stem_map[difficulty],
        options=options,
        answer=correct_answer,
        explanation=explanation_map[difficulty],
    )


def _build_true_false_statement(seed_sentence: str, chapter_title: str, difficulty: QuizDifficulty, is_true: bool) -> tuple[str, str, str]:
    clue = _extract_keyword(seed_sentence, chapter_title)
    if is_true:
        explanation = {
            "easy": f"资料中直接提到了“{clue}”的对应内容，因此该判断成立。",
            "medium": f"资料不仅说明了“{clue}”本身，还体现了它与上下文的联系，因此该判断成立。",
            "hard": f"在综合分析场景下，“{clue}”依然是关键判断依据，因此该说法成立。",
        }[difficulty]
        return seed_sentence, "正确", explanation
    false_statement = {
        "easy": f"在《{chapter_title}》中，“{clue}”只是可有可无的背景信息，不属于重点内容。",
        "medium": f"学习《{chapter_title}》时，“{clue}”不需要结合步骤关系理解，单看结果即可。",
        "hard": f"在《{chapter_title}》的复杂场景中，即使误解“{clue}”，也不会影响最终分析结论。",
    }[difficulty]
    explanation = {
        "easy": f"资料中明确强调了“{clue}”的基础作用，因此题干说法错误。",
        "medium": f"本章强调要把“{clue}”放回流程和场景中理解，题干忽略了这一点，因此错误。",
        "hard": f"挑战难度重点就在于辨析关键条件；误解“{clue}”通常会影响最终判断，所以题干错误。",
    }[difficulty]
    return false_statement, "错误", explanation


def _build_true_false_question(
    chapter_id: str,
    chapter_title: str,
    difficulty: QuizDifficulty,
    index: int,
    seed_sentence: str,
) -> QuizQuestion:
    is_true = index % 2 == 0
    statement, answer, explanation = _build_true_false_statement(seed_sentence, chapter_title, difficulty, is_true=is_true)
    return QuizQuestion(
        id=f"{chapter_id}-{difficulty}-fallback-tf-{index}",
        chapter_id=chapter_id,
        difficulty=difficulty,
        type="true_false",
        stem=f"判断题：{statement}",
        options=["正确", "错误"],
        answer=answer,
        explanation=explanation,
    )


def _question_signature(question: QuizQuestion) -> str:
    return "|".join([_normalize_signature(question.stem), *sorted(_normalize_signature(option) for option in question.options)])


def _is_valid_option(option: str) -> bool:
    normalized = _normalize_option(option)
    if _looks_like_fragment(normalized):
        return False
    if len(normalized) < 8 or len(normalized) > 48:
        return False
    return True


def _sanitize_llm_question(
    item: dict,
    chapter_id: str,
    chapter_title: str,
    difficulty: QuizDifficulty,
    index: int,
) -> QuizQuestion | None:
    question_type = str(item.get("type") or "single_choice")
    if question_type not in {"single_choice", "true_false"}:
        question_type = "single_choice"

    stem = _clean_text(str(item.get("stem") or ""))
    explanation = _clean_text(str(item.get("explanation") or "本题依据课程资料生成。"))
    answer = _normalize_option(str(item.get("answer") or ""))
    if len(stem) < 12 or len(stem) > 80 or _looks_like_fragment(stem):
        return None

    if question_type == "true_false":
        if answer not in {"正确", "错误"}:
            return None
        return QuizQuestion(
            id=f"{chapter_id}-{difficulty}-ollama-{index}",
            chapter_id=chapter_id,
            difficulty=difficulty,
            type="true_false",
            stem=stem if stem.startswith("判断题") else f"判断题：{stem}",
            options=["正确", "错误"],
            answer=answer,
            explanation=explanation,
        )

    raw_options = [str(option).strip() for option in (item.get("options") or []) if str(option).strip()]
    options = _dedupe_keep_order([_normalize_option(option) for option in raw_options])
    options = [option for option in options if _is_valid_option(option)]
    if len(options) != 4:
        return None
    if answer not in options:
        return None
    if len({_normalize_signature(option) for option in options}) != 4:
        return None
    return QuizQuestion(
        id=f"{chapter_id}-{difficulty}-ollama-{index}",
        chapter_id=chapter_id,
        difficulty=difficulty,
        type="single_choice",
        stem=stem,
        options=options,
        answer=answer,
        explanation=explanation,
    )


def _invoke_quiz_payload(prompt: str) -> list[dict]:
    payload = invoke_json(prompt)
    if isinstance(payload, list):
        return [item for item in payload if isinstance(item, dict)]
    retry_prompt = f"{prompt}\n\n补充要求：如果上一轮格式不合格，请重新输出全新的 JSON 数组；所有单选题必须是完整句子选项。"
    retry_payload = invoke_json(retry_prompt)
    if isinstance(retry_payload, list):
        return [item for item in retry_payload if isinstance(item, dict)]
    return []


def build_fallback_quiz(
    chapter_id: str,
    chapter_title: str,
    difficulty: QuizDifficulty,
    question_count: int,
    context_text: str,
) -> list[QuizQuestion]:
    randomizer = random.SystemRandom()
    seeds = _extract_sentence_candidates(context_text)
    if not seeds:
        seeds = [
            f"《{chapter_title}》强调学习时要结合课程资料理解核心知识点。",
            f"《{chapter_title}》中的重点内容需要结合场景分析，而不是只记表面概念。",
            f"学习《{chapter_title}》时，应关注概念、流程和适用条件之间的关系。",
        ]
    randomizer.shuffle(seeds)
    questions: list[QuizQuestion] = []
    signatures: set[str] = set()
    for index in range(question_count * 3):
        seed_sentence = seeds[index % len(seeds)]
        question = (
            _build_single_choice_question(chapter_id, chapter_title, difficulty, index + 1, seed_sentence, randomizer)
            if index % 2 == 0
            else _build_true_false_question(chapter_id, chapter_title, difficulty, index + 1, seed_sentence)
        )
        signature = _question_signature(question)
        if signature in signatures:
            continue
        signatures.add(signature)
        questions.append(question)
        if len(questions) >= question_count:
            break
    return questions[:question_count]


def generate_quiz(
    chapter_id: str,
    chapter_title: str,
    difficulty: QuizDifficulty,
    question_count: int,
    context_text: str,
) -> list[QuizQuestion]:
    difficulty_profile = DIFFICULTY_GUIDANCE[difficulty]
    variant_hint = random.SystemRandom().randint(1000, 9999)
    prompt = f"""
你是课程助教，请根据课程资料生成高质量客观题。
要求：
1. 只输出 JSON 数组，不要输出解释文字或 Markdown。
2. 本次组卷序号：{variant_hint}。
3. 生成 {min(question_count + 2, 10)} 道题，系统会自行筛选；题目之间不能重复。
4. 难度为：{difficulty}（{difficulty_profile["label"]}）。
5. 每道题格式：
   {{
     "type":"single_choice 或 true_false",
     "stem":"题干",
     "options":["选项1","选项2","选项3","选项4"] 或 ["正确","错误"],
     "answer":"正确答案",
     "explanation":"简要解析"
   }}
6. 如果是 true_false，options 必须严格为 ["正确","错误"]。
7. 如果是 single_choice，必须返回 4 个完整中文句子选项，不能返回半截短语，不能只返回名词列表，不能返回 A/B/C/D 字母壳子。
8. 题干必须和“{chapter_title}”强相关，不要生成代码补全题、流程箭头拼接题、无上下文缩写题。
9. 优先考察：概念定义、作用、步骤顺序、优缺点、适用场景、易错点。
10. 所有选项都必须语义完整、语法通顺，长度建议 12 到 32 个字。
11. 本次难度专项要求：
    - 考察重点：{difficulty_profile["focus"]}
    - 题干要求：{difficulty_profile["stem_rule"]}
    - 干扰项要求：{difficulty_profile["distractor_rule"]}
12. 如果资料质量一般，请优先生成判断题或基于明确知识点的选择题，不要生造残缺选项。

课程资料：
{context_text[:6000]}
""".strip()
    payload = _invoke_quiz_payload(prompt)
    questions: list[QuizQuestion] = []
    signatures: set[str] = set()
    for index, item in enumerate(payload, start=1):
        question = _sanitize_llm_question(item, chapter_id, chapter_title, difficulty, index)
        if question is None:
            continue
        signature = _question_signature(question)
        if signature in signatures:
            continue
        signatures.add(signature)
        questions.append(question)
        if len(questions) >= question_count:
            return questions

    fallback_questions = build_fallback_quiz(chapter_id, chapter_title, difficulty, question_count, context_text)
    for question in fallback_questions:
        signature = _question_signature(question)
        if signature in signatures:
            continue
        signatures.add(signature)
        questions.append(question)
        if len(questions) >= question_count:
            break
    return questions[:question_count]


def score_quiz(questions: list[QuizQuestion], answers: dict[str, str]) -> dict[str, object]:
    wrong_items = [item for item in questions if answers.get(item.id) != item.answer]
    total = len(questions)
    score = round(((total - len(wrong_items)) / max(total, 1)) * 100)
    return {
        "score": score,
        "total": 100,
        "correct_count": total - len(wrong_items),
        "wrong_questions": wrong_items,
    }
