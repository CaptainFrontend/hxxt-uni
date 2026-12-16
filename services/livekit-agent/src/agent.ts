import { config as loadDotenv } from 'dotenv';
import { VoiceSessionBridge } from './voice-session-bridge.js';

loadDotenv();

const AI_PRACTICE_URL = process.env.AI_PRACTICE_BASE_URL ?? 'http://127.0.0.1:3100';
const INTERNAL_SECRET = process.env.INTERNAL_SERVICE_SECRET ?? '';

export function createWorkerBridge(): VoiceSessionBridge {
  if (!INTERNAL_SECRET) {
    throw new Error('INTERNAL_SERVICE_SECRET is required for livekit-agent worker');
  }
  return new VoiceSessionBridge(AI_PRACTICE_URL, INTERNAL_SECRET);
}

// Worker 入口：接入 @livekit/agents 时在此注册房间生命周期、VAD 打断与 ASR/LLM/TTS 管线
if (process.env.LIVEKIT_AGENT_AUTOSTART === 'true') {
  const _bridge = createWorkerBridge();
  console.log('[livekit-agent] Worker bridge initialized, awaiting LiveKit Server dispatch');
}
