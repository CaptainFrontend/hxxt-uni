export interface RoleProfile {
  id: number;
  name: string;
  identity: string;
  personality: string;
  speakingStyle: string;
  behaviorRules: string[];
  knowledgeScope: string[];
  forbiddenBehaviors: string[];
  version: number;
}

export interface RoleState {
  attitudeLevel: 'resistant' | 'neutral' | 'cooperative';
  turnCount: number;
}
