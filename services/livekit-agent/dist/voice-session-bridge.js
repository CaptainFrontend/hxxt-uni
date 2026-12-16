/**
 * 语音会话桥接器：负责将 LiveKit 语音轮次转录同步至 ai-practice 统一会话，
 * 并支持用户语音打断（AbortController 取消当前 TTS/LLM 播放流）
 */
export class VoiceSessionBridge {
    aiPracticeBaseUrl;
    internalSecret;
    fetchImpl;
    currentTurnAbort = null;
    constructor(aiPracticeBaseUrl, internalSecret, fetchImpl = fetch) {
        this.aiPracticeBaseUrl = aiPracticeBaseUrl;
        this.internalSecret = internalSecret;
        this.fetchImpl = fetchImpl;
    }
    beginAssistantTurn() {
        this.interruptAssistant();
        this.currentTurnAbort = new AbortController();
        return this.currentTurnAbort.signal;
    }
    interruptAssistant() {
        if (this.currentTurnAbort) {
            this.currentTurnAbort.abort();
            this.currentTurnAbort = null;
        }
    }
    async syncTranscript(payload) {
        const res = await this.fetchImpl(`${this.aiPracticeBaseUrl.replace(/\/+$/, '')}/internal/practice/voice/transcript`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'x-service-secret': this.internalSecret,
            },
            body: JSON.stringify(payload),
        });
        if (!res.ok) {
            const text = await res.text().catch(() => '');
            throw new Error(`Failed to sync voice transcript (${res.status}): ${text}`);
        }
    }
}
