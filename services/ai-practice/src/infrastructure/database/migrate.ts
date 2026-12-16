import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mysql, { type RowDataPacket } from 'mysql2/promise';
import { loadConfig, type AppConfig } from '../config/env.js';

export interface MigrationPair {
  version: string;
  upPath: string;
  downPath: string;
}

interface MigrationRow extends RowDataPacket {
  version: string;
  applied_at: Date;
}

const MIGRATIONS_TABLE = 'ai_practice_schema_migrations';

export function resolveMigrationsDir(): string {
  const currentDir = path.dirname(fileURLToPath(import.meta.url));
  return path.resolve(currentDir, '../../../migrations');
}

export async function discoverMigrations(migrationsDir: string): Promise<MigrationPair[]> {
  const entries = await fs.readdir(migrationsDir);
  const upFiles = entries.filter((f) => f.endsWith('.up.sql')).sort();

  return upFiles.map((upFile) => {
    const version = upFile.replace(/\.up\.sql$/, '');
    const downFile = `${version}.down.sql`;
    return {
      version,
      upPath: path.join(migrationsDir, upFile),
      downPath: path.join(migrationsDir, downFile),
    };
  });
}

async function ensureMigrationsTable(conn: mysql.Connection): Promise<void> {
  await conn.query(`
    CREATE TABLE IF NOT EXISTS \`${MIGRATIONS_TABLE}\` (
      \`version\` VARCHAR(128) NOT NULL,
      \`applied_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (\`version\`)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `);
}

async function createConnection(config: AppConfig): Promise<mysql.Connection> {
  return mysql.createConnection({
    host: config.MYSQL_HOST,
    port: config.MYSQL_PORT,
    user: config.MYSQL_USER,
    password: config.MYSQL_PASSWORD,
    database: config.MYSQL_DATABASE,
    multipleStatements: true,
  });
}

export async function runMigrations(
  action: 'up' | 'down' | 'status',
  config: AppConfig = loadConfig(),
  migrationsDir: string = resolveMigrationsDir(),
): Promise<void> {
  const pairs = await discoverMigrations(migrationsDir);
  const conn = await createConnection(config);

  try {
    await ensureMigrationsTable(conn);
    const [rows] = await conn.query<MigrationRow[]>(
      `SELECT version, applied_at FROM \`${MIGRATIONS_TABLE}\` ORDER BY version ASC`,
    );
    const appliedSet = new Set(rows.map((r) => r.version));

    if (action === 'status') {
      for (const pair of pairs) {
        const status = appliedSet.has(pair.version) ? 'APPLIED' : 'PENDING';
        console.log(`[${status}] ${pair.version}`);
      }
      return;
    }

    if (action === 'up') {
      for (const pair of pairs) {
        if (appliedSet.has(pair.version)) {
          console.log(`[SKIP] ${pair.version} already applied`);
          continue;
        }
        const sql = await fs.readFile(pair.upPath, 'utf8');
        await conn.query(sql);
        await conn.query(`INSERT INTO \`${MIGRATIONS_TABLE}\` (version) VALUES (?)`, [
          pair.version,
        ]);
        console.log(`[UP] Applied ${pair.version}`);
      }
      return;
    }

    // down: revert latest applied migration
    const appliedOrdered = pairs.filter((p) => appliedSet.has(p.version));
    const latest = appliedOrdered.at(-1);
    if (!latest) {
      console.log('[DOWN] No applied migrations to revert');
      return;
    }
    const downSql = await fs.readFile(latest.downPath, 'utf8');
    await conn.query(downSql);
    await conn.query(`DELETE FROM \`${MIGRATIONS_TABLE}\` WHERE version = ?`, [latest.version]);
    console.log(`[DOWN] Reverted ${latest.version}`);
  } finally {
    await conn.end();
  }
}

const isCliEntry =
  process.argv[1] !== undefined && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isCliEntry) {
  const action = (process.argv[2] as 'up' | 'down' | 'status' | undefined) ?? 'status';
  if (!['up', 'down', 'status'].includes(action)) {
    console.error('Usage: migrate.ts <up|down|status>');
    process.exit(1);
  }
  void runMigrations(action).catch((err) => {
    console.error('Migration failed:', err);
    process.exit(1);
  });
}
