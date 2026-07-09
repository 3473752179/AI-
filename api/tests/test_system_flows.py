from fastapi.testclient import TestClient

from api.app.main import app
from api.app.schemas.models import OutlineNode, QuizQuestion


client = TestClient(app)


def test_knowledge_upload_flow(monkeypatch) -> None:
    captured: dict[str, object] = {}

    monkeypatch.setattr("api.app.main.parse_document", lambda _: "第1章 人工智能概述\n用于测试上传流程")
    monkeypatch.setattr("api.app.main.upsert_document", lambda document_id, file_name, content: 3)
    monkeypatch.setattr("api.app.main.save_document_state", lambda document: captured.update(document))

    response = client.post(
        "/api/knowledge/upload",
        files={"file": ("chapter1.txt", b"ai-learning", "text/plain")},
    )

    assert response.status_code == 200
    payload = response.json()
    assert payload["success"] is True
    assert payload["chunkCount"] == 3
    assert captured["fileName"] == "chapter1.txt"


def test_knowledge_upload_handles_pdf_flow(monkeypatch) -> None:
    captured: dict[str, object] = {}

    monkeypatch.setattr("api.app.main.parse_document", lambda _: "PDF 课程资料正文")
    monkeypatch.setattr("api.app.main.upsert_document", lambda document_id, file_name, content: 5)
    monkeypatch.setattr("api.app.main.save_document_state", lambda document: captured.update(document))

    response = client.post(
        "/api/knowledge/upload",
        files={"file": ("chapter1.pdf", b"%PDF-1.4 demo", "application/pdf")},
    )

    assert response.status_code == 200
    payload = response.json()
    assert payload["success"] is True
    assert payload["chunkCount"] == 5
    assert captured["fileType"] == "PDF"


def test_outline_generation_flow(monkeypatch) -> None:
    monkeypatch.setattr(
        "api.app.main.generate_outline_items",
        lambda documents: [
            OutlineNode(id="chapter-1", title="第1章 人工智能", level="chapter", summary="概述"),
            OutlineNode(id="section-1-1", title="1.1 定义", level="section", parent_id="chapter-1", summary="定义"),
        ],
    )

    response = client.post("/api/outline/generate")

    assert response.status_code == 200
    payload = response.json()
    assert len(payload) == 2
    assert payload[0]["level"] == "chapter"


def test_quiz_submit_flow(monkeypatch) -> None:
    monkeypatch.setattr(
        "api.app.main.list_questions",
        lambda: [
            QuizQuestion(
                id="q-1",
                chapter_id="chapter-1",
                difficulty="easy",
                type="single_choice",
                stem="AI 在教育中的核心价值是什么？",
                options=["个性化学习", "替代教师"],
                answer="个性化学习",
                explanation="AI 更适合做个性化辅助。",
            )
        ],
    )

    response = client.post(
        "/api/quiz/submit",
        json={"answers": [{"question_id": "q-1", "user_answer": "个性化学习"}]},
    )

    assert response.status_code == 200
    payload = response.json()
    assert payload["score"] == 100
    assert payload["wrong_questions"] == []


def test_face_login_flow(monkeypatch) -> None:
    monkeypatch.setattr("api.app.main.simple_liveness_from_frames", lambda current, previous: True)
    monkeypatch.setattr("api.app.main.extract_face_template", lambda image: [1.0, 2.0, 3.0])
    monkeypatch.setattr(
        "api.app.main.list_users",
        lambda: [
            {
                "id": "user-1",
                "username": "student",
                "display_name": "课程实验同学",
                "face_template": [1.0, 2.0, 3.2],
            }
        ],
    )
    monkeypatch.setattr("api.app.main.compare_face_templates", lambda stored, incoming: 0.2)

    response = client.post(
        "/api/auth/face/login",
        json={"image_base64": "frame-a", "previous_image_base64": "frame-b"},
    )

    assert response.status_code == 200
    payload = response.json()
    assert payload["success"] is True
    assert payload["user"]["username"] == "student"


def test_voice_command_flow() -> None:
    response = client.post("/api/voice/command", json={"transcript": "请帮我查看进度"})

    assert response.status_code == 200
    payload = response.json()
    assert payload["target_route"] == "/dashboard"
    assert "学习进度" in payload["reply"]
