export type DifficultyLevel = 'beginner' | 'intermediate' | 'advanced';

export interface ScenarioProfile {
  id: number;
  courseId: number;
  name: string;
  description: string;
  background: string;
  learnerIdentity: string;
  objectives: string[];
  difficulty: DifficultyLevel;
  maxTurns: number;
  duration: number;
}
