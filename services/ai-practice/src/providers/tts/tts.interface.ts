export interface TtsSynthesizeRequest {
  text: string;
  voice?: string;
  format?: 'mp3' | 'pcm' | 'wav';
}

export interface TtsSynthesizeResult {
  audioBuffer: Buffer;
  durationSeconds: number;
  provider: string;
}

export interface TtsProvider {
  readonly providerName: string;
  synthesize(request: TtsSynthesizeRequest): Promise<TtsSynthesizeResult>;
}
