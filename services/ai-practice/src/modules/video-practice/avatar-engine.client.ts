export interface AvatarEngineSessionResponse {
  session_id: string;
  backend: string;
  avatar_id: string;
  status: string;
  webrtc_track_ref: string;
  degraded_reason?: string;
  queue_depth?: number;
  interrupt_count?: number;
}

export interface AvatarEngineClient {
  createSession(input: {
    avatarId: string;
    roomName: string;
    voiceId: string;
  }): Promise<AvatarEngineSessionResponse>;
  pushAudio(
    avatarSessionId: string,
    input: {
      seq: number;
      ptsMs: number;
      durationMs: number;
      audioBase64: string;
      textSegment: string;
    },
  ): Promise<{ accepted_seq: number; queue_depth: number; status: string }>;
  setExpression(avatarSessionId: string, expression: string, intensity?: number): Promise<void>;
  playAction(avatarSessionId: string, action: string): Promise<void>;
  interrupt(
    avatarSessionId: string,
    reason?: string,
  ): Promise<{ dropped_frames: number; interrupt_count: number; status: string }>;
  closeSession(avatarSessionId: string): Promise<void>;
  getStatus(avatarSessionId: string): Promise<AvatarEngineSessionResponse>;
  synthesizeTts?(text: string): Promise<{ audio_base64: string; mime_type: string } | null>;
}

export class HttpAvatarEngineClient implements AvatarEngineClient {
  public constructor(
    private readonly baseUrl: string,
    private readonly fetchImpl: typeof fetch = fetch,
    private readonly timeoutMs = 4000,
  ) {}

  private async request<T>(path: string, method: 'GET' | 'POST', body?: unknown): Promise<T> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const res = await this.fetchImpl(`${this.baseUrl.replace(/\/+$/, '')}${path}`, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: body !== undefined ? JSON.stringify(body) : undefined,
        signal: controller.signal,
      });
      if (!res.ok) {
        throw new Error(`AvatarEngine HTTP ${res.status}`);
      }
      const json = (await res.json()) as { data?: T };
      if (!json.data) {
        throw new Error('AvatarEngine returned empty data');
      }
      return json.data;
    } finally {
      clearTimeout(timer);
    }
  }

  public async createSession(input: {
    avatarId: string;
    roomName: string;
    voiceId: string;
  }): Promise<AvatarEngineSessionResponse> {
    return this.request<AvatarEngineSessionResponse>('/sessions', 'POST', {
      avatar_id: input.avatarId,
      room_name: input.roomName,
      voice_id: input.voiceId,
    });
  }

  public async pushAudio(
    avatarSessionId: string,
    input: {
      seq: number;
      ptsMs: number;
      durationMs: number;
      audioBase64: string;
      textSegment: string;
    },
  ): Promise<{ accepted_seq: number; queue_depth: number; status: string }> {
    return this.request(`/sessions/${avatarSessionId}/audio`, 'POST', {
      seq: input.seq,
      pts_ms: input.ptsMs,
      duration_ms: input.durationMs,
      audio_base64: input.audioBase64,
      text_segment: input.textSegment,
    });
  }

  public async setExpression(
    avatarSessionId: string,
    expression: string,
    intensity = 0.8,
  ): Promise<void> {
    await this.request(`/sessions/${avatarSessionId}/expression`, 'POST', {
      expression,
      intensity,
    });
  }

  public async playAction(avatarSessionId: string, action: string): Promise<void> {
    await this.request(`/sessions/${avatarSessionId}/action`, 'POST', { action });
  }

  public async interrupt(
    avatarSessionId: string,
    reason = 'user_barge_in',
  ): Promise<{ dropped_frames: number; interrupt_count: number; status: string }> {
    return this.request(`/sessions/${avatarSessionId}/interrupt`, 'POST', { reason });
  }

  public async closeSession(avatarSessionId: string): Promise<void> {
    await this.request(`/sessions/${avatarSessionId}/close`, 'POST', {});
  }

  public async getStatus(avatarSessionId: string): Promise<AvatarEngineSessionResponse> {
    return this.request<AvatarEngineSessionResponse>(`/sessions/${avatarSessionId}/status`, 'GET');
  }

  public async synthesizeTts(
    text: string,
  ): Promise<{ audio_base64: string; mime_type: string } | null> {
    try {
      return await this.request<{ audio_base64: string; mime_type: string }>('/tts', 'POST', {
        text,
      });
    } catch {
      return null;
    }
  }
}
