import base64
import os
import subprocess
import tempfile
from typing import Optional


def synthesize_zh_wav_base64(text: str) -> Optional[str]:
    """
    在 Windows 本地开发机上使用系统自带中文 SAPI (Microsoft Huihui Desktop)
    将 AI 回复实时合成为 WAV base64，确保浏览器端可稳定播放真实中文语音。
    非 Windows 或无语音引擎环境返回 None（交由上游云端/私有 TTS 服务处理）。
    """
    clean_text = text.strip().replace("\r", " ").replace("\n", " ")
    if not clean_text or os.name != "nt":
        return None

    # 覆盖完整回复长度，避免尾部文字无语音
    clipped = clean_text[:450]
    tmp_path = ""
    try:
        fd, tmp_path = tempfile.mkstemp(suffix=".wav", prefix="hxxt_tts_")
        os.close(fd)
        ps_script = (
            "Add-Type -AssemblyName System.Speech; "
            "$s = New-Object System.Speech.Synthesis.SpeechSynthesizer; "
            "try { $s.SelectVoice('Microsoft Huihui Desktop') } catch {}; "
            "$s.Rate = 2; "
            "$s.SetOutputToWaveFile($env:HXXT_TTS_OUT); "
            "$s.Speak($env:HXXT_TTS_TEXT); "
            "$s.Dispose();"
        )
        env = os.environ.copy()
        env["HXXT_TTS_OUT"] = tmp_path
        env["HXXT_TTS_TEXT"] = clipped
        subprocess.run(
            ["powershell", "-NoProfile", "-Command", ps_script],
            env=env,
            check=True,
            timeout=8,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
        with open(tmp_path, "rb") as f:
            raw = f.read()
        return base64.b64encode(raw).decode("ascii") if raw else None
    except Exception:
        return None
    finally:
        if tmp_path and os.path.exists(tmp_path):
            try:
                os.remove(tmp_path)
            except OSError:
                pass
