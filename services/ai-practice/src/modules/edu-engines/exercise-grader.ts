import type { EduGameConfig, EduQuestion, InteractiveQuestionType } from './edu-engines.types.js';

export interface GradeResult {
  isCorrect: boolean;
  score: number;
  maxScore: number;
  feedback: string;
}

function normalizeStr(val: unknown): string {
  return String(val ?? '')
    .trim()
    .toLowerCase();
}

function asStringArray(val: unknown): string[] {
  if (Array.isArray(val)) return val.map((v) => String(v).trim()).filter(Boolean);
  if (typeof val === 'string' && val.trim()) return [val.trim()];
  return [];
}

/**
 * 统一 7 类互动题型自动评分器（TASK-306）
 */
export function gradeInteractiveQuestion(
  question: Pick<EduQuestion, 'questionType' | 'answer' | 'score' | 'explanation'>,
  userAnswer: unknown,
): GradeResult {
  const maxScore = Number(question.score || 10);
  const qType: InteractiveQuestionType = question.questionType;
  const expected = question.answer ?? {};

  switch (qType) {
    case 'single_choice':
    case 'true_false': {
      const correct = normalizeStr(expected.correct ?? expected.value);
      const actual = normalizeStr(userAnswer);
      const isCorrect = correct !== '' && actual === correct;
      return {
        isCorrect,
        score: isCorrect ? maxScore : 0,
        maxScore,
        feedback: isCorrect
          ? `回答正确！${question.explanation || ''}`.trim()
          : `回答有误，正确答案应为「${String(expected.correct ?? expected.value ?? '')}」。${question.explanation || ''}`.trim(),
      };
    }

    case 'multiple_choice': {
      const correctSet = new Set(asStringArray(expected.correct).map((s) => s.toLowerCase()));
      const actualSet = new Set(asStringArray(userAnswer).map((s) => s.toLowerCase()));
      const exact =
        correctSet.size > 0 &&
        correctSet.size === actualSet.size &&
        Array.from(correctSet).every((v) => actualSet.has(v));
      if (exact) {
        return {
          isCorrect: true,
          score: maxScore,
          maxScore,
          feedback: `多选完全正确！${question.explanation || ''}`.trim(),
        };
      }
      const hits = Array.from(actualSet).filter((v) => correctSet.has(v)).length;
      const wrongPicks = Array.from(actualSet).filter((v) => !correctSet.has(v)).length;
      const partialScore =
        wrongPicks === 0 && hits > 0 ? Math.round((hits / correctSet.size) * maxScore * 0.5) : 0;
      return {
        isCorrect: false,
        score: partialScore,
        maxScore,
        feedback:
          `多选未全中，正确选项为 ${Array.from(correctSet).join(', ')}。${question.explanation || ''}`.trim(),
      };
    }

    case 'fill_blank': {
      const blanks = Array.isArray(expected.blanks) ? expected.blanks : [expected.correct];
      const answers = Array.isArray(userAnswer) ? userAnswer : [userAnswer];
      let matched = 0;
      for (let i = 0; i < blanks.length; i += 1) {
        const accepted = Array.isArray(blanks[i]) ? blanks[i] : [blanks[i]];
        const actual = normalizeStr(answers[i]);
        if (accepted.some((a: unknown) => normalizeStr(a) === actual && actual !== '')) {
          matched += 1;
        }
      }
      const ratio = blanks.length > 0 ? matched / blanks.length : 0;
      const isCorrect = ratio === 1;
      return {
        isCorrect,
        score: Math.round(maxScore * ratio),
        maxScore,
        feedback: isCorrect
          ? `填空全部正确！${question.explanation || ''}`.trim()
          : `共 ${blanks.length} 空，答对 ${matched} 空。${question.explanation || ''}`.trim(),
      };
    }

    case 'drag_sort': {
      const expectedOrder = asStringArray(expected.order);
      const actualOrder = asStringArray(userAnswer);
      const total = expectedOrder.length;
      let exactPos = 0;
      for (let i = 0; i < total; i += 1) {
        if (actualOrder[i] === expectedOrder[i]) exactPos += 1;
      }
      const isCorrect = total > 0 && exactPos === total && actualOrder.length === total;
      return {
        isCorrect,
        score: total > 0 ? Math.round((exactPos / total) * maxScore) : 0,
        maxScore,
        feedback: isCorrect
          ? `排序完全正确！${question.explanation || ''}`.trim()
          : `排序位置匹配 ${exactPos}/${total} 项。${question.explanation || ''}`.trim(),
      };
    }

    case 'matching': {
      const expectedPairs = (expected.pairs ?? {}) as Record<string, string>;
      const actualPairs = (
        typeof userAnswer === 'object' && userAnswer !== null ? userAnswer : {}
      ) as Record<string, string>;
      const keys = Object.keys(expectedPairs);
      let hits = 0;
      for (const k of keys) {
        if (normalizeStr(actualPairs[k]) === normalizeStr(expectedPairs[k])) hits += 1;
      }
      const isCorrect = keys.length > 0 && hits === keys.length;
      return {
        isCorrect,
        score: keys.length > 0 ? Math.round((hits / keys.length) * maxScore) : 0,
        maxScore,
        feedback: isCorrect
          ? `匹配全部正确！${question.explanation || ''}`.trim()
          : `匹配正确 ${hits}/${keys.length} 组。${question.explanation || ''}`.trim(),
      };
    }

    case 'text_rewrite': {
      const text = String(userAnswer ?? '').trim();
      const keywords = asStringArray(expected.requiredKeywords);
      const minLength = Number(expected.minLength ?? 15);
      const forbidden = asStringArray(expected.forbiddenVagueWords);
      const hasNumberRequired = Boolean(expected.requireMetrics);

      let ratio = 0;
      const notes: string[] = [];

      if (text.length >= minLength) {
        ratio += 0.3;
      } else {
        notes.push(`改写字数偏短（建议不少于 ${minLength} 字）`);
      }

      if (keywords.length > 0) {
        const hitCount = keywords.filter((kw) => text.includes(kw)).length;
        ratio += 0.4 * (hitCount / keywords.length);
        if (hitCount < keywords.length) {
          notes.push(`建议补充关键要素：${keywords.filter((kw) => !text.includes(kw)).join('、')}`);
        }
      } else {
        ratio += 0.4;
      }

      const hasMetric = /\d+(\.\d+)?(%|万|千|倍|天|小时|人|个|项)?/.test(text);
      if (!hasNumberRequired || hasMetric) {
        ratio += 0.2;
      } else {
        notes.push('缺少量化数据指标支撑');
      }

      const vagueHits = forbidden.filter((w) => text.includes(w));
      if (vagueHits.length === 0) {
        ratio += 0.1;
      } else {
        notes.push(`仍包含空泛词汇：${vagueHits.join('、')}`);
      }

      const score = Math.round(maxScore * Math.min(1, ratio));
      const isCorrect = score >= Math.round(maxScore * 0.7);
      return {
        isCorrect,
        score,
        maxScore,
        feedback: isCorrect
          ? `改写质量达标（${score}/${maxScore}）！${question.explanation || ''}`.trim()
          : `改写得分 ${score}/${maxScore}：${notes.join('；')}。${question.explanation || ''}`.trim(),
      };
    }
  }
}

