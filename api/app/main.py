from __future__ import annotations

from pathlib import Path
from uuid import uuid4

from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware

from api.app.config import UPLOAD_DIR, ensure_storage_dirs
from api.app.schemas.models import FaceCaptureRequest, FaceLoginRequest, KnowledgeDocument, LoginRequest, QuizGenerateRequest, QuizSubmitRequest, RegisterRequest, VoiceCommandRequest
from api.app.services.document_parser import parse_document
from api.app.services.face_service import compare_face_templates, extract_face_template, simple_liveness_from_frames
from api.app.services.knowledge_service import build_chapter_content, chapter_id_for_document, generate_outline as generate_outline_items
from api.app.services.quiz_service import filter_questions, generate_quiz as generate_quiz_items, score_quiz
from api.app.services.state_service import create_user, delete_document_state, find_user_by_credentials, init_state, list_documents_state, list_progress, list_questions, list_users, now_text, save_document_state, update_face_template, upsert_questions
from api.app.services.vector_store import delete_document, query_knowledge, upsert_document
from api.app.services.voice_service import parse_voice_command
from api.app.utils.demo_data import DEMO_DOCUMENTS

app = FastAPI(title="AI 学习助手 API", version="2.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:4173", "http://127.0.0.1:4173", "http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

ensure_storage_dirs()
init_state()


def load_knowledge_documents() -> list[KnowledgeDocument]:
    stored_documents = list_documents_state()
    if not stored_documents:
        return list(DEMO_DOCUMENTS)
    return [
        KnowledgeDocument(
            id=item["id"],
            file_name=item["fileName"],
            file_type=item["fileType"],
            content=item.get("content", ""),
            chunk_count=item.get("chunkCount", 0),
            index_status=item.get("indexStatus", "indexed"),
            uploaded_at=item.get("uploadedAt") or item.get("uploaded_at", ""),
            summary=item.get("summary", ""),
        )
        for item in stored_documents
    ]


@app.get("/api/health")
def health_check() -> dict[str, str]:
    return {"status": "ok"}


@app.post("/api/auth/register")
def register(payload: RegisterRequest) -> dict[str, object]:
    if any(user["username"] == payload.username for user in list_users()):
        raise HTTPException(status_code=400, detail="用户名已存在")
    user = create_user(payload.username, payload.display_name, payload.password)
    return {"success": True, "user": {"id": user["id"], "username": user["username"], "displayName": user["display_name"]}}


@app.post("/api/auth/login")
def login(payload: LoginRequest) -> dict[str, object]:
    user = find_user_by_credentials(payload.username, payload.password)
    if not user:
        raise HTTPException(status_code=401, detail="账号或密码错误")
    return {
        "success": True,
        "token": "local-token",
        "user": {"id": user["id"], "username": user["username"], "displayName": user["display_name"]},
    }


@app.post("/api/auth/face/register")
def face_register(payload: FaceCaptureRequest) -> dict[str, object]:
    if not simple_liveness_from_frames(payload.image_base64, payload.previous_image_base64):
        raise HTTPException(status_code=401, detail="活体检测失败，请正视镜头并按提示完成眨眼动作，照片不能注册")
    template = extract_face_template(payload.image_base64)
    user = update_face_template(payload.user_id, template)
    if not user:
        raise HTTPException(status_code=404, detail="用户不存在")
    return {"success": True, "message": "人脸模板已保存", "vectorSize": len(template)}


@app.post("/api/auth/face/login")
def face_login(payload: FaceLoginRequest) -> dict[str, object]:
    if not simple_liveness_from_frames(payload.image_base64, payload.previous_image_base64):
        raise HTTPException(status_code=401, detail="活体检测失败，请正视镜头并完成眨眼动作，照片不能登录")
    incoming = extract_face_template(payload.image_base64)
    matched_user = None
    best_distance = 1e9
    for user in list_users():
        template = user.get("face_template") or []
        if not template:
            continue
        distance = compare_face_templates(template, incoming)
        if distance < best_distance:
            best_distance = distance
            matched_user = user
    if not matched_user or best_distance > 8.0:
        raise HTTPException(status_code=401, detail="人脸比对失败，请改用密码登录")
    return {
        "success": True,
        "message": "人脸识别通过",
        "user": {"id": matched_user["id"], "username": matched_user["username"], "displayName": matched_user["display_name"]},
    }


@app.get("/api/knowledge/documents")
def list_documents() -> list[dict]:
    return list_documents_state()


@app.post("/api/knowledge/upload")
async def upload_document(file: UploadFile = File(...)) -> dict[str, object]:
    suffix = Path(file.filename or "").suffix.lower()
    if suffix not in {".pdf", ".docx", ".txt", ".md", ".pptx"}:
        raise HTTPException(status_code=400, detail="暂不支持该文件格式")
    document_id = f"doc-{uuid4().hex[:10]}"
    target = UPLOAD_DIR / f"{document_id}{suffix}"
    target.write_bytes(await file.read())
    try:
        content = parse_document(target)
        chunk_count = upsert_document(document_id, file.filename or document_id, content)
        uploaded_at = now_text()
        document = {
            "id": document_id,
            "fileName": file.filename,
            "fileType": suffix.replace(".", "").upper(),
            "uploadedAt": uploaded_at,
            "chunkCount": chunk_count,
            "indexStatus": "indexed",
            "summary": (content[:120] + "...") if len(content) > 120 else content,
            "content": content,
            "file_name": file.filename,
            "file_type": suffix.replace(".", ""),
            "uploaded_at": uploaded_at,
            "chunk_count": chunk_count,
            "index_status": "indexed",
        }
        save_document_state(document)
        return {"success": True, "documentId": document_id, "chunkCount": chunk_count, "message": "上传并索引完成"}
    except Exception as error:
        if target.exists():
            target.unlink()
        raise HTTPException(status_code=500, detail=f"文件解析或索引失败：{error}") from error


@app.delete("/api/knowledge/documents/{document_id}")
def remove_document(document_id: str) -> dict[str, object]:
    removed = delete_document_state(document_id)
    delete_document(document_id)
    if not removed:
        raise HTTPException(status_code=404, detail="文档不存在")
    return {"success": True}


@app.post("/api/knowledge/reindex")
def reindex_documents() -> dict[str, object]:
    documents = list_documents_state()
    total_chunks = 0
    for item in documents:
        total_chunks += upsert_document(item["id"], item["fileName"], item.get("content", ""))
    return {"success": True, "message": "索引刷新成功", "chunkCount": total_chunks}


@app.get("/api/knowledge/search")
def search_knowledge(query: str) -> list[dict[str, object]]:
    return query_knowledge(query)


@app.post("/api/outline/generate")
def generate_outline() -> list[dict]:
    return [item.model_dump() for item in generate_outline_items(load_knowledge_documents())]


@app.get("/api/study/chapters/{chapter_id}")
def get_chapter_content(chapter_id: str) -> dict[str, object]:
    documents = load_knowledge_documents()
    source_document = next((document for document in documents if chapter_id == chapter_id_for_document(document.id)), None)
    if source_document:
        chapter_title = source_document.file_name.rsplit(".", 1)[0]
        chapter_summary = source_document.summary or f"围绕《{source_document.file_name}》整理的学习内容。"
        return build_chapter_content(chapter_id, chapter_title, chapter_summary, source_document.content).model_dump()

    outline = generate_outline_items(documents)
    chapter = next((item for item in outline if item.level == "chapter" and item.id == chapter_id), None)
    if not chapter:
        raise HTTPException(status_code=404, detail="章节不存在")
    related_sections = [item for item in outline if item.parent_id == chapter.id]
    retrieval_query = " ".join([chapter.title, chapter.summary] + [item.title for item in related_sections])
    search_hits = query_knowledge(retrieval_query, limit=6)
    context_text = "\n\n".join(str(item.get("content", "")) for item in search_hits if item.get("content"))
    if not context_text:
        context_text = "\n\n".join(document.content for document in documents)
    return build_chapter_content(chapter.id, chapter.title, chapter.summary, context_text).model_dump()


@app.get("/api/progress")
def get_progress() -> list[dict]:
    return [item.model_dump() for item in list_progress()]


@app.post("/api/quiz/generate")
def generate_quiz(payload: QuizGenerateRequest) -> list[dict]:
    documents = load_knowledge_documents()
    source_document = next((document for document in documents if payload.chapter_id == chapter_id_for_document(document.id)), None)
    if source_document:
        chapter_title = source_document.file_name.rsplit(".", 1)[0]
        context_text = source_document.content or source_document.summary
        if context_text:
            try:
                questions = generate_quiz_items(payload.chapter_id, chapter_title, payload.difficulty, payload.question_count, context_text)
            except ValueError as error:
                raise HTTPException(status_code=422, detail=str(error)) from error
            upsert_questions(questions)
            return [item.model_dump() for item in questions]

    outline = generate_outline_items(documents)
    chapter = next((item for item in outline if item.level == "chapter" and item.id == payload.chapter_id), None)
    chapter_title = chapter.title if chapter else payload.chapter_id
    search_hits = query_knowledge(f"{chapter_title} {payload.difficulty}", limit=6)
    context_text = "\n\n".join(str(item.get("content", "")) for item in search_hits if item.get("content"))
    if not context_text:
        context_text = "\n\n".join(document.content for document in documents)
    if context_text:
        try:
            questions = generate_quiz_items(payload.chapter_id, chapter_title, payload.difficulty, payload.question_count, context_text)
        except ValueError as error:
            raise HTTPException(status_code=422, detail=str(error)) from error
        upsert_questions(questions)
    else:
        raise HTTPException(status_code=422, detail="知识库中暂无可用于大模型出题的内容，请先上传课程资料并完成索引。")
    return [item.model_dump() for item in questions]


@app.post("/api/quiz/submit")
def submit_quiz(payload: QuizSubmitRequest) -> dict[str, object]:
    questions = list_questions()
    answer_map = {item.question_id: item.user_answer for item in payload.answers}
    selected = [question for question in questions if question.id in answer_map]
    result = score_quiz(selected, answer_map)
    result["wrong_questions"] = [item.model_dump() for item in result["wrong_questions"]]
    return result


@app.post("/api/voice/command")
def voice_command(payload: VoiceCommandRequest) -> dict[str, str]:
    return parse_voice_command(payload.transcript).model_dump()
