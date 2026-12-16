import type { AvatarEngineClient } from './avatar-engine.client.js';
import type { AudioChunkPacket, AvSyncSnapshot } from './video-practice.types.js';

export class AvSyncController {
  private readonly pendingQueue: AudioChunkPacket[] = [];
  private snapshot: AvSyncSnapshot = {
    renderMode: 'voice_only',
    degradedReason: '',
    avatarSessionId: null,
    webrtcTrackRef: '',
    queuedChunks: 0,
    sentChunks: 0,
    lastPtsMs: 0,
    interruptCount: 0,
  };

  public constructor(private readonly avatarClient: AvatarEngineClient | null) {}

  public getSnapshot(): AvSyncSnapshot {
    return { ...this.snapshot, queuedChunks: this.pendingQueue.length };
  }

  public async initialize(input: {
    avatarId: string;
    roomName: string;
    voiceId: string;
  }): Promise<AvSyncSnapshot> {
    if (!this.avatarClient) {
      this.degrade('AvatarEngine client not configured');
      return this.getSnapshot();
    }
    try {
      const res = await this.avatarClient.createSession(input);
      this.snapshot.avatarSessionId = res.session_id;
      this.snapshot.webrtcTrackRef = res.webrtc_track_ref;
      if (res.status === 'DEGRADED') {
        this.degrade(res.degraded_reason || 'GPU VRAM insufficient for realtime video');
      } else {
        this.snapshot.renderMode = 'avatar_video';
        this.snapshot.degradedReason = '';
      }
    } catch (err) {
      this.degrade(err instanceof Error ? err.message : 'AvatarEngine unreachable');
    }
    return this.getSnapshot();
  }

  public async pushChunks(
    chunks: AudioChunkPacket[],
    expression: string,
    action: string,
  ): Promise<AvSyncSnapshot> {
    for (const chunk of chunks) {
      this.pendingQueue.push(chunk);
    }

    if (!this.avatarClient || !this.snapshot.avatarSessionId) {
      this.pendingQueue.length = 0;
      return this.getSnapshot();
    }

    try {
      await this.avatarClient.setExpression(this.snapshot.avatarSessionId, expression, 0.85);
      await this.avatarClient.playAction(this.snapshot.avatarSessionId, action);
      while (this.pendingQueue.length > 0) {
        const next = this.pendingQueue.shift()!;
        await this.avatarClient.pushAudio(this.snapshot.avatarSessionId, next);
        this.snapshot.sentChunks += 1;
        this.snapshot.lastPtsMs = next.ptsMs + next.durationMs;
      }
    } catch (err) {
      this.pendingQueue.length = 0;
      this.degrade(err instanceof Error ? err.message : 'Avatar audio push failed');
    }

    return this.getSnapshot();
  }

  public async interrupt(reason = 'user_barge_in'): Promise<{
    droppedLocalChunks: number;
    droppedRemoteFrames: number;
    snapshot: AvSyncSnapshot;
  }> {
    const droppedLocalChunks = this.pendingQueue.length;
    this.pendingQueue.length = 0;
    this.snapshot.interruptCount += 1;
    let droppedRemoteFrames = 0;

    if (this.avatarClient && this.snapshot.avatarSessionId) {
      try {
        const res = await this.avatarClient.interrupt(this.snapshot.avatarSessionId, reason);
        droppedRemoteFrames = res.dropped_frames;
      } catch (err) {
        this.degrade(err instanceof Error ? err.message : 'Avatar interrupt failed');
      }
    }

    return {
      droppedLocalChunks,
      droppedRemoteFrames,
      snapshot: this.getSnapshot(),
    };
  }

  public async close(): Promise<void> {
    this.pendingQueue.length = 0;
    if (this.avatarClient && this.snapshot.avatarSessionId) {
      try {
        await this.avatarClient.closeSession(this.snapshot.avatarSessionId);
      } catch {
        // 关闭时容错，避免阻塞业务会话收尾
      }
    }
  }

  private degrade(reason: string): void {
    this.snapshot.renderMode = 'voice_only';
    this.snapshot.degradedReason = reason;
  }
}
