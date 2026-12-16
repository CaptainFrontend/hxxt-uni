import { describe, expect, it } from 'vitest';
import type { MediaRepository } from '../src/modules/media/media.repository.js';
import { MediaService } from '../src/modules/media/media.service.js';
import type {
  AvatarAsset,
  AvatarAssetType,
  AvatarLicenseStatus,
  AvatarTask,
  AvatarTaskType,
  MediaMeetingReport,
  MediaRecording,
  MediaRoom,
  MediaRoomMember,
  MediaRoomType,
  MediaTranscriptSegment,
} from '../src/modules/media/media.types.js';
import type { SceneRepository } from '../src/modules/scenes/scene.repository.js';
import { SceneEngineService } from '../src/modules/scenes/scene.service.js';
import type {
  PracticeSceneTemplate,
  SceneReviewRecord,
} from '../src/modules/scenes/scene.types.js';
import type {
  AvatarEngineClient,
  AvatarEngineSessionResponse,
} from '../src/modules/video-practice/avatar-engine.client.js';
import { VideoPracticeOrchestrator } from '../src/modules/video-practice/video-practice.orchestrator.js';

const REPORT_SCENE: PracticeSceneTemplate = {
  id: 1,
  tenantId: 0,
  sceneCode: 'SC-REPORT-001',
  sceneName: '述职汇报对练',
  category: '职场沟通',
  description: '标准述职场景',
  trainingObjectives: ['结构化述职', '量化成果'],
  aiRoleConfig: {
    roles: [
      {
        code: 'dept_head',
        name: '部门负责人',
        difficulty: 'intermediate',
        focus: '业务成果与数据指标',
        speaking_style: '结果导向',
      },
    ],
  },
  difficultyConfig: {
    beginner: {
      label: '初级',
      role_code: 'dept_head',
      follow_up_intensity: 'gentle',
      max_turns: 12,
      strictness: 'guided',
    },
    intermediate: {
      label: '中级',
      role_code: 'dept_head',
      follow_up_intensity: 'result_oriented',
      max_turns: 15,
      strictness: 'standard',
    },
    advanced: {
      label: '高级',
      role_code: 'dept_head',
      follow_up_intensity: 'high_pressure',
      max_turns: 18,
      strictness: 'strict',
    },
  },
  conversationStrategy: {
    training_types: ['季度述职', '年度述职'],
    opening_prompt: '请开始你的述职汇报，介绍岗位职责与本阶段重点工作。',
    stages: [
      { stage: 1, code: 'opening', name: '述职开场', goal: '明确岗位职责' },
      { stage: 2, code: 'achievements', name: '工作目标与成果', goal: '核实三大成果' },
    ],
    vague_patterns: ['明显提升', '基本完成'],
    probe_rules: ['一次只问一个问题'],
  },
  evaluationRule: {
    rule_version: 1,
    total_score: 100,
    require_evidence: true,
    mark_missing_data: true,
    dimensions: [
      {
        code: 'report_logic',
        name: '汇报逻辑',
        weight: 15,
        criteria: '结构清晰',
        recommended_training: '结构化汇报表达训练',
      },
      {
        code: 'work_achievements',
        name: '工作成果',
        weight: 20,
        criteria: '成果具体',
        recommended_training: '工作成果表达训练',
      },
      {
        code: 'data_support',
        name: '数据支撑',
        weight: 15,
        criteria: '数据准确',
        recommended_training: '数据分析与汇报训练',
      },
      {
        code: 'problem_analysis',
        name: '问题分析',
        weight: 15,
        criteria: '复盘改进',
        recommended_training: '问题复盘训练',
      },
      {
        code: 'live_response',
        name: '现场应答',
        weight: 15,
        criteria: '应对追问',
        recommended_training: '领导追问应答训练',
      },
      {
        code: 'communication',
        name: '表达沟通',
        weight: 10,
        criteria: '专业流畅',
        recommended_training: '职场沟通表达训练',
      },
      {
        code: 'planning_ability',
        name: '规划能力',
        weight: 10,
        criteria: '措施落地',
        recommended_training: '管理能力和规划能力训练',
      },
    ],
    grades: [
      { min: 90, label: '优秀' },
      { min: 80, label: '良好' },
      { min: 70, label: '合格' },
      { min: 0, label: '待提升' },
    ],
  },
  interactionModes: ['text', 'voice', 'video'],
  durationConfig: { recommended_minutes: 15, min_minutes: 5, max_minutes: 30 },
  status: 'ACTIVE',
  version: 1,
};

