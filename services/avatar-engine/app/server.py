import json
import os
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from typing import Any, Dict

from app.engine import PRESET_AVATARS, create_avatar_engine
from app.gpu_monitor import query_gpu_telemetry
from app.tts_local import synthesize_zh_wav_base64

ENGINE = create_avatar_engine()


class AvatarHttpHandler(BaseHTTPRequestHandler):
    def _send_json(self, status_code: int, payload: Dict[str, Any]) -> None:
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status_code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def _read_json(self) -> Dict[str, Any]:
        length = int(self.headers.get("Content-Length", "0"))
        if length <= 0:
            return {}
        raw = self.rfile.read(length).decode("utf-8")
        return json.loads(raw) if raw.strip() else {}

    def log_message(self, format: str, *args: Any) -> None:
        return

    def do_GET(self) -> None:
        if self.path == "/health":
            self._send_json(200, {"status": "ok", "service": "avatar-engine", "gpu": query_gpu_telemetry()})
            return
        if self.path == "/gpu":
            self._send_json(200, {"code": 0, "data": query_gpu_telemetry()})
            return
        if self.path == "/avatars":
            self._send_json(200, {"code": 0, "data": {"list": PRESET_AVATARS}})
            return
        if self.path.startswith("/sessions/") and self.path.endswith("/status"):
            session_id = self.path.split("/")[2]
            try:
                self._send_json(200, {"code": 0, "data": ENGINE.getStatus(session_id)})
            except KeyError as exc:
                self._send_json(404, {"code": 40401, "message": str(exc), "data": None})
            return
        self._send_json(404, {"code": 40401, "message": "Not found", "data": None})

    def do_POST(self) -> None:
        try:
            body = self._read_json()
            if self.path == "/tts":
                text = str(body.get("text", "")).strip()
                audio_b64 = synthesize_zh_wav_base64(text)
                if not audio_b64:
                    self._send_json(503, {"code": 50301, "message": "Local TTS unavailable", "data": None})
                    return
                self._send_json(200, {"code": 0, "data": {"audio_base64": audio_b64, "mime_type": "audio/wav"}})
                return

            if self.path == "/sessions":
                data = ENGINE.createSession(
                    avatar_id=str(body.get("avatar_id", "avatar_dept_head")),
                    room_name=str(body.get("room_name", "default_room")),
                    voice_id=str(body.get("voice_id", "hxxt-teacher-female")),
                )
                self._send_json(200, {"code": 0, "data": data})
                return

            parts = [p for p in self.path.split("/") if p]
            if len(parts) == 3 and parts[0] == "sessions":
                session_id, action_name = parts[1], parts[2]
                if action_name == "audio":
                    data = ENGINE.pushAudio(
                        session_id=session_id,
                        seq=int(body.get("seq", 0)),
                        pts_ms=int(body.get("pts_ms", 0)),
                        duration_ms=int(body.get("duration_ms", 200)),
                        audio_base64=str(body.get("audio_base64", "")),
                        text_segment=str(body.get("text_segment", "")),
                        sample_rate=int(body.get("sample_rate", 16000)),
                    )
                    self._send_json(200, {"code": 0, "data": data})
                    return
                if action_name == "expression":
                    data = ENGINE.setExpression(
                        session_id=session_id,
                        expression=str(body.get("expression", "neutral")),
                        intensity=float(body.get("intensity", 0.8)),
                    )
                    self._send_json(200, {"code": 0, "data": data})
                    return
                if action_name == "action":
                    data = ENGINE.playAction(
                        session_id=session_id,
                        action=str(body.get("action", "nod")),
                    )
                    self._send_json(200, {"code": 0, "data": data})
                    return
                if action_name == "interrupt":
                    data = ENGINE.interrupt(
                        session_id=session_id,
                        reason=str(body.get("reason", "user_barge_in")),
                    )
                    self._send_json(200, {"code": 0, "data": data})
                    return
                if action_name == "close":
                    data = ENGINE.closeSession(session_id=session_id)
                    self._send_json(200, {"code": 0, "data": data})
                    return

            self._send_json(404, {"code": 40401, "message": "Not found", "data": None})
        except KeyError as exc:
            self._send_json(404, {"code": 40401, "message": str(exc), "data": None})
        except Exception as exc:
            self._send_json(400, {"code": 40001, "message": str(exc), "data": None})


def run_server() -> None:
    host = os.environ.get("AVATAR_HOST", "0.0.0.0")
    port = int(os.environ.get("AVATAR_PORT", "3200"))
    server = ThreadingHTTPServer((host, port), AvatarHttpHandler)
    print(f"avatar-engine listening on http://{host}:{port}", flush=True)
    server.serve_forever()


if __name__ == "__main__":
    run_server()
