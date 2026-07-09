from __future__ import annotations

import json
import re
from functools import lru_cache
from typing import Any

from api.app.config import OLLAMA_BASE_URL, OLLAMA_ENABLED, OLLAMA_MODEL, OLLAMA_TIMEOUT

try:
    from langchain_ollama import ChatOllama
except ImportError:  # pragma: no cover - optional dependency for local LLM mode
    ChatOllama = None


JSON_BLOCK_RE = re.compile(r"```(?:json)?\s*(.*?)```", re.DOTALL)


@lru_cache(maxsize=1)
def get_chat_model() -> Any | None:
    if not OLLAMA_ENABLED or ChatOllama is None:
        return None
    return ChatOllama(
        model=OLLAMA_MODEL,
        base_url=OLLAMA_BASE_URL,
        temperature=0.3,
        num_predict=1200,
        timeout=OLLAMA_TIMEOUT,
    )


def _extract_json_block(raw_text: str) -> str:
    fenced = JSON_BLOCK_RE.search(raw_text)
    if fenced:
        return fenced.group(1).strip()
    start = min([index for index in (raw_text.find("["), raw_text.find("{")) if index != -1], default=-1)
    if start == -1:
        return raw_text.strip()
    end = max(raw_text.rfind("]"), raw_text.rfind("}"))
    if end == -1 or end <= start:
        return raw_text[start:].strip()
    return raw_text[start : end + 1].strip()


def invoke_json(prompt: str) -> Any | None:
    chat_model = get_chat_model()
    if chat_model is None:
        return None
    try:
        response = chat_model.invoke(prompt)
    except Exception:
        return None
    content = getattr(response, "content", str(response))
    payload = _extract_json_block(content)
    try:
        return json.loads(payload)
    except json.JSONDecodeError:
        return None


def llm_ready() -> bool:
    return get_chat_model() is not None
