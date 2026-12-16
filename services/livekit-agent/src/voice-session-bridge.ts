export interface VoiceTranscriptSyncPayload {
  session_id: string;
  user_id: number;
  speaker: 'user' | 'assistant';
  content: string;
  audio_duration?: number;
  provider?: string;
  model?: string;
}

/**
 * 语音会话桥接器：负责将 LiveKit 语音轮次转录同步至 ai-practice 统一会话，
 * 并支持用户语音打断（AbortController 取消当前 TTS/LLM 播放流）
 */
export class VoiceSessionBridge {
  private currentTurnAbort: AbortController | null = null;

  constructor(
    private readonly aiPracticeBaseUrl: string,
    private readonly internalSecret: string,
    private readonly fetchImpl: typeof fetch = fetch,
  ) {}

  public beginAssistantTurn(): AbortSignal {
    this.interruptAssistant();
    this.currentTurnAbort = new AbortController();
    return this.currentTurnAbort.signal;
  }

  public interruptAssistant(): void {
    if (this.currentTurnAbort) {
      this.currentTurnAbort.abort();
      this.currentTurnAbort = null;
    }
  }

  public async syncTranscript(payload: VoiceTranscriptSyncPayload): Promise<void> {
    const res = await this.fetchImpl(
      `${this.aiPracticeBaseUrl.replace(/\/+$/, '')}/internal/practice/voice/transcript`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-service-secret': this.internalSecret,
        },
        body: JSON.stringify(payload),
      },
    );

    if (!res.ok) {
      const text = await res.text().catch(() => '');
      throw new Error(`Failed to sync voice transcript (${res.status}): ${text}`);
    }
  }
}