class StubMediaRepo implements MediaRepository {
  private seq = 1;
  private readonly rooms = new Map<number, MediaRoom>();
  private readonly members = new Map<number, MediaRoomMember[]>();
  public closedRooms: number[] = [];

  public async createRoom(input: {
    tenantId: number;
    roomName: string;
    title: string;
    roomType: MediaRoomType;
    recordingConsent: boolean;
    createdBy: number;
  }): Promise<MediaRoom> {
    const r: MediaRoom = { id: this.seq++, ...input, status: 'OPEN' };
    this.rooms.set(r.id, r);
    this.members.set(r.id, []);
    return r;
  }
  public async findRoomById(tenantId: number, roomId: number): Promise<MediaRoom | null> {
    const r = this.rooms.get(roomId);
    return r && r.tenantId === tenantId ? r : null;
  }
  public async closeRoom(_tenantId: number, roomId: number): Promise<void> {
    const r = this.rooms.get(roomId);
    if (r) r.status = 'ENDED';
    this.closedRooms.push(roomId);
  }
  public async upsertMember(input: {
    roomId: number;
    userId: number;
    identity: string;
    displayName: string;
  }): Promise<MediaRoomMember> {
    const m: MediaRoomMember = { id: this.seq++, ...input, muted: false };
    this.members.get(input.roomId)?.push(m);
    return m;
  }
  public async listMembers(roomId: number): Promise<MediaRoomMember[]> {
    return this.members.get(roomId) ?? [];
  }
  public async setMemberMuted(): Promise<void> {}
  public async createRecording(roomId: number, storageKey: string): Promise<MediaRecording> {
    return { id: 1, roomId, storageKey, duration: 0, status: 'RECORDING' };
  }
  public async appendTranscript(input: {
    roomId: number;
    speakerId: string;
    startMs: number;
    endMs: number;
    content: string;
  }): Promise<MediaTranscriptSegment> {
    return { id: 1, ...input };
  }
  public async listTranscripts(): Promise<MediaTranscriptSegment[]> {
    return [];
  }
  public async saveMeetingReport(input: {
    roomId: number;
    summary: string;
    decisions: string[];
    actions: Array<{ owner: string; task: string; sourceTranscriptId: number }>;
  }): Promise<MediaMeetingReport> {
    return { id: 1, ...input };
  }
  public async createAvatarAsset(input: {
    tenantId: number;
    name: string;
    assetType: AvatarAssetType;
    storageKey: string;
    licenseStatus: AvatarLicenseStatus;
  }): Promise<AvatarAsset> {
    return { id: 1, ...input };
  }
  public async findAvatarAssetById(): Promise<AvatarAsset | null> {
    return null;
  }
  public async updateAvatarLicense(): Promise<AvatarAsset> {
    throw new Error('unused');
  }
  public async createAvatarTask(input: {
    tenantId: number;
    avatarId: number;
    scriptRef: string;
    taskType: AvatarTaskType;
  }): Promise<AvatarTask> {
    return { id: 1, ...input, status: 'QUEUED' };
  }
}

class StubSceneRepo implements SceneRepository {
  public async listScenes(): Promise<PracticeSceneTemplate[]> {
    return [REPORT_SCENE];
  }
  public async findSceneByCode(): Promise<PracticeSceneTemplate | null> {
    return REPORT_SCENE;
  }
  public async upsertScene(): Promise<PracticeSceneTemplate> {
    return REPORT_SCENE;
  }
  public async createHumanReview(input: {
    tenantId: number;
    sessionNo: string;
    sceneCode: string;
    reviewerId: number;
    adjustedScore: number | null;
    reviewComment: string;
    rescoreRequested: boolean;
  }): Promise<SceneReviewRecord> {
    return { id: 1, ...input };
  }
}

class StubAvatarClient implements AvatarEngineClient {
  public interrupts = 0;
  public closed = false;
  public constructor(private readonly failConnect = false) {}

