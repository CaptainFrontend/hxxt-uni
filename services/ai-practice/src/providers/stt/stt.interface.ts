export interface SttTranscribeRequest {
  audioBuffer: Buffer;
  mimeType: string;
  language?: string;
}

export interface SttTranscribeResult {
  text: string;
  durationSeconds: number;
  provider: string;
}

export interface SttProvider {
  readonly providerName: string;
  transcribe(request: SttTranscribeRequest): Promise<SttTranscribeResult>;
}
