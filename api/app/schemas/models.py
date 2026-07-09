from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field


ChapterStatus = Literal["not_started", "in_progress", "completed"]
QuizDifficulty = Literal["easy", "medium", "hard"]
QuizQuestionType = Literal["single_choice", "true_false"]


class KnowledgeDocument(BaseModel):
    id: str
    file_name: str
    file_type: str
    content: str
    chunk_count: int = 0
    index_status: str = "pending"
    uploaded_at: str = ""
    summary: str = ""


class OutlineNode(BaseModel):
    id: str
    title: str
    level: Literal["chapter", "section"]
    parent_id: str | None = None
    summary: str


class StudyPage(BaseModel):
    heading: str
    content: str


class ChapterStudyContent(BaseModel):
    chapter_id: str
    title: str
    summary: str
    highlights: list[str]
    pages: list[StudyPage]
    source: Literal["deepseek", "fallback"] = "fallback"


class ProgressRecord(BaseModel):
    chapter_id: str
    title: str
    status: ChapterStatus
    updated_at: str = ""


class QuizQuestion(BaseModel):
    id: str
    chapter_id: str
    difficulty: QuizDifficulty
    type: QuizQuestionType
    stem: str
    options: list[str]
    answer: str
    explanation: str


class QuizGenerateRequest(BaseModel):
    chapter_id: str
    difficulty: QuizDifficulty = "medium"
    question_count: int = Field(default=5, ge=1, le=10)
    time_limit_seconds: int = Field(default=300, ge=60, le=3600)


class QuizSubmitItem(BaseModel):
    question_id: str
    user_answer: str


class QuizSubmitRequest(BaseModel):
    answers: list[QuizSubmitItem]


class LoginRequest(BaseModel):
    username: str
    password: str


class RegisterRequest(BaseModel):
    username: str
    display_name: str
    password: str


class FaceCaptureRequest(BaseModel):
    user_id: str
    image_base64: str
    previous_image_base64: str | None = None


class FaceLoginRequest(BaseModel):
    image_base64: str
    previous_image_base64: str | None = None


class VoiceCommandRequest(BaseModel):
    transcript: str


class VoiceCommandResponse(BaseModel):
    transcript: str
    reply: str
    target_route: str = ""
