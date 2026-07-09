from __future__ import annotations

import os
from pathlib import Path


PROJECT_ROOT = Path(__file__).resolve().parents[2]
DATA_DIR = PROJECT_ROOT / "api" / "data"
UPLOAD_DIR = DATA_DIR / "uploads"
CHROMA_DIR = DATA_DIR / "chroma"
STATE_DIR = DATA_DIR / "state"

USERS_FILE = STATE_DIR / "users.json"
DOCS_FILE = STATE_DIR / "documents.json"
QUIZ_FILE = STATE_DIR / "quiz.json"

OLLAMA_BASE_URL = os.getenv("OLLAMA_BASE_URL", "http://127.0.0.1:11434")
OLLAMA_MODEL = os.getenv("OLLAMA_MODEL", "qwen2.5:3b")
OLLAMA_TIMEOUT = int(os.getenv("OLLAMA_TIMEOUT", "120"))
OLLAMA_ENABLED = os.getenv("OLLAMA_ENABLED", "true").strip().lower() not in {"0", "false", "no"}


def ensure_storage_dirs() -> None:
    for path in [DATA_DIR, UPLOAD_DIR, CHROMA_DIR, STATE_DIR]:
        path.mkdir(parents=True, exist_ok=True)
