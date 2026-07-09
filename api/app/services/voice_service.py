from __future__ import annotations

from api.app.schemas.models import VoiceCommandResponse


def parse_voice_command(transcript: str) -> VoiceCommandResponse:
    command_map = {
        "打开学习": ("/outline", "已打开章节学习页面。"),
        "开始测验": ("/quiz", "已打开在线测验页面。"),
        "查看进度": ("/dashboard", "已展示学习进度面板。"),
        "查看错题": ("/mistakes", "已进入错题复盘页面。"),
    }
    for keyword, (route, reply) in command_map.items():
        if keyword in transcript:
            return VoiceCommandResponse(transcript=transcript, target_route=route, reply=reply)
    return VoiceCommandResponse(
        transcript=transcript,
        target_route="",
        reply="未识别到有效指令，请尝试“打开学习”或“开始测验”。",
    )