export interface GameEvaluationResult {
  score: number;
  maxScore: number;
  passed: boolean;
  pointsEarned: number;
  badgeAwarded: string | null;
  feedback: string;
}

/**
 * 统一 5 款内置述职游戏关卡评估器（TASK-307）
 * - structure_puzzle（述职结构拼图）
 * - data_spotter（数据找茬）
 * - challenge_60s（60秒挑战）
 * - scenario_decision（情景决策）
 * - leader_followup（领导连续追问）
 */
export function evaluateGamePlay(
  game: EduGameConfig,
  payload: Record<string, unknown>,
  hintsUsed: number,
  spentSeconds: number,
): GameEvaluationResult {
  const maxScore = 100;
  const cfg = game.config ?? {};
  let rawScore = 0;
  let feedback = '';

  switch (game.gameCode) {
    case 'structure_puzzle': {
      const expected = asStringArray(cfg.expectedOrder);
      const submitted = asStringArray(payload.order);
      const total = expected.length || 1;
      let hits = 0;
      for (let i = 0; i < expected.length; i += 1) {
        if (submitted[i] === expected[i]) hits += 1;
      }
      rawScore = Math.round((hits / total) * 100);
      feedback = `述职结构拼图匹配 ${hits}/${expected.length} 个模块顺序`;
      break;
    }

    case 'data_spotter': {
      const issues = new Set(asStringArray(cfg.issueIds));
      const found = new Set(asStringArray(payload.foundIds));
      let hits = 0;
      let falsePos = 0;
      for (const id of found) {
        if (issues.has(id)) hits += 1;
        else falsePos += 1;
      }
      const base = issues.size > 0 ? (hits / issues.size) * 100 : 0;
      rawScore = Math.max(0, Math.round(base - falsePos * 10));
      feedback = `数据找茬识别出 ${hits}/${issues.size} 处漏洞（误报 ${falsePos} 处）`;
      break;
    }

    case 'challenge_60s': {
      const transcript = String(payload.transcript ?? '').trim();
      const keywords = asStringArray(cfg.keywords);
      const withinTime = spentSeconds <= Number(cfg.timeLimitSeconds ?? 60);
      const hitCount = keywords.filter((k) => transcript.includes(k)).length;
      const kwScore = keywords.length > 0 ? (hitCount / keywords.length) * 60 : 40;
      const metricBonus = /\d+/.test(transcript) ? 20 : 0;
      const timeBonus = withinTime && transcript.length >= 30 ? 20 : 0;
      rawScore = Math.min(100, Math.round(kwScore + metricBonus + timeBonus));
      feedback = `60秒挑战命中 ${hitCount}/${keywords.length} 个核心要点，用时 ${spentSeconds} 秒`;
      break;
    }

    case 'scenario_decision': {
      const choices = (payload.choices ?? {}) as Record<string, string>;
      const optimal = (cfg.optimalChoices ?? {}) as Record<string, string>;
      const keys = Object.keys(optimal);
      let hits = 0;
      for (const k of keys) {
        if (normalizeStr(choices[k]) === normalizeStr(optimal[k])) hits += 1;
      }
      rawScore = keys.length > 0 ? Math.round((hits / keys.length) * 100) : 70;
      feedback = `情景决策最佳选择 ${hits}/${keys.length} 题`;
      break;
    }

    case 'leader_followup': {
      const answers = Array.isArray(payload.answers) ? payload.answers.map(String) : [];
      const minRounds = Number(cfg.minRounds ?? 3);
      const structuredCount = answers.filter(
        (a) => a.trim().length >= 20 && (/\d+/.test(a) || /改进|措施|计划|责任|数据/.test(a)),
      ).length;
      rawScore = Math.min(100, Math.round((structuredCount / Math.max(1, minRounds)) * 100));
      feedback = `领导连续追问高质量应答 ${structuredCount}/${minRounds} 轮`;
      break;
    }

    default: {
      rawScore = Math.max(0, Math.min(100, Number(payload.score ?? 80)));
      feedback = `已完成关卡「${game.title}」`;
    }
  }

  // Hint penalty: -5 per hint used (floor 0)
  const finalScore = Math.max(0, rawScore - Math.max(0, hintsUsed) * 5);
  const passed = finalScore >= game.passScore;
  const pointsEarned = passed ? game.pointsReward : Math.round(game.pointsReward * 0.2);

  return {
    score: finalScore,
    maxScore,
    passed,
    pointsEarned,
    badgeAwarded: passed && game.badgeCode ? game.badgeCode : null,
    feedback: hintsUsed > 0 ? `${feedback}（使用提示 ${hintsUsed} 次）` : feedback,
  };
}
