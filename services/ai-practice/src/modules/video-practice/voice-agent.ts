import { applyDomainGlossary } from '../speech/speech.service.js';
import type { AudioChunkPacket, SubtitleEvent, VadState } from './video-practice.types.js';

export class VoiceAgent {
  private vadState: VadState = 'IDLE';
  private nextSeq = 1;
  private currentPtsMs = 0;

  public getVadState(): VadState {
    return this.vadState;
  }

  public normalizeLearnerTranscript(rawTranscript: string): SubtitleEvent {
    this.vadState = 'LISTENING';
    const normalized = applyDomainGlossary(rawTranscript.trim());
    return {
      seq: this.nextSeq++,
      speaker: 'user',
      text: normalized.text,
      ptsMs: this.currentPtsMs,
      isFinal: true,
    };
  }

  public synthesizeStreamingChunks(aiText: string): {
    chunks: AudioChunkPacket[];
    subtitles: SubtitleEvent[];
  } {
    this.vadState = 'SPEAKING';
    const rawSegments = aiText
      .split(/(?<=[。！？!?；;\n])/)
      .map((s) => s.trim())
      .filter((s) => s.length > 0);
    const segments = rawSegments.length > 0 ? rawSegments : [aiText.trim()];

    const chunks: AudioChunkPacket[] = [];
    const subtitles: SubtitleEvent[] = [];

    for (let i = 0; i < segments.length; i += 1) {
      const seg = segments[i]!;
      const durationMs = Math.max(400, Math.min(4000, seg.length * 160));
      const seq = this.nextSeq++;
      const ptsMs = this.currentPtsMs;
      this.currentPtsMs += durationMs;

      chunks.push({
        seq,
        ptsMs,
        durationMs,
        textSegment: seg,
        // 标记流式 PCM 占位帧，真实 TTS 音频由 SpeechService / LiveKit 音频轨替换
        audioBase64: Buffer.from(seg, 'utf8').toString('base64'),
      });
      subtitles.push({
        seq,
        speaker: 'assistant',
        text: seg,
        ptsMs,
        isFinal: i === segments.length - 1,
      });
    }

    return { chunks, subtitles };
  }

  public interruptPlayback(): { previousState: VadState; currentState: VadState } {
    const previousState = this.vadState;
    this.vadState = 'INTERRUPTED';
    return { previousState, currentState: this.vadState };
  }

  public resetToListening(): void {
    this.vadState = 'LISTENING';
  }
}
