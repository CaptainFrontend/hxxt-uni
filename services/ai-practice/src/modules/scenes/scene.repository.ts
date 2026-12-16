import type { PracticeSceneTemplate, SceneReviewRecord, SceneStatus } from './scene.types.js';

export interface UpsertSceneInput {
  tenantId: number;
  sceneCode: string;
  sceneName: string;
  category: string;
  description: string;
  trainingObjectives: string[];
  aiRoleConfig: PracticeSceneTemplate['aiRoleConfig'];
  difficultyConfig: PracticeSceneTemplate['difficultyConfig'];
  conversationStrategy: PracticeSceneTemplate['conversationStrategy'];
  evaluationRule: PracticeSceneTemplate['evaluationRule'];
  interactionModes: string[];
  durationConfig: PracticeSceneTemplate['durationConfig'];
  status?: SceneStatus;
  changeNote?: string;
}

export interface SceneRepository {
  listScenes(tenantId: number): Promise<PracticeSceneTemplate[]>;
  findSceneByCode(tenantId: number, sceneCode: string): Promise<PracticeSceneTemplate | null>;
  upsertScene(input: UpsertSceneInput): Promise<PracticeSceneTemplate>;
  createHumanReview(input: {
    tenantId: number;
    sessionNo: string;
    sceneCode: string;
    reviewerId: number;
    adjustedScore: number | null;
    reviewComment: string;
    rescoreRequested: boolean;
  }): Promise<SceneReviewRecord>;
}
