export interface QwenTtsResult {
  audioUrl: string;
  mimeType: string;
  voice: string;
  model: string;
}

export interface VideoTtsSynthesizer {
  synthesize(text: string, voiceId?: string): Promise<QwenTtsResult | null>;
}

export interface DashScopeQwenTtsOptions {
  apiKey: string;
  model?: string;
  baseUrl?: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

const DEFAULT_TTS_MODEL = 'qwen-audio-3.1-tts-plus';
const SPEECH_SYNTHESIZER_URL =
  'https://dashscope.aliyuncs.com/api/v1/services/audio/tts/SpeechSynthesizer';
const MULTIMODAL_TTS_URL =
  'https://dashscope.aliyuncs.com/api/v1/services/aigc/multimodal-generation/generation';

const AUDIO_31_VOICE_MAP: Record<string, string> = {
  'hxxt-teacher-female': 'longanhuan_v3.1',
  'hxxt-mentor-male': 'longanhuan_v3.1',
  'hxxt-student-neutral': 'longanhuan_v3.1',
  avatar_dept_head: 'longanhuan_v3.1',
  avatar_direct_manager: 'longanhuan_v3.1',
  avatar_review_panel: 'longanhuan_v3.1',
};

const LEGACY_QWEN3_VOICE_MAP: Record<string, string> = {
  'hxxt-teacher-female': 'Cherry',
  'hxxt-mentor-male': 'Ethan',
  'hxxt-student-neutral': 'Chelsie',
  avatar_dept_head: 'Cherry',
  avatar_direct_manager: 'Ethan',
  avatar_review_panel: 'Serena',
};

function isLegacyQwen3TtsModel(model: string): boolean {
  return model.startsWith('qwen3-tts');
}

export function resolveDashScopeVoice(voiceId?: string, model = DEFAULT_TTS_MODEL): string {
  const legacy = isLegacyQwen3TtsModel(model);
  const defaultVoice = legacy ? 'Cherry' : 'longanhuan_v3.1';
  const voiceMap = legacy ? LEGACY_QWEN3_VOICE_MAP : AUDIO_31_VOICE_MAP;

  if (!voiceId) {
    return defaultVoice;
  }
  const trimmed = voiceId.trim();
  if (!trimmed) {
    return defaultVoice;
  }
  return voiceMap[trimmed] ?? trimmed;
}

function normalizeAudioUrl(url: string): string {
  if (url.startsWith('http://dashscope-result-') && url.includes('.aliyuncs.com/')) {
    return `https://${url.slice('http://'.length)}`;
  }
  return url;
}

export class DashScopeQwenTtsClient implements VideoTtsSynthesizer {
  private readonly apiKey: string;
  private readonly model: string;
  private readonly baseUrl: string;
  private readonly timeoutMs: number;
  private readonly fetchImpl: typeof fetch;

  public constructor(options: DashScopeQwenTtsOptions) {
    this.apiKey = options.apiKey;
    this.model = options.model ?? DEFAULT_TTS_MODEL;
    this.baseUrl =
      options.baseUrl ??
      (isLegacyQwen3TtsModel(this.model) ? MULTIMODAL_TTS_URL : SPEECH_SYNTHESIZER_URL);
    this.timeoutMs = options.timeoutMs ?? 8_000;
    this.fetchImpl = options.fetchImpl ?? fetch;
  }

  public async synthesize(text: string, voiceId?: string): Promise<QwenTtsResult | null> {
    const cleanText = text.trim();
    if (!cleanText || !this.apiKey) {
      return null;
    }

    const voice = resolveDashScopeVoice(voiceId, this.model);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    const requestBody = isLegacyQwen3TtsModel(this.model)
      ? {
          model: this.model,
          input: {
            text: cleanText,
            voice,
          },
          parameters: {
            language_type: 'Chinese',
          },
        }
      : {
          model: this.model,
          input: {
            text: cleanText,
            voice,
            format: 'wav',
            sample_rate: 24000,
          },
        };

    try {
      const response = await this.fetchImpl(this.baseUrl, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(requestBody),
        signal: controller.signal,
      });

      if (!response.ok) {
        return null;
      }

      const body = (await response.json()) as {
        output?: {
          audio?: {
            url?: string;
            data?: string;
          };
        };
      };

      const rawUrl = body.output?.audio?.url?.trim();
      if (!rawUrl) {
        return null;
      }

      return {
        audioUrl: normalizeAudioUrl(rawUrl),
        mimeType: 'audio/wav',
        voice,
        model: this.model,
      };
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }
}
