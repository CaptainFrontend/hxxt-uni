export interface RealtimeSessionConfig {
  roomName: string;
  systemPrompt: string;
  voice?: string;
}

export interface RealtimeProvider {
  readonly providerName: string;
  connect(config: RealtimeSessionConfig): Promise<void>;
  disconnect(): Promise<void>;
}
