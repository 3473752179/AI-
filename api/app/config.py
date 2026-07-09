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

DEEPSEEK_BASE_URL = os.getenv("DEEPSEEK_BASE_URL", "https://api.deepseek.com")
DEEPSEEK_MODEL = os.getenv("DEEPSEEK_MODEL", "deepseek-chat")
DEEPSEEK_API_KEY = os.getenv("DEEPSEEK_API_KEY", "").strip()
DEEPSEEK_TIMEOUT = int(os.getenv("DEEPSEEK_TIMEOUT", "120"))
DEEPSEEK_ENABLED = os.getenv("DEEPSEEK_ENABLED", "true").strip().lower() not in {"0", "false", "no"}


def ensure_storage_dirs() -> None:
    for path in [DATA_DIR, UPLOAD_DIR, CHROMA_DIR, STATE_DIR]:
        path.mkdir(parents=True, exist_ok=True)
