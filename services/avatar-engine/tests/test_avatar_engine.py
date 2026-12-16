import unittest
from app.engine import LiveTalkingAdapter, MuseTalkAdapter
from app.gpu_monitor import query_gpu_telemetry


class TestAvatarEngine(unittest.TestCase):
    def test_musetalk_lifecycle_and_continuous_interrupt(self) -> None:
        engine = MuseTalkAdapter(upstream_url="")
        created = engine.createSession("avatar_dept_head", "room_report_01", "hxxt-teacher-female")
        sid = created["session_id"]
        self.assertTrue(sid.startswith("av_musetalk_"))

        # 推送 3 个连续音频分片
        for i in range(3):
            res = engine.pushAudio(sid, seq=i + 1, pts_ms=i * 250, duration_ms=250, audio_base64="AAAA", text_segment=f"seg-{i}")
            self.assertEqual(res["accepted_seq"], i + 1)

        expr = engine.setExpression(sid, "serious", 0.9)
        self.assertEqual(expr["expression"], "serious")

        act = engine.playAction(sid, "nod")
        self.assertEqual(act["action"], "nod")

        # 用户打断：必须清空队列并记录打断次数
        inter = engine.interrupt(sid, "user_barge_in")
        self.assertEqual(inter["dropped_frames"], 3)
        self.assertEqual(inter["interrupt_count"], 1)

        status = engine.getStatus(sid)
        self.assertEqual(status["queue_depth"], 0)
        self.assertEqual(status["interrupt_count"], 1)

        closed = engine.closeSession(sid)
        self.assertEqual(closed["status"], "CLOSED")

    def test_livetalking_adapter_and_gpu_monitor(self) -> None:
        engine = LiveTalkingAdapter(upstream_url="")
        created = engine.createSession("avatar_review_panel", "room_report_02")
        self.assertEqual(created["backend"], "livetalking")
        gpu = query_gpu_telemetry()
        self.assertIn("vram_total_mb", gpu)
        self.assertIn("ready_for_realtime_gpu", gpu)


if __name__ == "__main__":
    unittest.main()
