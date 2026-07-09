from __future__ import annotations

from datetime import datetime
from uuid import uuid4

from api.app.config import DOCS_FILE, QUIZ_FILE, USERS_FILE, ensure_storage_dirs
from api.app.repositories.json_store import read_json, write_json
from api.app.schemas.models import ProgressRecord, QuizQuestion
from api.app.utils.demo_data import DEMO_PROGRESS, DEMO_QUESTIONS


def now_text() -> str:
    return datetime.now().strftime("%Y-%m-%d %H:%M:%S")


def init_state() -> None:
    ensure_storage_dirs()
    read_json(
        USERS_FILE,
        [
            {
                "id": "user-demo",
                "username": "student",
                "display_name": "课程实验同学",
                "password": "123456",
                "face_template": [],
            }
        ],
    )
    read_json(DOCS_FILE, [])
    read_json(
        QUIZ_FILE,
        {
            "progress": [item.model_dump() for item in DEMO_PROGRESS],
            "questions": [item.model_dump() for item in DEMO_QUESTIONS],
            "attempts": [],
            "mistakes": [],
        },
    )


def list_users() -> list[dict]:
    return read_json(USERS_FILE, [])


def save_users(users: list[dict]) -> None:
    write_json(USERS_FILE, users)


def create_user(username: str, display_name: str, password: str) -> dict:
    users = list_users()
    user = {
        "id": f"user-{uuid4().hex[:8]}",
        "username": username,
        "display_name": display_name,
        "password": password,
        "face_template": [],
    }
    users.append(user)
    save_users(users)
    return user


def find_user_by_credentials(username: str, password: str) -> dict | None:
    return next((item for item in list_users() if item["username"] == username and item["password"] == password), None)


def update_face_template(user_id: str, template: list[float]) -> dict | None:
    users = list_users()
    updated_user = None
    for user in users:
        if user["id"] == user_id:
            user["face_template"] = template
            updated_user = user
            break
    save_users(users)
    return updated_user


def list_documents_state() -> list[dict]:
    return read_json(DOCS_FILE, [])


def save_document_state(document: dict) -> None:
    documents = list_documents_state()
    documents = [item for item in documents if item["id"] != document["id"]]
    documents.insert(0, document)
    write_json(DOCS_FILE, documents)


def delete_document_state(document_id: str) -> dict | None:
    documents = list_documents_state()
    removed = next((item for item in documents if item["id"] == document_id), None)
    write_json(DOCS_FILE, [item for item in documents if item["id"] != document_id])
    return removed


def list_progress() -> list[ProgressRecord]:
    payload = read_json(QUIZ_FILE, {})
    return [ProgressRecord(**item) for item in payload.get("progress", [])]


def save_progress(items: list[ProgressRecord]) -> None:
    payload = read_json(QUIZ_FILE, {})
    payload["progress"] = [item.model_dump() for item in items]
    write_json(QUIZ_FILE, payload)


def list_questions() -> list[QuizQuestion]:
    payload = read_json(QUIZ_FILE, {})
    return [QuizQuestion(**item) for item in payload.get("questions", [])]


def save_questions(items: list[QuizQuestion]) -> None:
    payload = read_json(QUIZ_FILE, {})
    payload["questions"] = [item.model_dump() for item in items]
    write_json(QUIZ_FILE, payload)


def upsert_questions(items: list[QuizQuestion]) -> None:
    current = {item.id: item for item in list_questions()}
    for item in items:
        current[item.id] = item
    save_questions(list(current.values()))
