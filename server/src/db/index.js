import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { DatabaseSync } from 'node:sqlite';
import pg from 'pg';
import { env } from '../config/env.js';

const { Pool } = pg;
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let sqliteDb = null;
let pgPool = null;

function convertPlaceholders(sql) {
  let index = 0;
  let inSingleQuote = false;
  let result = '';
  for (let i = 0; i < sql.length; i += 1) {
    const ch = sql[i];
    if (ch === "'" && sql[i - 1] !== '\\') {
      inSingleQuote = !inSingleQuote;
      result += ch;
    } else if (ch === '?' && !inSingleQuote) {
      index += 1;
      result += `$${index}`;
    } else {
      result += ch;
    }
  }
  return result;
}

function makeExecutor(pgClient = null) {
  const isPg = env.dbClient === 'postgres' || env.dbClient === 'postgresql';

  return {
    isPg,
    async query(sql, params = []) {
      if (isPg) {
        const target = pgClient || pgPool;
        const res = await target.query(convertPlaceholders(sql), params);
        return { rows: res.rows, rowCount: res.rowCount };
      }
      const stmt = sqliteDb.prepare(sql);
      const rows = stmt.all(...params);
      return { rows, rowCount: rows.length };
    },

    async get(sql, params = []) {
      const { rows } = await this.query(sql, params);
      return rows[0] || null;
    },

    async run(sql, params = []) {
      if (isPg) {
        const target = pgClient || pgPool;
        let pgSql = convertPlaceholders(sql).trim();
        const isInsert = /^insert\s+into/i.test(pgSql);
        const hasReturning = /\breturning\b/i.test(pgSql);
        if (isInsert && !hasReturning) {
          pgSql = `${pgSql} RETURNING id`;
        }
        const res = await target.query(pgSql, params);
        return {
          lastInsertId: res.rows?.[0]?.id ?? null,
          changes: res.rowCount ?? 0,
          rows: res.rows || [],
        };
      }
      const stmt = sqliteDb.prepare(sql);
      const info = stmt.run(...params);
      return {
        lastInsertId: Number(info.lastInsertRowid ?? 0),
        changes: Number(info.changes ?? 0),
        rows: [],
      };
    },
  };
}

export async function initDb() {
  const isPg = env.dbClient === 'postgres' || env.dbClient === 'postgresql';

  if (isPg) {
    if (!env.databaseUrl) {
      throw new Error('DATABASE_URL must be set when DB_CLIENT=postgres');
    }
    pgPool = new Pool({
      connectionString: env.databaseUrl,
      ssl: env.dbSsl ? { rejectUnauthorized: false } : false,
    });
    const schemaPath = path.join(__dirname, 'schema.postgres.sql');
    const schemaSql = fs.readFileSync(schemaPath, 'utf-8');
    await pgPool.query(schemaSql);
    await pgPool.query("ALTER TABLE products ADD COLUMN IF NOT EXISTS specifications_text TEXT DEFAULT ''");
    await pgPool.query('ALTER TABLE companies ADD COLUMN IF NOT EXISTS owner_user_id INTEGER');
    await pgPool.query('ALTER TABLE admin_users ADD COLUMN IF NOT EXISTS is_active INTEGER NOT NULL DEFAULT 1');
    await pgPool.query('CREATE INDEX IF NOT EXISTS idx_companies_owner ON companies(owner_user_id)');
    console.log('[DB] Connected to PostgreSQL and verified schema.');
  } else {
    fs.mkdirSync(path.dirname(env.sqlitePath), { recursive: true });
    sqliteDb = new DatabaseSync(env.sqlitePath);
    const schemaPath = path.join(__dirname, 'schema.sqlite.sql');
    const schemaSql = fs.readFileSync(schemaPath, 'utf-8');
    sqliteDb.exec(schemaSql);
    const userCols = sqliteDb.prepare('PRAGMA table_info(admin_users)').all();
    if (!userCols.some((c) => c.name === 'is_active')) {
      sqliteDb.exec('ALTER TABLE admin_users ADD COLUMN is_active INTEGER NOT NULL DEFAULT 1');
    }
    const cols = sqliteDb.prepare('PRAGMA table_info(products)').all();
    if (!cols.some((c) => c.name === 'specifications_text')) {
      sqliteDb.exec("ALTER TABLE products ADD COLUMN specifications_text TEXT DEFAULT ''");
    }
    const coCols = sqliteDb.prepare('PRAGMA table_info(companies)').all();
    if (!coCols.some((c) => c.name === 'owner_user_id')) {
      sqliteDb.exec('ALTER TABLE companies ADD COLUMN owner_user_id INTEGER');
    }
    sqliteDb.exec('CREATE INDEX IF NOT EXISTS idx_companies_owner ON companies(owner_user_id)');
    console.log(`[DB] Connected to SQLite at ${env.sqlitePath}`);
  }
}

export const db = {
  query: (sql, params = []) => makeExecutor().query(sql, params),
  get: (sql, params = []) => makeExecutor().get(sql, params),
  run: (sql, params = []) => makeExecutor().run(sql, params),
  isPostgres: () => env.dbClient === 'postgres' || env.dbClient === 'postgresql',

  async transaction(fn) {
    const isPg = this.isPostgres();
    if (isPg) {
      const client = await pgPool.connect();
      const tx = makeExecutor(client);
      try {
        await client.query('BEGIN');
        const result = await fn(tx);
        await client.query('COMMIT');
        return result;
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      } finally {
        client.release();
      }
    } else {
      const tx = makeExecutor();
      sqliteDb.exec('BEGIN');
      try {
        const result = await fn(tx);
        sqliteDb.exec('COMMIT');
        return result;
      } catch (err) {
        sqliteDb.exec('ROLLBACK');
        throw err;
      }
    }
  },
};