  public async createSession(input: {
    avatarId: string;
    roomName: string;
    voiceId: string;
  }): Promise<AvatarEngineSessionResponse> {
    if (this.failConnect) {
      throw new Error('AvatarEngine offline');
    }
    return {
      session_id: 'av_stub_01',
      backend: 'musetalk',
      avatar_id: input.avatarId,
      status: 'READY',
      webrtc_track_ref: `livekit://${input.roomName}/avatar_01`,
    };
  }
  public async pushAudio(
    _id: string,
    input: { seq: number },
  ): Promise<{ accepted_seq: number; queue_depth: number; status: string }> {
    return { accepted_seq: input.seq, queue_depth: 1, status: 'SPEAKING' };
  }
  public async setExpression(): Promise<void> {}
  public async playAction(): Promise<void> {}
  public async interrupt(): Promise<{
    dropped_frames: number;
    interrupt_count: number;
    status: string;
  }> {
    this.interrupts += 1;
    return { dropped_frames: 2, interrupt_count: this.interrupts, status: 'INTERRUPTED' };
  }
  public async closeSession(): Promise<void> {
    this.closed = true;
  }
  public async getStatus(): Promise<AvatarEngineSessionResponse> {
    return {
      session_id: 'av_stub_01',
      backend: 'musetalk',
      avatar_id: 'avatar_dept_head',
      status: 'READY',
      webrtc_track_ref: 'livekit://r/a',
    };
  }
}

describe('V2.0 Video & Avatar Practice Orchestrator (TASK-B ~ TASK-G)', () => {
  it('supports continuous dialogue, rapid continuous interrupts, and 7-dim SC-REPORT-001 evaluation on finish', async () => {
    const mediaRepo = new StubMediaRepo();
    const mediaService = new MediaService(
      mediaRepo,
      'ws://127.0.0.1:7880',
      'devkey',
      'local_dev_livekit_secret_key_123456',
    );
    const sceneService = new SceneEngineService(new StubSceneRepo());
    const avatarClient = new StubAvatarClient(false);
    const orchestrator = new VideoPracticeOrchestrator(
      sceneService,
      mediaService,
      null,
      avatarClient,
    );

    const created = await orchestrator.createSession({
      tenantId: 1,
      userId: 100,
      displayName: '张学员',
      sceneCode: 'SC-REPORT-001',
      difficulty: 'intermediate',
      trainingType: '季度述职',
    });
    const sid = created.context.sessionId;
    expect(created.context.avSync.renderMode).toBe('avatar_video');
    expect(created.context.meetingToken.split('.')).toHaveLength(3);

    // 连续对话 + 连续快速打断测试（TASK-F）
    const t1 = await orchestrator.handleTurn({
      tenantId: 1,
      userId: 100,
      sessionId: sid,
      learnerText: '本季度效率明显提升，任务基本完成。',
    });
    expect(t1.vagueAnswerDetected).toBe(true);
    expect(t1.chunks.length).toBeGreaterThan(0);

    const i1 = await orchestrator.interrupt({ tenantId: 1, userId: 100, sessionId: sid });
    const i2 = await orchestrator.interrupt({ tenantId: 1, userId: 100, sessionId: sid });
    expect(i1.vadState).toBe('INTERRUPTED');
    expect(i2.interruptCount).toBe(2);

    const t2 = await orchestrator.handleTurn({
      tenantId: 1,
      userId: 100,
      sessionId: sid,
      learnerText:
        '第一，我主导完成 3 个项目上线，转化率提升 25%；复盘不足是排期预估偏紧，下阶段计划建立周度评审。',
    });
    expect(t2.turnCount).toBe(2);

    const finished = await orchestrator.finishSession({ tenantId: 1, userId: 100, sessionId: sid });
    expect(finished.status).toBe('FINISHED');
    expect(finished.report.dimensions).toHaveLength(7);
    expect(avatarClient.closed).toBe(true);
    expect(mediaRepo.closedRooms).toContain(created.context.roomId);
  });

  it('gracefully degrades from avatar_video to voice_only when AvatarEngine is unreachable', async () => {
    const mediaService = new MediaService(
      new StubMediaRepo(),
      'ws://127.0.0.1:7880',
      'devkey',
      'local_dev_livekit_secret_key_123456',
    );
    const sceneService = new SceneEngineService(new StubSceneRepo());
    const orchestrator = new VideoPracticeOrchestrator(
      sceneService,
      mediaService,
      null,
      new StubAvatarClient(true),
    );

    const created = await orchestrator.createSession({
      tenantId: 1,
      userId: 100,
      displayName: '张学员',
      sceneCode: 'SC-REPORT-001',
      difficulty: 'beginner',
    });
    expect(created.context.avSync.renderMode).toBe('voice_only');
    expect(created.context.avSync.degradedReason).toContain('AvatarEngine offline');
  });
});
