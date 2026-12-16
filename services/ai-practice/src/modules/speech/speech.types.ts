export interface SpeechVoiceProfile {
  voiceId: string;
  name: string;
  language: string;
  gender: 'female' | 'male';
  style: string;
}

export interface AsrEvaluatePair {
  reference: string;
  hypothesis: string;
}

export interface AsrEvaluationResult {
  sampleCount: number;
  cerPercent: number;
  glossaryImprovedCount: number;
  details: Array<{
    reference: string;
    rawHypothesis: string;
    normalizedHypothesis: string;
    cerPercent: number;
  }>;
}

export interface SpeechConfig {
  asrBaseUrl: string;
  asrApiKey: string;
  ttsBaseUrl: string;
  ttsApiKey: string;
}
