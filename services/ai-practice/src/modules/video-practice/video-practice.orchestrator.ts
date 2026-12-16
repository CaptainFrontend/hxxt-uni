import crypto from 'node:crypto';
import { AppError, ErrorCode } from '../../common/errors.js';
import type { VideoTtsSynthesizer } from '../../providers/tts/dashscope-qwen-tts.provider.js';
import type { MediaService } from '../media/media.service.js';
import type { ModelGatewayService } from '../model-gateway/model-gateway.service.js';
import type { SceneEngineService } from '../scenes/scene.service.js';
import type { SceneDifficulty } from '../scenes/scene.types.js';
import { AvSyncController } from './av-sync.controller.js';
import type { AvatarEngineClient } from './avatar-engine.client.js';
import type { VideoPracticePersistence } from './mysql-video-practice.repository.js';
import type { QwenTtsClient } from './qwen-tts.client.js';
import type {
  AudioChunkPacket,
  VideoFinishResult,
  VideoSessionContext,
  VideoTurnResult,
} from './video-practice.types.js';
import { VoiceAgent } from './voice-agent.js';

interface ActiveSessionBundle {
  context: VideoSessionContext;
  voiceAgent: VoiceAgent;
  avSync: AvSyncController;
}

function selectAvatarBehavior(
  difficulty: SceneDifficulty,
  vagueAnswerDetected: boolean,
): { expression: string; action: string } {
  if (vagueAnswerDetected) {
    if (difficulty === 'advanced') {
      return { expression: 'skeptical', action: 'lean_forward' };
    }
    return { expression: 'focused', action: 'tilt_head' };
  }
  if (difficulty === 'beginner') {
    return { expression: 'encouraging', action: 'nod' };
  }
  return { expression: 'attentive', action: 'nod' };
}

export class VideoPracticeOrchestrator {
  private readonly sessions = new Map<string, ActiveSessionBundle>();

  public constructor(
    private readonly sceneService: SceneEngineService,
    private readonly mediaService: MediaService,
    private readonly modelGateway: ModelGatewayService | null,
    private readonly avatarClient: AvatarEngineClient | null,
    private readonly persistence: VideoPracticePersistence | null = null,
    private readonly ttsClient: VideoTtsSynthesizer | null = null,
    private readonly qwenTtsClient: QwenTtsClient | null = null,
  ) {}

