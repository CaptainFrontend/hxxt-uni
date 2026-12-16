import os
import subprocess
from dataclasses import dataclass, asdict
from typing import Dict, Any


@dataclass
class GpuTelemetry:
    available: bool
    name: str
    vram_total_mb: int
    vram_used_mb: int
    utilization_percent: int
    min_required_vram_mb: int
    ready_for_realtime_gpu: bool
    note: str


def query_gpu_telemetry() -> Dict[str, Any]:
    min_vram = int(os.environ.get("AVATAR_MIN_VRAM_MB", "8192"))
    try:
        output = subprocess.check_output(
            [
                "nvidia-smi",
                "--query-gpu=name,memory.total,memory.used,utilization.gpu",
                "--format=csv,noheader,nounits",
            ],
            stderr=subprocess.DEVNULL,
            timeout=3,
            text=True,
        ).strip()
        first_line = output.splitlines()[0]
        parts = [p.strip() for p in first_line.split(",")]
        name = parts[0]
        total_mb = int(float(parts[1]))
        used_mb = int(float(parts[2]))
        util = int(float(parts[3]))
        ready = total_mb >= min_vram
        note = (
            "GPU VRAM meets realtime MuseTalk/LiveTalking threshold"
            if ready
            else f"GPU VRAM ({total_mb}MB) < required ({min_vram}MB); realtime video rendering requires >=8GB VRAM node or upstream GPU service"
        )
        return asdict(
            GpuTelemetry(
                available=True,
                name=name,
                vram_total_mb=total_mb,
                vram_used_mb=used_mb,
                utilization_percent=util,
                min_required_vram_mb=min_vram,
                ready_for_realtime_gpu=ready,
                note=note,
            )
        )
    except Exception as exc:
        return asdict(
            GpuTelemetry(
                available=False,
                name="none",
                vram_total_mb=0,
                vram_used_mb=0,
                utilization_percent=0,
                min_required_vram_mb=min_vram,
                ready_for_realtime_gpu=False,
                note=f"nvidia-smi unavailable: {exc}",
            )
        )
