from api.app.services.auth_service import compare_face_template, simple_liveness_check, verify_password
from api.app.services.knowledge_service import build_outline, chunk_text
from api.app.services.quiz_service import filter_questions, score_quiz
from api.app.services.voice_service import parse_voice_command
from api.app.utils.demo_data import DEMO_DOCUMENTS, DEMO_QUESTIONS


def test_chunk_text_splits_content() -> None:
    chunks = chunk_text("a" * 130, chunk_size=50)
    assert len(chunks) == 3


def test_build_outline_creates_chapters() -> None:
    outline = build_outline(DEMO_DOCUMENTS)
    assert len(outline) >= 2
    assert outline[0].level == "chapter"


def test_filter_questions_returns_requested_count() -> None:
    result = filter_questions(DEMO_QUESTIONS, "chapter-2", "easy", 1)
    assert len(result) == 1
    assert result[0].chapter_id == "chapter-2"


def test_score_quiz_calculates_wrong_questions() -> None:
    selected = DEMO_QUESTIONS[:2]
    answers = {"q-1": "个性化学习支持", "q-2": "错误"}
    result = score_quiz(selected, answers)
    assert result["score"] == 50
    assert len(result["wrong_questions"]) == 1


def test_auth_helpers_work() -> None:
    assert verify_password("student", "123456") is True
    assert compare_face_template([8, 6, 9], [8, 6, 8]) is True
    assert simple_liveness_check("blink") is True


def test_voice_command_parser_returns_route() -> None:
    result = parse_voice_command("请帮我开始测验")
    assert result["target_route"] == "/quiz"
