const DASHSCOPE_TTS_URL =
  'https://dashscope.aliyuncs.com/api/v1/services/aigc/multimodal-generation/generation';

const SUPPORTED_QWEN_VOICES = new Set(['Cherry', 'Serena', 'Ethan', 'Marcus', 'Dylan']);

export function normalizeQwenVoice(voiceId?: string): string {
  if (voiceId && SUPPORTED_QWEN_VOICES.has(voiceId)) {
    return voiceId;
  }
  return 'Cherry';
}

export class QwenTtsClient {
  public constructor(
    private readonly apiKey: string,
    private readonly fetchImpl: typeof fetch = fetch,
    private readonly timeoutMs = 8000,
  ) {}

  public async synthesize(
    text: string,
    voiceId?: string,
  ): Promise<{ audio_base64: string; mime_type: string; voice: string } | null> {
    if (!this.apiKey.trim() || !text.trim()) {
      return null;
    }

    const voice = normalizeQwenVoice(voiceId);
    const clipped = text.replace(/\s+/g, ' ').trim().slice(0, 450);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const res = await this.fetchImpl(DASHSCOPE_TTS_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify({
          model: 'qwen3-tts-flash',
          input: {
            text: clipped,
            voice,
            language_type: 'Chinese',
          },
        }),
        signal: controller.signal,
      });
      if (!res.ok) {
        return null;
      }
      const data = (await res.json()) as { output?: { audio?: { url?: string } } };
      const audioUrl = data.output?.audio?.url;
      if (!audioUrl) {
        return null;
      }

      const audioRes = await this.fetchImpl(audioUrl, { signal: controller.signal });
      if (!audioRes.ok) {
        return null;
      }
      const buf = Buffer.from(await audioRes.arrayBuffer());
      return {
        audio_base64: buf.toString('base64'),
        mime_type: 'audio/wav',
        voice,
      };
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }
}
