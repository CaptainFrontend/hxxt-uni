import { describe, expect, it } from 'vitest';
import {
  buildBeforeAfterComparison,
  normalizeSevenDimensions,
  SEVEN_DIMENSIONS,
} from '../src/modules/edu-linkage/seven-dimensions.js';

describe('TASK-314: Seven-Dimension 100-Point Rubric & Before/After Growth Report', () => {
  it('enforces exact 7-dimension weights summing to 100 points and recommends weak modules', () => {
    const totalWeight = SEVEN_DIMENSIONS.reduce((sum, d) => sum + d.maxScore, 0);
    expect(totalWeight).toBe(100);
    expect(SEVEN_DIMENSIONS.map((d) => [d.name, d.maxScore])).toEqual([
      ['汇报逻辑', 15],
      ['工作成果', 20],
      ['数据支撑', 15],
      ['问题分析', 15],
      ['现场应答', 15],
      ['表达沟通', 10],
      ['规划能力', 10],
    ]);

    const entry = normalizeSevenDimensions({
      logic: 9,
      achievements: 12,
      data_support: 7,
      problem_analysis: 8,
      live_qa: 8,
      communication: 6,
      planning: 6,
    });
    expect(entry.totalScore).toBe(56);
    expect(entry.abilityLevel).toBe('待提升（L1）');
    expect(entry.weaknesses.length).toBe(3);
    expect(entry.weaknesses[0]!.dimensionCode).toBe('data_support');
    expect(entry.weaknesses[0]!.recommendedGameCode).toBe('data_spotter');

    const finalRes = normalizeSevenDimensions({
      logic: 13.5,
      achievements: 17.5,
      data_support: 13,
      problem_analysis: 12.5,
      live_qa: 13,
      communication: 8.5,
      planning: 8.5,
    });
    expect(finalRes.totalScore).toBe(86.5);
    expect(finalRes.abilityLevel).toBe('优秀（L4）');

    const cmp = buildBeforeAfterComparison(entry.dimensions, finalRes.dimensions);
    const dataCmp = cmp.find((c) => c.code === 'data_support')!;
    expect(dataCmp.beforeScore).toBe(7);
    expect(dataCmp.afterScore).toBe(13);
    expect(dataCmp.delta).toBe(6);
  });
});
