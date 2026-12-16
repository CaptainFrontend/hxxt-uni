import abc
import json
import os
import time
import urllib.request
import urllib.error
import uuid
from dataclasses import dataclass, field, asdict
from typing import Any, Dict, List, Optional

from app.gpu_monitor import query_gpu_telemetry


PRESET_AVATARS: List[Dict[str, Any]] = [
    {
        "avatar_id": "avatar_direct_manager",
        "name": "陈主管（直属领导）",
        "role_code": "direct_manager",
        "voice_id": "hxxt-mentor-male",
        "default_expression": "attentive",
        "engine_supported": ["musetalk", "livetalking"],
    },
    {
        "avatar_id": "avatar_dept_head",
        "name": "林总监（部门负责人）",
        "role_code": "dept_head",
        "voice_id": "hxxt-teacher-female",
        "default_expression": "focused",
        "engine_supported": ["musetalk", "livetalking"],
    },
    {
        "avatar_id": "avatar_review_panel",
        "name": "周评委（评审领导小组）",
        "role_code": "review_panel",
        "voice_id": "hxxt-mentor-male",
        "default_expression": "serious",
        "engine_supported": ["musetalk", "livetalking"],
    },
]


@dataclass
class AudioFramePacket:
    seq: int
    pts_ms: int
    duration_ms: int
    sample_rate: int
    text_segment: str


@dataclass
class AvatarSessionState:
    session_id: str
    backend: str
    avatar_id: str
    voice_id: str
    room_name: str
    status: str = "READY"  # READY / SPEAKING / INTERRUPTED / DEGRADED / CLOSED
    expression: str = "neutral"
    current_action: str = "idle"
    webrtc_track_ref: str = ""
    queued_frames: List[AudioFramePacket] = field(default_factory=list)
    processed_chunks: int = 0
    interrupt_count: int = 0
    last_pts_ms: int = 0
    upstream_connected: bool = False
    degraded_reason: str = ""
    created_at: float = field(default_factory=time.time)
    updated_at: float = field(default_factory=time.time)


class AvatarEngine(abc.ABC):
    """统一数字人引擎抽象接口（TASK-E 强制 7 方法）"""

    @abc.abstractmethod
    def createSession(
        self,
        avatar_id: str,
        room_name: str,
        voice_id: str = "hxxt-teacher-female",
    ) -> Dict[str, Any]:
        raise NotImplementedError

    @abc.abstractmethod
    def pushAudio(
        self,
        session_id: str,
        seq: int,
        pts_ms: int,
        duration_ms: int,
        audio_base64: str,
        text_segment: str = "",
        sample_rate: int = 16000,
    ) -> Dict[str, Any]:
        raise NotImplementedError

    @abc.abstractmethod
    def setExpression(self, session_id: str, expression: str, intensity: float = 0.8) -> Dict[str, Any]:
        raise NotImplementedError

    @abc.abstractmethod
    def playAction(self, session_id: str, action: str) -> Dict[str, Any]:
        raise NotImplementedError

    @abc.abstractmethod
    def interrupt(self, session_id: str, reason: str = "user_barge_in") -> Dict[str, Any]:
        raise NotImplementedError

    @abc.abstractmethod
    def closeSession(self, session_id: str) -> Dict[str, Any]:
        raise NotImplementedError

    @abc.abstractmethod
    def getStatus(self, session_id: str) -> Dict[str, Any]:
        raise NotImplementedError


