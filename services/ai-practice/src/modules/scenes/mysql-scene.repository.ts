import type { Pool, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import type { SceneRepository, UpsertSceneInput } from './scene.repository.js';
import type { PracticeSceneTemplate, SceneReviewRecord, SceneStatus } from './scene.types.js';

interface SceneRow extends RowDataPacket {
  id: number;
  tenant_id: number;
  scene_code: string;
  scene_name: string;
  category: string;
  description: string | null;
  training_objectives: string | string[];
  ai_role_config: string | PracticeSceneTemplate['aiRoleConfig'];
  difficulty_config: string | PracticeSceneTemplate['difficultyConfig'];
  conversation_strategy: string | PracticeSceneTemplate['conversationStrategy'];
  evaluation_rule: string | PracticeSceneTemplate['evaluationRule'];
  interaction_modes: string | string[];
  duration_config: string | PracticeSceneTemplate['durationConfig'];
  status: SceneStatus;
  version: number;
}

function parseJson<T>(val: string | T): T {
  if (typeof val === 'string') {
    return JSON.parse(val) as T;
  }
  return val;
}

function mapRow(r: SceneRow): PracticeSceneTemplate {
  return {
    id: Number(r.id),
    tenantId: Number(r.tenant_id),
    sceneCode: r.scene_code,
    sceneName: r.scene_name,
    category: r.category,
    description: r.description ?? '',
    trainingObjectives: parseJson<string[]>(r.training_objectives),
    aiRoleConfig: parseJson<PracticeSceneTemplate['aiRoleConfig']>(r.ai_role_config),
    difficultyConfig: parseJson<PracticeSceneTemplate['difficultyConfig']>(r.difficulty_config),
    conversationStrategy: parseJson<PracticeSceneTemplate['conversationStrategy']>(
      r.conversation_strategy,
    ),
    evaluationRule: parseJson<PracticeSceneTemplate['evaluationRule']>(r.evaluation_rule),
    interactionModes: parseJson<string[]>(r.interaction_modes),
    durationConfig: parseJson<PracticeSceneTemplate['durationConfig']>(r.duration_config),
    status: r.status,
    version: Number(r.version),
  };
}

export class MysqlSceneRepository implements SceneRepository {
  public constructor(private readonly pool: Pool) {}

  public async listScenes(tenantId: number): Promise<PracticeSceneTemplate[]> {
    const [rows] = await this.pool.query<SceneRow[]>(
      `SELECT id, tenant_id, scene_code, scene_name, category, description,
              training_objectives, ai_role_config, difficulty_config,
              conversation_strategy, evaluation_rule, interaction_modes,
              duration_config, status, version
       FROM practice_scene_templates
       WHERE (tenant_id = 0 OR tenant_id = ?) AND status = 'ACTIVE'
       ORDER BY tenant_id DESC, id ASC`,
      [tenantId],
    );
    return rows.map(mapRow);
  }

  public async findSceneByCode(
    tenantId: number,
    sceneCode: string,
  ): Promise<PracticeSceneTemplate | null> {
    const [rows] = await this.pool.query<SceneRow[]>(
      `SELECT id, tenant_id, scene_code, scene_name, category, description,
              training_objectives, ai_role_config, difficulty_config,
              conversation_strategy, evaluation_rule, interaction_modes,
              duration_config, status, version
       FROM practice_scene_templates
       WHERE scene_code = ? AND (tenant_id = ? OR tenant_id = 0)
       ORDER BY tenant_id DESC
       LIMIT 1`,
      [sceneCode, tenantId],
    );
    const row = rows[0];
    return row ? mapRow(row) : null;
  }

  public async upsertScene(input: UpsertSceneInput): Promise<PracticeSceneTemplate> {
    const status: SceneStatus = input.status ?? 'ACTIVE';
    await this.pool.query(
      `INSERT INTO practice_scene_templates (
         tenant_id, scene_code, scene_name, category, description,
         training_objectives, ai_role_config, difficulty_config,
         conversation_strategy, evaluation_rule, interaction_modes,
         duration_config, status, version
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
       ON DUPLICATE KEY UPDATE
         scene_name = VALUES(scene_name),
         category = VALUES(category),
         description = VALUES(description),
         training_objectives = VALUES(training_objectives),
         ai_role_config = VALUES(ai_role_config),
         difficulty_config = VALUES(difficulty_config),
         conversation_strategy = VALUES(conversation_strategy),
         evaluation_rule = VALUES(evaluation_rule),
         interaction_modes = VALUES(interaction_modes),
         duration_config = VALUES(duration_config),
         status = VALUES(status),
         version = version + 1`,
      [
        input.tenantId,
        input.sceneCode,
        input.sceneName,
        input.category,
        input.description,
        JSON.stringify(input.trainingObjectives),
        JSON.stringify(input.aiRoleConfig),
        JSON.stringify(input.difficultyConfig),
        JSON.stringify(input.conversationStrategy),
        JSON.stringify(input.evaluationRule),
        JSON.stringify(input.interactionModes),
        JSON.stringify(input.durationConfig),
        status,
      ],
    );

    const saved = await this.findSceneByCode(input.tenantId, input.sceneCode);
    if (!saved) {
      throw new Error('Failed to load upserted scene template');
    }

    await this.pool.query(
      `INSERT IGNORE INTO practice_scene_versions (scene_id, version, snapshot_json, change_note)
       VALUES (?, ?, ?, ?)`,
      [saved.id, saved.version, JSON.stringify(saved), input.changeNote ?? 'config update'],
    );

    return saved;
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
    const [res] = await this.pool.query<ResultSetHeader>(
      `INSERT INTO practice_scene_reviews (
         tenant_id, session_no, scene_code, reviewer_id, adjusted_score, review_comment, rescore_requested
       ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        input.tenantId,
        input.sessionNo,
        input.sceneCode,
        input.reviewerId,
        input.adjustedScore,
        input.reviewComment,
        input.rescoreRequested ? 1 : 0,
      ],
    );
    return {
      id: Number(res.insertId),
      ...input,
    };
  }
}
