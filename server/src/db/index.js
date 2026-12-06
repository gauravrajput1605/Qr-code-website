import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import pg from 'pg';
import { env } from '../config/env.js';

const { Pool } = pg;
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let nativeSqliteDb = null;
let sqlJsDb = null;
let inSqlJsTransaction = false;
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

function persistSqlJs() {
  if (!sqlJsDb || inSqlJsTransaction) return;
  const data = sqlJsDb.export();
  fs.writeFileSync(env.sqlitePath, Buffer.from(data));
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
      if (nativeSqliteDb) {
        const stmt = nativeSqliteDb.prepare(sql);
        const rows = stmt.all(...params);
        return { rows, rowCount: rows.length };
      }
      const stmt = sqlJsDb.prepare(sql);
      stmt.bind(params);
      const rows = [];
      while (stmt.step()) {
        rows.push(stmt.getAsObject());
      }
      stmt.free();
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
      if (nativeSqliteDb) {
        const stmt = nativeSqliteDb.prepare(sql);
        const info = stmt.run(...params);
        return {
          lastInsertId: Number(info.lastInsertRowid ?? 0),
          changes: Number(info.changes ?? 0),
          rows: [],
        };
      }
      sqlJsDb.run(sql, params);
      const changesRes = sqlJsDb.exec('SELECT changes() AS c, last_insert_rowid() AS id');
      const row = changesRes?.[0]?.values?.[0] || [0, 0];
      persistSqlJs();
      return {
        lastInsertId: Number(row[1] ?? 0),
        changes: Number(row[0] ?? 0),
        rows: [],
      };
    },
  };
}

function runSqliteMigrations(execFn, queryFn) {
  const userCols = queryFn('PRAGMA table_info(admin_users)');
  if (!userCols.some((c) => c.name === 'is_active')) {
    execFn('ALTER TABLE admin_users ADD COLUMN is_active INTEGER NOT NULL DEFAULT 1');
  }
  const cols = queryFn('PRAGMA table_info(products)');
  if (!cols.some((c) => c.name === 'specifications_text')) {
    execFn("ALTER TABLE products ADD COLUMN specifications_text TEXT DEFAULT ''");
  }
  const coCols = queryFn('PRAGMA table_info(companies)');
  if (!coCols.some((c) => c.name === 'owner_user_id')) {
    execFn('ALTER TABLE companies ADD COLUMN owner_user_id INTEGER');
  }
  execFn('CREATE INDEX IF NOT EXISTS idx_companies_owner ON companies(owner_user_id)');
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
    const schemaPath = path.join(__dirname, 'schema.sqlite.sql');
    const schemaSql = fs.readFileSync(schemaPath, 'utf-8');

    try {
      const { DatabaseSync } = await import('node:sqlite');
      nativeSqliteDb = new DatabaseSync(env.sqlitePath);
      nativeSqliteDb.exec(schemaSql);
      runSqliteMigrations(
        (s) => nativeSqliteDb.exec(s),
        (s) => nativeSqliteDb.prepare(s).all()
      );
      console.log(`[DB] Connected to SQLite (node:sqlite) at ${env.sqlitePath}`);
    } catch {
      const { default: initSqlJs } = await import('sql.js');
      const SQL = await initSqlJs();
      const existingBytes = fs.existsSync(env.sqlitePath) ? fs.readFileSync(env.sqlitePath) : null;
      sqlJsDb = existingBytes ? new SQL.Database(existingBytes) : new SQL.Database();
      sqlJsDb.exec(schemaSql);
      runSqliteMigrations(
        (s) => sqlJsDb.exec(s),
        (s) => {
          const stmt = sqlJsDb.prepare(s);
          const out = [];
          while (stmt.step()) out.push(stmt.getAsObject());
          stmt.free();
          return out;
        }
      );
      persistSqlJs();
      console.log(`[DB] Connected to SQLite (sql.js fallback) at ${env.sqlitePath}`);
    }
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
    }
    if (nativeSqliteDb) {
      const tx = makeExecutor();
      nativeSqliteDb.exec('BEGIN');
      try {
        const result = await fn(tx);
        nativeSqliteDb.exec('COMMIT');
        return result;
      } catch (err) {
        nativeSqliteDb.exec('ROLLBACK');
        throw err;
      }
    }
    const tx = makeExecutor();
    inSqlJsTransaction = true;
    sqlJsDb.exec('BEGIN');
    try {
      const result = await fn(tx);
      sqlJsDb.exec('COMMIT');
      inSqlJsTransaction = false;
      persistSqlJs();
      return result;
    } catch (err) {
      sqlJsDb.exec('ROLLBACK');
      inSqlJsTransaction = false;
      throw err;
    }
  },
};
