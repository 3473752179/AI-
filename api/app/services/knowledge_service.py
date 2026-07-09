from __future__ import annotations

from collections import defaultdict
from typing import Iterable

from api.app.schemas.models import ChapterStudyContent, KnowledgeDocument, OutlineNode, StudyPage
from api.app.services.llm_service import invoke_json


def chunk_text(text: str, chunk_size: int = 60) -> list[str]:
    normalized = " ".join(text.split())
    if not normalized:
        return []
    return [normalized[index : index + chunk_size] for index in range(0, len(normalized), chunk_size)]


def _collect_context(documents: list[KnowledgeDocument], max_chars: int = 6000) -> str:
    merged: list[str] = []
    current_size = 0
    for document in documents:
        block = f"文档标题：{document.file_name}\n文档内容：{document.content.strip()}\n"
        if current_size + len(block) > max_chars:
            remain = max_chars - current_size
            if remain > 80:
                merged.append(block[:remain])
            break
        merged.append(block)
        current_size += len(block)
    return "\n\n".join(merged).strip()


def build_outline(documents: Iterable[KnowledgeDocument]) -> list[OutlineNode]:
    grouped: dict[str, list[KnowledgeDocument]] = defaultdict(list)
    for document in documents:
        grouped[document.file_type.lower()].append(document)

    outline: list[OutlineNode] = []
    counter = 1
    for file_type, docs in grouped.items():
        chapter_id = f"chapter-{counter}"
        titles = "、".join(doc.file_name for doc in docs)
        outline.append(
            OutlineNode(
                id=chapter_id,
                title=f"第 {counter} 章 {file_type.upper()} 课程资料梳理",
                level="chapter",
                summary=f"围绕 {titles} 提炼的课程知识概览。",
            )
        )
        for section_index, doc in enumerate(docs, start=1):
            outline.append(
                OutlineNode(
                    id=f"{chapter_id}-section-{section_index}",
                    title=f"{counter}.{section_index} {doc.file_name}",
                    level="section",
                    parent_id=chapter_id,
                    summary=doc.content[:36],
                )
            )
        counter += 1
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
3. 至少生成 2 个章节；每个章节至少 2 个小节。
4. 标题要逻辑清晰，适合作为课程学习大纲。

课程资料：
{_collect_context(document_list)}
""".strip()
    payload = invoke_json(prompt)
    if not isinstance(payload, list):
        return build_outline(document_list)
    outline: list[OutlineNode] = []
    for chapter_index, chapter in enumerate(payload, start=1):
        if not isinstance(chapter, dict):
            continue
        chapter_title = str(chapter.get("title") or f"第 {chapter_index} 章 课程主题")
        chapter_summary = str(chapter.get("summary") or "根据课程资料生成的章节概述。")
        chapter_id = f"chapter-{chapter_index}"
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
                source="ollama",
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
