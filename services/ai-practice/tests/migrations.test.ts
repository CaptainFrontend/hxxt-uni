import fs from 'node:fs/promises';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  discoverMigrations,
  resolveMigrationsDir,
} from '../src/infrastructure/database/migrate.js';

const EXPECTED_TABLES = [
  'ai_practice_course',
  'ai_practice_role',
  'ai_practice_scenario',
  'ai_practice_session',
  'ai_practice_message',
  'ai_practice_evaluation',
  'ai_practice_score_detail',
  'ai_practice_prompt',
  'ai_practice_model_config',
  'ai_practice_usage',
];

const REQUIRED_INDEXES = [
  'uniq_session_no',
  'idx_session_user_created',
  'uniq_session_sequence',
  'uniq_evaluation_session_id',
  'idx_scenario_course_id',
  'idx_message_session_id',
  'idx_usage_session_id',
];

describe('Database Migrations (TASK-002)', () => {
  it('discovers paired up and down migration scripts', async () => {
    const dir = resolveMigrationsDir();
    const pairs = await discoverMigrations(dir);
    expect(pairs.length).toBeGreaterThanOrEqual(1);
    for (const pair of pairs) {
      await expect(fs.access(pair.upPath)).resolves.toBeUndefined();
      await expect(fs.access(pair.downPath)).resolves.toBeUndefined();
    }
  });

  it('defines all 10 ai_practice tables with utf8mb4, idempotency, and required indexes', async () => {
    const dir = resolveMigrationsDir();
    const upSql = await fs.readFile(path.join(dir, '0001_ai_practice_init.up.sql'), 'utf8');
    const downSql = await fs.readFile(path.join(dir, '0001_ai_practice_init.down.sql'), 'utf8');

    for (const table of EXPECTED_TABLES) {
      expect(upSql).toContain(`CREATE TABLE IF NOT EXISTS \`${table}\``);
      expect(downSql).toContain(`DROP TABLE IF EXISTS \`${table}\``);
    }

    for (const idx of REQUIRED_INDEXES) {
      expect(upSql).toContain(idx);
    }

    const charsetMatches = upSql.match(/DEFAULT CHARSET=utf8mb4/g) ?? [];
    expect(charsetMatches.length).toBe(EXPECTED_TABLES.length);
  });
});
