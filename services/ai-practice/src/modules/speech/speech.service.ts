import { AppError, ErrorCode } from '../../common/errors.js';
import type {
  AsrEvaluatePair,
  AsrEvaluationResult,
  SpeechConfig,
  SpeechVoiceProfile,
} from './speech.types.js';

const DEFAULT_GLOSSARY: Array<[RegExp, string]> = [
  [/会贤学堂|慧贤学堂/g, '汇贤学堂'],
  [/非暴利沟通/g, '非暴力沟通'],
  [/教学公情/g, '教学共情'],
  [/布鲁母分类法/g, '布鲁姆分类法'],
];

const DEFAULT_VOICES: SpeechVoiceProfile[] = [
  {
    voiceId: 'hxxt-teacher-female',
    name: '汇贤女讲师',
    language: 'zh-CN',
    gender: 'female',
    style: 'calm-instructional',
  },
  {
    voiceId: 'hxxt-mentor-male',
    name: '汇贤男导师',
    language: 'zh-CN',
    gender: 'male',
    style: 'authoritative-warm',
  },
  {
    voiceId: 'hxxt-student-neutral',
    name: '模拟学员音色',
    language: 'zh-CN',
    gender: 'male',
    style: 'conversational',
  },
];

export function applyDomainGlossary(
  text: string,
  extraTerms: Record<string, string> = {},
): { text: string; replacements: number } {
  let result = text;
  let replacements = 0;

  for (const [pattern, replacement] of DEFAULT_GLOSSARY) {
    result = result.replace(pattern, () => {
      replacements += 1;
      return replacement;
    });
  }

  for (const [wrong, right] of Object.entries(extraTerms)) {
    if (!wrong.trim()) {
      continue;
    }
    const escaped = wrong.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    result = result.replace(new RegExp(escaped, 'g'), () => {
      replacements += 1;
      return right;
    });
  }

  return { text: result, replacements };
}

export function levenshteinDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array<number>(n + 1).fill(0));
  for (let i = 0; i <= m; i += 1) {
    dp[i]![0] = i;
  }
  for (let j = 0; j <= n; j += 1) {
    dp[0]![j] = j;
  }
  for (let i = 1; i <= m; i += 1) {
    for (let j = 1; j <= n; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i]![j] = Math.min(dp[i - 1]![j]! + 1, dp[i]![j - 1]! + 1, dp[i - 1]![j - 1]! + cost);
    }
  }
  return dp[m]![n]!;
}

export class SpeechService {
  public constructor(
    private readonly config: SpeechConfig,
    private readonly fetchImpl: typeof fetch = fetch,
  ) {}

  public listVoices(): SpeechVoiceProfile[] {
    return DEFAULT_VOICES;
  }

  public evaluateAsrAccuracy(
    pairs: AsrEvaluatePair[],
    extraTerms: Record<string, string> = {},
  ): AsrEvaluationResult {
    if (pairs.length === 0) {
      throw new AppError('ASR 评测样本不能为空', ErrorCode.BAD_REQUEST, 400);
    }

    let totalRefChars = 0;
    let totalEdits = 0;
    let glossaryImprovedCount = 0;

    const details = pairs.map((pair) => {
      const refClean = pair.reference.replace(/\s+/g, '');
      const rawClean = pair.hypothesis.replace(/\s+/g, '');
      const normalized = applyDomainGlossary(rawClean, extraTerms);
      if (normalized.replacements > 0) {
        glossaryImprovedCount += 1;
      }

      const edits = levenshteinDistance(refClean, normalized.text);
      const denom = Math.max(1, refClean.length);
      totalRefChars += denom;
      totalEdits += edits;

      return {
        reference: pair.reference,
        rawHypothesis: pair.hypothesis,
        normalizedHypothesis: normalized.text,
        cerPercent: Number(((edits / denom) * 100).toFixed(2)),
      };
    });

    return {
      sampleCount: pairs.length,
      cerPercent: Number(((totalEdits / Math.max(1, totalRefChars)) * 100).toFixed(2)),
      glossaryImprovedCount,
      details,
    };
  }

  public async transcribeAudio(input: {
    audioBase64: string;
    mimeType: string;
    language?: string;
    extraTerms?: Record<string, string>;
  }): Promise<{ text: string; rawText: string; provider: string; latencyMs: number }> {
    if (!this.config.asrBaseUrl.trim()) {
      throw new AppError(
        '未配置外部或私有 ASR 服务地址 (ASR_API_BASE_URL)，拒绝伪造识别结果',
        ErrorCode.INTERNAL_ERROR,
        503,
      );
    }
    const startedAt = Date.now();
    const audioBuffer = Buffer.from(input.audioBase64, 'base64');
    const form = new FormData();
    form.append('file', new Blob([audioBuffer], { type: input.mimeType }), 'audio.wav');
    form.append('model', 'whisper-1');
    if (input.language) {
      form.append('language', input.language);
    }

    const headers: Record<string, string> = {};
    if (this.config.asrApiKey) {
      headers.Authorization = `Bearer ${this.config.asrApiKey}`;
    }

    const res = await this.fetchImpl(
      `${this.config.asrBaseUrl.replace(/\/+$/, '')}/audio/transcriptions`,
      {
        method: 'POST',
        headers,
        body: form,
      },
    );
    if (!res.ok) {
      throw new AppError(`ASR 服务请求失败: HTTP ${res.status}`, ErrorCode.INTERNAL_ERROR, 502);
    }
    const data = (await res.json()) as { text?: string };
    const rawText = String(data.text ?? '');
    const normalized = applyDomainGlossary(rawText, input.extraTerms);
    return {
      text: normalized.text,
      rawText,
      provider: this.config.asrBaseUrl,
      latencyMs: Date.now() - startedAt,
    };
  }

  public async synthesizeSpeech(input: {
    text: string;
    voiceId: string;
    speed?: number;
    format?: 'mp3' | 'wav' | 'pcm';
  }): Promise<{ audioBase64: string; format: string; voiceId: string; latencyMs: number }> {
    const speed = input.speed ?? 1.0;
    if (speed < 0.5 || speed > 2.0) {
      throw new AppError('语速 speed 必须在 0.5 到 2.0 之间', ErrorCode.BAD_REQUEST, 400);
    }
    if (!this.config.ttsBaseUrl.trim()) {
      throw new AppError(
        '未配置外部或私有 TTS 服务地址 (TTS_API_BASE_URL)，拒绝伪造语音合成结果',
        ErrorCode.INTERNAL_ERROR,
        503,
      );
    }
    const startedAt = Date.now();
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (this.config.ttsApiKey) {
      headers.Authorization = `Bearer ${this.config.ttsApiKey}`;
    }

    const format = input.format ?? 'mp3';
    const res = await this.fetchImpl(`${this.config.ttsBaseUrl.replace(/\/+$/, '')}/audio/speech`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model: 'tts-1',
        input: input.text,
        voice: input.voiceId,
        speed,
        response_format: format,
      }),
    });
    if (!res.ok) {
      throw new AppError(`TTS 服务请求失败: HTTP ${res.status}`, ErrorCode.INTERNAL_ERROR, 502);
    }
    const arrayBuf = await res.arrayBuffer();
    return {
      audioBase64: Buffer.from(arrayBuf).toString('base64'),
      format,
      voiceId: input.voiceId,
      latencyMs: Date.now() - startedAt,
    };
  }
}