  public async createSession(input: {
    tenantId: number;
    userId: number;
    displayName: string;
    sceneCode: string;
    difficulty: SceneDifficulty;
    trainingType?: string;
    avatarId?: string;
    voiceId?: string;
  }): Promise<{
    context: VideoSessionContext;
    openingPrompt: string;
    chunks: AudioChunkPacket[];
  }> {
    // 1. ScenarioAgent：复用已有标准场景配置，零重复引擎
    const scene = await this.sceneService.getSceneByCode(input.tenantId, input.sceneCode);
    const openingPrompt = scene.conversationStrategy.opening_prompt;
    const trainingType =
      input.trainingType && scene.conversationStrategy.training_types.includes(input.trainingType)
        ? input.trainingType
        : (scene.conversationStrategy.training_types[0] ?? '季度述职');

    // 2. SessionAgent + LiveKit Room：创建视频对练房间并签发短期 JWT
    const room = await this.mediaService.createMeetingRoom({
      tenantId: input.tenantId,
      userId: input.userId,
      title: `${scene.sceneName}（${trainingType}）`,
      roomType: 'practice',
      recordingConsent: false,
    });
    const joined = await this.mediaService.joinMeetingRoom({
      tenantId: input.tenantId,
      roomId: room.id,
      userId: input.userId,
      displayName: input.displayName,
    });

    const avatarId = input.avatarId ?? 'avatar_dept_head';
    const voiceId =
      input.voiceId ||
      (input.difficulty === 'beginner'
        ? 'Ethan'
        : input.difficulty === 'advanced'
          ? 'Marcus'
          : 'Cherry');
    const voiceAgent = new VoiceAgent();
    const avSync = new AvSyncController(this.avatarClient);

    // 3. AvatarAgent：初始化数字人会话，若 GPU 不足或离线自动降级 voice_only
    const avSnapshot = await avSync.initialize({
      avatarId,
      roomName: room.roomName,
      voiceId,
    });

    const openingAudio = voiceAgent.synthesizeStreamingChunks(openingPrompt);
    await this.attachSynthesizedAudio(openingAudio.chunks, openingPrompt, voiceId);
    const afterPush = await avSync.pushChunks(openingAudio.chunks, 'attentive', 'welcome');

    const sessionId = `VP${Date.now()}${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const now = new Date().toISOString();
    const context: VideoSessionContext = {
      sessionId,
      tenantId: input.tenantId,
      userId: input.userId,
      sceneCode: scene.sceneCode,
      difficulty: input.difficulty,
      trainingType,
      avatarId,
      voiceId,
      roomId: room.id,
      roomName: room.roomName,
      livekitUrl: joined.livekitUrl,
      meetingToken: joined.meetingToken,
      status: 'ACTIVE',
      vadState: voiceAgent.getVadState(),
      history: [
        {
          messageId: `${sessionId}_m0`,
          speaker: 'assistant',
          content: openingPrompt,
        },
      ],
      subtitles: openingAudio.subtitles,
      avSync: afterPush ?? avSnapshot,
      createdAt: now,
      updatedAt: now,
    };

    this.sessions.set(sessionId, { context, voiceAgent, avSync });
    if (this.persistence) {
      await this.persistence.saveNewSession({
        sessionNo: sessionId,
        userId: input.userId,
        sceneCode: scene.sceneCode,
        difficulty: input.difficulty,
        trainingType,
        avatarId,
        voiceId,
        roomId: room.id,
        roomName: room.roomName,
        openingMessageId: `${sessionId}_m0`,
        openingPrompt,
      });
    }
    return { context, openingPrompt, chunks: openingAudio.chunks };
  }

  public async handleTurn(input: {
    tenantId: number;
    userId: number;
    sessionId: string;
    learnerText: string;
    voiceId?: string;
  }): Promise<VideoTurnResult> {
    const bundle = await this.getOrRestoreOwnedSession(
      input.tenantId,
      input.userId,
      input.sessionId,
    );
    if (bundle.context.status !== 'ACTIVE') {
      throw new AppError('该视频对练会话已结束', ErrorCode.CONFLICT, 409);
    }
    if (input.voiceId && input.voiceId.trim()) {
      bundle.context.voiceId = input.voiceId.trim();
    }

    // 1. VoiceAgent：术语纠偏与学员字幕入队
    const userSubtitle = bundle.voiceAgent.normalizeLearnerTranscript(input.learnerText);
    const userMsgId = `${bundle.context.sessionId}_u${bundle.context.history.length}`;
    bundle.context.history.push({
      messageId: userMsgId,
      speaker: 'user',
      content: userSubtitle.text,
    });
    if (this.persistence) {
      await this.persistence.appendMessage({
        sessionNo: bundle.context.sessionId,
        userId: input.userId,
        messageNo: userMsgId,
        speaker: 'user',
        content: userSubtitle.text,
        sequence: bundle.context.history.length,
      });
    }
    bundle.context.subtitles.push(userSubtitle);

    // 2. ScenarioAgent：复用 SC-REPORT-001 动态追问策略
    const turnPlan = await this.sceneService.buildDynamicTurnPlan({
      tenantId: input.tenantId,
      sceneCode: bundle.context.sceneCode,
      difficulty: bundle.context.difficulty,
      trainingType: bundle.context.trainingType,
      history: bundle.context.history,
    });

    // 3. ConversationAgent：调用统一模型网关（超时/失败时回退至场景追问提示，保证对练不中断）
    let aiReply = turnPlan.suggestedFollowUpFocus;
    if (this.modelGateway) {
      try {
        const llmRes = await this.modelGateway.invoke({
          taskType: 'chat',
          tenantId: input.tenantId,
          userId: input.userId,
          dataClassification: 'internal',
          traceId: `vp-${bundle.context.sessionId}-t${turnPlan.turnCount}`,
          timeoutMs: 12_000,
          input: {
            messages: [
              { role: 'system', content: turnPlan.systemPrompt },
              ...bundle.context.history.slice(-8).map((m) => ({
                role: m.speaker,
                content: m.content,
              })),
            ],
            temperature: 0.6,
            maxTokens: 260,
          },
        });
        if (llmRes.output.content.trim()) {
          aiReply = llmRes.output.content.trim();
        }
      } catch {
        // 模型网关超时时保持可恢复降级回复
      }
    }

    const aiMsgId = `${bundle.context.sessionId}_a${bundle.context.history.length}`;
    bundle.context.history.push({
      messageId: aiMsgId,
      speaker: 'assistant',
      content: aiReply,
    });
    if (this.persistence) {
      await this.persistence.appendMessage({
        sessionNo: bundle.context.sessionId,
        userId: input.userId,
        messageNo: aiMsgId,
        speaker: 'assistant',
        content: aiReply,
        sequence: bundle.context.history.length,
      });
    }

    // 4. VoiceAgent + AvSyncController：流式切分、PTS 对齐、表情动作驱动 + 实时中文语音合成
    const { expression, action } = selectAvatarBehavior(
      bundle.context.difficulty,
      turnPlan.vagueAnswerDetected,
    );
    const streamed = bundle.voiceAgent.synthesizeStreamingChunks(aiReply);
    await this.attachSynthesizedAudio(streamed.chunks, aiReply, bundle.context.voiceId);
    const synthesizeNaturalTts = async () => {
      if (this.qwenTtsClient) {
        const qwenRes = await this.qwenTtsClient.synthesize(aiReply, bundle.context.voiceId);
        if (qwenRes) {
          return qwenRes;
        }
      }
      if (this.avatarClient?.synthesizeTts) {
        return this.avatarClient.synthesizeTts(aiReply);
      }
      return null;
    };
    const [avSync, ttsAudio] = await Promise.all([
      bundle.avSync.pushChunks(streamed.chunks, expression, action),
      synthesizeNaturalTts(),
    ]);

    bundle.context.subtitles.push(...streamed.subtitles);
    bundle.context.vadState = bundle.voiceAgent.getVadState();
    bundle.context.avSync = avSync;
    bundle.context.updatedAt = new Date().toISOString();

    return {
      sessionId: bundle.context.sessionId,
      turnCount: turnPlan.turnCount,
      stageName: turnPlan.currentStage.name,
      roleName: turnPlan.role.name,
      vagueAnswerDetected: turnPlan.vagueAnswerDetected,
      shouldClose: turnPlan.shouldClose,
      aiReply,
      replyAudioBase64: ttsAudio?.audio_base64,
      replyAudioMime: ttsAudio?.mime_type,
      expression,
      action,
      chunks: streamed.chunks,
      subtitles: streamed.subtitles,
      avSync,
    };
  }

  public async interrupt(input: {
    tenantId: number;
    userId: number;
    sessionId: string;
    reason?: string;
  }): Promise<{
    sessionId: string;
    vadState: string;
    droppedLocalChunks: number;
    droppedRemoteFrames: number;
    interruptCount: number;
  }> {
    const bundle = await this.getOrRestoreOwnedSession(
      input.tenantId,
      input.userId,
      input.sessionId,
    );
    bundle.voiceAgent.interruptPlayback();
    const res = await bundle.avSync.interrupt(input.reason ?? 'user_barge_in');
    bundle.context.vadState = bundle.voiceAgent.getVadState();
    bundle.context.avSync = res.snapshot;
    bundle.context.updatedAt = new Date().toISOString();

    return {
      sessionId: bundle.context.sessionId,
      vadState: bundle.context.vadState,
      droppedLocalChunks: res.droppedLocalChunks,
      droppedRemoteFrames: res.droppedRemoteFrames,
      interruptCount: res.snapshot.interruptCount,
    };
  }

  public async getStatus(
    tenantId: number,
    userId: number,
    sessionId: string,
  ): Promise<VideoSessionContext> {
    const bundle = await this.getOrRestoreOwnedSession(tenantId, userId, sessionId);
    return {
      ...bundle.context,
      avSync: bundle.avSync.getSnapshot(),
    };
  }

  public async finishSession(input: {
    tenantId: number;
    userId: number;
    sessionId: string;
  }): Promise<VideoFinishResult> {
    const bundle = await this.getOrRestoreOwnedSession(
      input.tenantId,
      input.userId,
      input.sessionId,
    );
    bundle.context.status = 'FINISHED';
    bundle.context.updatedAt = new Date().toISOString();

    await bundle.avSync.close();
    if (bundle.context.roomId > 0) {
      try {
        await this.mediaService.closeMeetingRoom(input.tenantId, bundle.context.roomId);
      } catch {
        // 房间已关闭时幂等忽略
      }
    }

    const learnerTurns = bundle.context.history.filter((m) => m.speaker === 'user').length;
    if (this.persistence) {
      await this.persistence.markFinished(bundle.context.sessionId, learnerTurns);
    }

    // EvaluationAgent：复用标准场景七维证据评分引擎
    const report = await this.sceneService.evaluateTranscript({
      tenantId: input.tenantId,
      sceneCode: bundle.context.sceneCode,
      difficulty: bundle.context.difficulty,
      transcript: bundle.context.history,
    });

    return {
      sessionId: bundle.context.sessionId,
      status: 'FINISHED',
      report,
    };
  }

  private async getOrRestoreOwnedSession(
    tenantId: number,
    userId: number,
    sessionId: string,
  ): Promise<ActiveSessionBundle> {
    const existing = this.sessions.get(sessionId);
    if (existing) {
      if (existing.context.tenantId !== tenantId || existing.context.userId !== userId) {
        throw new AppError('视频对练会话不存在或无权访问', ErrorCode.NOT_FOUND, 404);
      }
      return existing;
    }

    if (this.persistence) {
      const persisted = await this.persistence.loadSession(sessionId, userId);
      if (persisted) {
        const voiceAgent = new VoiceAgent();
        const avSync = new AvSyncController(this.avatarClient);
        const now = new Date().toISOString();
        const restored: VideoSessionContext = {
          sessionId: persisted.sessionNo,
          tenantId,
          userId: persisted.userId,
          sceneCode: persisted.sceneCode,
          difficulty: persisted.difficulty,
          trainingType: persisted.trainingType,
          avatarId: persisted.avatarId,
          voiceId: persisted.voiceId,
          roomId: persisted.roomId,
          roomName: persisted.roomName,
          livekitUrl: '',
          meetingToken: '',
          status: persisted.status,
          vadState: 'LISTENING',
          history: persisted.history,
          subtitles: persisted.history.map((m, i) => ({
            seq: i + 1,
            speaker: m.speaker,
            text: m.content,
            ptsMs: i * 1000,
            isFinal: true,
          })),
          avSync: avSync.getSnapshot(),
          createdAt: now,
          updatedAt: now,
        };
        const bundle: ActiveSessionBundle = { context: restored, voiceAgent, avSync };
        this.sessions.set(sessionId, bundle);
        return bundle;
      }
    }

    throw new AppError('视频对练会话不存在或无权访问', ErrorCode.NOT_FOUND, 404);
  }

  private async attachSynthesizedAudio(
    chunks: AudioChunkPacket[],
    fullText: string,
    voiceId?: string,
  ): Promise<void> {
    if (!this.ttsClient || chunks.length === 0) {
      return;
    }
    const ttsResult = await this.ttsClient.synthesize(fullText, voiceId);
    if (!ttsResult?.audioUrl) {
      return;
    }
    chunks[0]!.audioUrl = ttsResult.audioUrl;
    chunks[0]!.mimeType = ttsResult.mimeType;
  }
}
