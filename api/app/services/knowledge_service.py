from __future__ import annotations

from typing import Iterable

from api.app.schemas.models import ChapterStudyContent, KnowledgeDocument, OutlineNode, StudyPage
from api.app.services.llm_service import invoke_json


def chunk_text(text: str, chunk_size: int = 60) -> list[str]:
    normalized = " ".join(text.split())
    if not normalized:
        return []
    return [normalized[index : index + chunk_size] for index in range(0, len(normalized), chunk_size)]


def _collect_context(documents: list[KnowledgeDocument], max_chars: int = 6000) -> str:
    if not documents:
        return ""

    merged: list[str] = []
    doc_count = max(1, len(documents))
    # Spread context budget across all documents so a single oversized file
    # does not crowd out the rest of the knowledge base.
    per_doc_budget = max(400, max_chars // doc_count)

    for index, document in enumerate(documents, start=1):
        title = document.file_name.strip() or "未命名文档"
        content = " ".join(document.content.strip().split())
        if not content:
            continue
        excerpt = content[:per_doc_budget]
        merged.append(f"[文档{index}] 文档标题：{title}\n文档内容：{excerpt}")

    combined = "\n\n".join(merged).strip()
    return combined[:max_chars]


def _document_stem(file_name: str) -> str:
    cleaned = file_name.strip()
    if "." in cleaned:
        cleaned = cleaned.rsplit(".", 1)[0]
    return cleaned or "课程资料"


def chapter_id_for_document(document_id: str) -> str:
    return f"chapter-{document_id}"


def build_outline(documents: Iterable[KnowledgeDocument]) -> list[OutlineNode]:
    document_list = list(documents)
    outline: list[OutlineNode] = []
    for counter, document in enumerate(document_list, start=1):
        chapter_id = chapter_id_for_document(document.id)
        chapter_title = _document_stem(document.file_name)
        normalized_content = " ".join((document.content or document.summary or chapter_title).split())
        section_chunks = chunk_text(normalized_content, 140)
        if len(section_chunks) < 2:
            section_chunks = [
                normalized_content[:140] or "课程重点概览",
                normalized_content[140:280] or document.summary or "关键知识补充",
            ]

        outline.append(
            OutlineNode(
                id=chapter_id,
                title=f"第 {counter} 章 {chapter_title}",
                level="chapter",
                summary=document.summary[:120] or f"围绕《{document.file_name}》整理的课程知识概览。",
            )
        )
        for section_index, section_content in enumerate(section_chunks[:4], start=1):
            outline.append(
                OutlineNode(
                    id=f"{chapter_id}-section-{section_index}",
                    title=f"{counter}.{section_index} {chapter_title} 要点 {section_index}",
                    level="section",
                    parent_id=chapter_id,
                    summary=section_content[:60] or f"{chapter_title} 的关键知识点整理。",
                )
            )
    return outline


def generate_outline(documents: Iterable[KnowledgeDocument]) -> list[OutlineNode]:
    document_list = list(documents)
    if not document_list:
        return []
    prompt = f"""
你是课程助教。请根据课程资料生成章、节两级课程大纲。
要求：
1. 只输出 JSON 数组，不要输出解释。
2. JSON 数组中的每一项是一个章节对象，格式为：
   {{"title":"第 1 章 xxx","summary":"章节概述","sections":[{{"title":"1.1 xxx","summary":"小节概述"}}]}}
3. 必须严格按文档顺序输出，当前共有 {len(document_list)} 份文档，就输出 {len(document_list)} 个章节，不能合并文档，不能打乱顺序。
4. 每个章节对应一份文档，每个章节至少 2 个小节。
5. 标题要逻辑清晰，适合作为课程学习大纲。

课程资料：
{_collect_context(document_list)}
""".strip()
    payload = invoke_json(prompt)
    if not isinstance(payload, list):
        return build_outline(document_list)
    outline: list[OutlineNode] = []
    if len(payload) != len(document_list):
        return build_outline(document_list)
    for chapter_index, chapter in enumerate(payload, start=1):
        if not isinstance(chapter, dict):
            continue
        source_document = document_list[chapter_index - 1]
        chapter_title = str(chapter.get("title") or f"第 {chapter_index} 章 课程主题")
        chapter_summary = str(chapter.get("summary") or "根据课程资料生成的章节概述。")
        chapter_id = chapter_id_for_document(source_document.id)
        outline.append(
            OutlineNode(
                id=chapter_id,
                title=chapter_title,
                level="chapter",
                summary=chapter_summary,
            )
        )
        sections = chapter.get("sections") or []
        if not isinstance(sections, list):
            sections = []
        for section_index, section in enumerate(sections[:8], start=1):
            if not isinstance(section, dict):
                continue
            outline.append(
                OutlineNode(
                    id=f"{chapter_id}-section-{section_index}",
                    title=str(section.get("title") or f"{chapter_index}.{section_index} 关键知识点"),
                    level="section",
                    parent_id=chapter_id,
                    summary=str(section.get("summary") or "根据课程资料提炼的小节摘要。"),
                )
            )
    chapter_count = len([item for item in outline if item.level == "chapter"])
    if chapter_count != len(document_list):
        return build_outline(document_list)
    return outline or build_outline(document_list)


def build_chapter_content(
    chapter_id: str,
    chapter_title: str,
    chapter_summary: str,
    context_text: str,
) -> ChapterStudyContent:
    normalized_context = " ".join(context_text.split())
    prompt = f"""
你是 AI 学习助手，请根据课程资料生成学生可直接阅读的章节学习内容。
要求：
1. 只输出 JSON 对象，不要输出解释或 Markdown。
2. 返回格式：
   {{"summary":"章节总结","highlights":["要点1","要点2","要点3"],"pages":[{{"heading":"小标题","content":"80-160字内容"}}]}}
3. highlights 返回 3 到 5 条。
4. pages 返回 3 到 4 个学习片段。
5. 内容要贴合“{chapter_title}”。

章节名称：{chapter_title}
章节概述：{chapter_summary}
课程资料：
{normalized_context[:6000]}
""".strip()
    payload = invoke_json(prompt)
    if isinstance(payload, dict):
        highlights_raw = payload.get("highlights") or []
        pages_raw = payload.get("pages") or []
        highlights = [str(item).strip() for item in highlights_raw if str(item).strip()][:5]
        pages = [
            StudyPage(
                heading=str(item.get("heading") or f"学习片段 {index}"),
                content=str(item.get("content") or ""),
            )
            for index, item in enumerate(pages_raw, start=1)
            if isinstance(item, dict) and str(item.get("content") or "").strip()
        ][:4]
        if highlights and pages:
            return ChapterStudyContent(
                chapter_id=chapter_id,
                title=chapter_title,
                summary=str(payload.get("summary") or chapter_summary or "已根据知识库生成章节学习内容。"),
                highlights=highlights,
                pages=pages,
                source="deepseek",
            )
    fallback_chunks = chunk_text(normalized_context or chapter_summary or chapter_title, 140)
    fallback_pages = [
        StudyPage(heading=f"学习片段 {index}", content=content)
        for index, content in enumerate(fallback_chunks[:3] or [chapter_summary or "暂无章节内容"], start=1)
    ]
    fallback_highlights = [item.strip("，。； ") for item in fallback_chunks[:4] if item.strip("，。； ")]
    return ChapterStudyContent(
        chapter_id=chapter_id,
        title=chapter_title,
        summary=chapter_summary or "已根据现有知识库内容整理出章节摘要。",
        highlights=fallback_highlights[:4] or [chapter_title, "知识点梳理", "复习提示"],
        pages=fallback_pages,
        source="fallback",
    )
