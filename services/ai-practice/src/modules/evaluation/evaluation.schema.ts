import { z } from 'zod';
import { AppError, ErrorCode } from '../../common/errors.js';

export const EvidenceItemSchema = z.object({
  message_id: z.string().min(1),
  quote: z.string().min(1),
});

export const DimensionScoreSchema = z.object({
  code: z.string().min(1),
  name: z.string().min(1),
  score: z.number().min(0).max(100),
  weight: z.number().positive(),
  reason: z.string().min(1),
  evidence: z.array(EvidenceItemSchema),
  strengths: z.array(z.string()).default([]),
  weaknesses: z.array(z.string()).default([]),
  suggestions: z.array(z.string()).default([]),
});

export const EvaluationOutputSchema = z.object({
  total_score: z.number().min(0).max(100),
  dimensions: z.array(DimensionScoreSchema).min(1),
  summary: z.string().min(1),
  strengths: z.array(z.string()).default([]),
  weaknesses: z.array(z.string()).default([]),
  suggestions: z.array(z.string()).default([]),
  next_training: z.array(z.string()).default([]),
});

export type ValidatedEvaluationOutput = z.infer<typeof EvaluationOutputSchema> & {
  grade: string;
};

export function computeGrade(totalScore: number): string {
  if (totalScore >= 90) return 'S';
  if (totalScore >= 80) return 'A';
  if (totalScore >= 70) return 'B';
  if (totalScore >= 60) return 'C';
  return 'D';
}

export function validateEvaluationResult(
  raw: unknown,
  learnerMessageIds: Set<string>,
): ValidatedEvaluationOutput {
  const parsed = EvaluationOutputSchema.safeParse(raw);
  if (!parsed.success) {
    throw new AppError(
      `Invalid evaluation schema: ${parsed.error.message}`,
      ErrorCode.BAD_REQUEST,
      422,
    );
  }

  const data = parsed.data;

  // 校验原则：不得凭空生成证据，证据必须定位真实学员消息（排除 AI 消息）
  for (const dim of data.dimensions) {
    for (const ev of dim.evidence) {
      if (!learnerMessageIds.has(ev.message_id)) {
        throw new AppError(
          `Evaluation evidence references invalid or non-learner message_id: ${ev.message_id}`,
          ErrorCode.BAD_REQUEST,
          422,
        );
      }
    }
  }

  // 校验原则：总分权威按各维度得分与权重计算（避免大模型心算四舍五入误差）
  const totalWeight = data.dimensions.reduce((sum, d) => sum + d.weight, 0);
  const weightedSum = data.dimensions.reduce((sum, d) => sum + d.score * d.weight, 0);
  const computedTotal = Math.round((weightedSum / totalWeight) * 100) / 100;

  return {
    ...data,
    total_score: computedTotal,
    grade: computeGrade(computedTotal),
  };
}