class BaseHttpAvatarAdapter(AvatarEngine):
    def __init__(self, backend_name: str, upstream_url: str) -> None:
        self.backend_name = backend_name
        self.upstream_url = upstream_url.rstrip("/")
        self._sessions: Dict[str, AvatarSessionState] = {}

    def _get_or_raise(self, session_id: str) -> AvatarSessionState:
        state = self._sessions.get(session_id)
        if state is None:
            raise KeyError(f"Avatar session not found: {session_id}")
        return state

    def _post_upstream(self, path: str, payload: Dict[str, Any]) -> Optional[Dict[str, Any]]:
        if not self.upstream_url:
            return None
        req = urllib.request.Request(
            f"{self.upstream_url}{path}",
            data=json.dumps(payload).encode("utf-8"),
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=3) as resp:
                return json.loads(resp.read().decode("utf-8"))
        except (urllib.error.URLError, TimeoutError, ValueError):
            return None

    def createSession(
        self,
        avatar_id: str,
        room_name: str,
        voice_id: str = "hxxt-teacher-female",
    ) -> Dict[str, Any]:
        gpu = query_gpu_telemetry()
        session_id = f"av_{self.backend_name}_{uuid.uuid4().hex[:10]}"
        upstream_resp = self._post_upstream(
            "/sessions",
            {"session_id": session_id, "avatar_id": avatar_id, "room_name": room_name, "voice_id": voice_id},
        )
        upstream_ok = upstream_resp is not None
        degraded_reason = ""
        status = "READY"
        if not upstream_ok and not gpu["ready_for_realtime_gpu"]:
            status = "DEGRADED"
            degraded_reason = gpu["note"]

        state = AvatarSessionState(
            session_id=session_id,
            backend=self.backend_name,
            avatar_id=avatar_id,
            voice_id=voice_id,
            room_name=room_name,
            status=status,
            webrtc_track_ref=f"livekit://{room_name}/avatar_{session_id}",
            upstream_connected=upstream_ok,
            degraded_reason=degraded_reason,
        )
        self._sessions[session_id] = state
        return self._serialize(state)

    def pushAudio(
        self,
        session_id: str,
        seq: int,
        pts_ms: int,
        duration_ms: int,
        audio_base64: str,
        text_segment: str = "",
        sample_rate: int = 16000,
    ) -> Dict[str, Any]:
        state = self._get_or_raise(session_id)
        if state.status == "CLOSED":
            raise RuntimeError("Cannot push audio to closed avatar session")

        packet = AudioFramePacket(
            seq=seq,
            pts_ms=pts_ms,
            duration_ms=duration_ms,
            sample_rate=sample_rate,
            text_segment=text_segment,
        )
        state.queued_frames.append(packet)
        state.processed_chunks += 1
        state.last_pts_ms = pts_ms + duration_ms
        if state.status != "DEGRADED":
            state.status = "SPEAKING"
        state.updated_at = time.time()

        self._post_upstream(
            f"/sessions/{session_id}/audio",
            {
                "seq": seq,
                "pts_ms": pts_ms,
                "duration_ms": duration_ms,
                "audio_base64": audio_base64,
                "sample_rate": sample_rate,
            },
        )
        return {
            "session_id": state.session_id,
            "accepted_seq": seq,
            "pts_ms": pts_ms,
            "queue_depth": len(state.queued_frames),
            "status": state.status,
            "webrtc_track_ref": state.webrtc_track_ref,
        }

    def setExpression(self, session_id: str, expression: str, intensity: float = 0.8) -> Dict[str, Any]:
        state = self._get_or_raise(session_id)
        state.expression = expression
        state.updated_at = time.time()
        self._post_upstream(
            f"/sessions/{session_id}/expression",
            {"expression": expression, "intensity": intensity},
        )
        return {"session_id": session_id, "expression": expression, "intensity": intensity}

    def playAction(self, session_id: str, action: str) -> Dict[str, Any]:
        state = self._get_or_raise(session_id)
        state.current_action = action
        state.updated_at = time.time()
        self._post_upstream(f"/sessions/{session_id}/action", {"action": action})
        return {"session_id": session_id, "action": action}

    def interrupt(self, session_id: str, reason: str = "user_barge_in") -> Dict[str, Any]:
        state = self._get_or_raise(session_id)
        dropped = len(state.queued_frames)
        state.queued_frames.clear()
        state.interrupt_count += 1
        state.current_action = "listening"
        if state.status != "DEGRADED":
            state.status = "INTERRUPTED"
        state.updated_at = time.time()
        self._post_upstream(f"/sessions/{session_id}/interrupt", {"reason": reason})
        return {
            "session_id": session_id,
            "dropped_frames": dropped,
            "interrupt_count": state.interrupt_count,
            "status": state.status,
        }

    def closeSession(self, session_id: str) -> Dict[str, Any]:
        state = self._get_or_raise(session_id)
        state.queued_frames.clear()
        state.status = "CLOSED"
        state.updated_at = time.time()
        self._post_upstream(f"/sessions/{session_id}/close", {})
        return {"session_id": session_id, "status": "CLOSED"}

    def getStatus(self, session_id: str) -> Dict[str, Any]:
        state = self._get_or_raise(session_id)
        return self._serialize(state)

    def _serialize(self, state: AvatarSessionState) -> Dict[str, Any]:
        data = asdict(state)
        data["queue_depth"] = len(state.queued_frames)
        data.pop("queued_frames", None)
        return data


class MuseTalkAdapter(BaseHttpAvatarAdapter):
    def __init__(self, upstream_url: Optional[str] = None) -> None:
        super().__init__(
            backend_name="musetalk",
            upstream_url=upstream_url if upstream_url is not None else os.environ.get("MUSETALK_UPSTREAM_URL", ""),
        )


class LiveTalkingAdapter(BaseHttpAvatarAdapter):
    def __init__(self, upstream_url: Optional[str] = None) -> None:
        super().__init__(
            backend_name="livetalking",
            upstream_url=upstream_url if upstream_url is not None else os.environ.get("LIVETALKING_UPSTREAM_URL", ""),
        )


def create_avatar_engine(backend: Optional[str] = None) -> AvatarEngine:
    selected = (backend or os.environ.get("AVATAR_ENGINE_BACKEND", "musetalk")).lower()
    if selected == "livetalking":
        return LiveTalkingAdapter()
    return MuseTalkAdapter()
