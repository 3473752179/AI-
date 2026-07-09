from pathlib import Path

from api.app.services.auth_service import compare_face_template, simple_liveness_check, verify_password
from api.app.services.document_parser import parse_document
from api.app.services.knowledge_service import build_outline, chunk_text, generate_outline
from api.app.services.quiz_service import filter_questions, score_quiz
from api.app.schemas.models import KnowledgeDocument
from api.app.services.vector_store import embed_texts
from api.app.services.voice_service import parse_voice_command
from api.app.utils.demo_data import DEMO_DOCUMENTS, DEMO_QUESTIONS


def test_chunk_text_splits_content() -> None:
    chunks = chunk_text("a" * 130, chunk_size=50)
    assert len(chunks) == 3


def test_build_outline_creates_chapters() -> None:
    outline = build_outline(DEMO_DOCUMENTS)
    assert len(outline) >= 2
    assert outline[0].level == "chapter"


def test_generate_outline_falls_back_when_llm_misses_documents(monkeypatch) -> None:
    documents = [
        KnowledgeDocument(id="doc-1", file_name="第一讲.pdf", file_type="pdf", content="A" * 200, chunk_count=1, index_status="indexed", uploaded_at="", summary=""),
        KnowledgeDocument(id="doc-2", file_name="第二讲.docx", file_type="docx", content="B" * 200, chunk_count=1, index_status="indexed", uploaded_at="", summary=""),
        KnowledgeDocument(id="doc-3", file_name="第三讲.pptx", file_type="pptx", content="C" * 200, chunk_count=1, index_status="indexed", uploaded_at="", summary=""),
    ]

    monkeypatch.setattr(
        "api.app.services.knowledge_service.invoke_json",
        lambda prompt: [
            {
                "title": "第 1 章 合并后的主题",
                "summary": "只覆盖了部分文档",
                "sections": [
                    {"title": "1.1 一个小节", "summary": "内容1"},
                    {"title": "1.2 第二个小节", "summary": "内容2"},
                ],
            },
            {
                "title": "第 2 章 另一个主题",
                "summary": "还是不够",
                "sections": [
                    {"title": "2.1 一个小节", "summary": "内容3"},
                    {"title": "2.2 第二个小节", "summary": "内容4"},
                ],
            },
        ],
    )

    outline = generate_outline(documents)
    chapter_titles = [item.title for item in outline if item.level == "chapter"]

    assert len(chapter_titles) == 3
    assert "第 1 章 第一讲" in chapter_titles[0]


def test_parse_document_reads_plain_text(tmp_path: Path) -> None:
    target = tmp_path / "lesson.txt"
    target.write_text("人工智能学习资料", encoding="utf-8")
    assert parse_document(target) == "人工智能学习资料"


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
    assert result.target_route == "/quiz"


def test_embed_texts_falls_back_when_batch_encode_fails(monkeypatch) -> None:
    class FakeVector(list):
        def tolist(self) -> list[float]:
            return list(self)

    class FakeModel:
        def get_sentence_embedding_dimension(self) -> int:
            return 3

        def encode(self, value, normalize_embeddings=True):
            if isinstance(value, list):
                raise TypeError("batch broken")
            return FakeVector([0.1, 0.2, 0.3])

    monkeypatch.setattr("api.app.services.vector_store.EMBED_MODEL", FakeModel())
    vectors = embed_texts(["第一段", "第二段"])

    assert len(vectors) == 2
    assert vectors[0] == [0.1, 0.2, 0.3]
