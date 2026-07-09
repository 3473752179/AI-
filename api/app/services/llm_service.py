from __future__ import annotations

import json
import re
from typing import Any

import httpx

from api.app.config import DEEPSEEK_API_KEY, DEEPSEEK_BASE_URL, DEEPSEEK_ENABLED, DEEPSEEK_MODEL, DEEPSEEK_TIMEOUT


JSON_BLOCK_RE = re.compile(r"```(?:json)?\s*(.*?)```", re.DOTALL)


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
    if not llm_ready():
        return None
    endpoint = f"{DEEPSEEK_BASE_URL.rstrip('/')}/chat/completions"
    payload = {
        "model": DEEPSEEK_MODEL,
        "messages": [
            {
                "role": "system",
                "content": "你是 AI 学习助手的后端生成服务。请严格按用户要求输出结构化 JSON，不要输出多余说明。",
            },
            {"role": "user", "content": prompt},
        ],
        "temperature": 0.3,
    }
    try:
        with httpx.Client(timeout=DEEPSEEK_TIMEOUT) as client:
            response = client.post(
                endpoint,
                headers={
                    "Authorization": f"Bearer {DEEPSEEK_API_KEY}",
                    "Content-Type": "application/json",
                },
                json=payload,
            )
            response.raise_for_status()
            data = response.json()
    except Exception:
        return None
    content = (
        data.get("choices", [{}])[0]
        .get("message", {})
        .get("content", "")
    )
    payload = _extract_json_block(str(content))
    try:
        return json.loads(payload)
    except json.JSONDecodeError:
        return None


def llm_ready() -> bool:
    return DEEPSEEK_ENABLED and bool(DEEPSEEK_API_KEY)
