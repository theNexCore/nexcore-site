import 'server-only';
import { Pool, types } from 'pg';

/**
 * Database for the staff back office and the public business count.
 * The tables are created the first time they are needed, so connecting a
 * Neon database to the Vercel project is the only setup step.
 */

// DATE columns stay "YYYY-MM-DD" instead of shifting with the time zone.
types.setTypeParser(1082, (v) => v);

const url = () => process.env.DATABASE_URL || process.env.POSTGRES_URL || '';
export const dbReady = () => url() !== '';

const SCHEMA = `
CREATE TABLE IF NOT EXISTS staff (
  id serial PRIMARY KEY,
  name text NOT NULL,
  email text NOT NULL,
  role text NOT NULL DEFAULT 'staff' CHECK (role IN ('owner','staff')),
  password_hash text,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS staff_email ON staff (lower(email));
CREATE TABLE IF NOT EXISTS staff_sessions (
  token_hash text PRIMARY KEY,
  staff_id int NOT NULL REFERENCES staff(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL
);
CREATE TABLE IF NOT EXISTS staff_invites (
  token_hash text PRIMARY KEY,
  staff_id int NOT NULL REFERENCES staff(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL
);
CREATE TABLE IF NOT EXISTS staff_login_failures (
  key text NOT NULL,
  at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS staff_login_failures_key ON staff_login_failures (key, at);
CREATE TABLE IF NOT EXISTS ticker_entries (
  id serial PRIMARY KEY,
  name text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('business','partnership','collaboration','project','initiative')),
  started_on date NOT NULL,
  notes text NOT NULL DEFAULT '',
  counts boolean NOT NULL DEFAULT true,
  created_by int REFERENCES staff(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_by int REFERENCES staff(id),
  updated_at timestamptz NOT NULL DEFAULT now(),
  removed_at timestamptz
);`;

const g = globalThis as unknown as { ncPool?: Pool; ncSchema?: Promise<void> };

function pool(): Pool {
  if (!g.ncPool) {
    const connectionString = url();
    if (!connectionString) throw new Error('No database is connected.');
    const local = /@(localhost|127\.0\.0\.1)[:/]/.test(connectionString);
    g.ncPool = new Pool({
      connectionString,
      max: 5,
      connectionTimeoutMillis: 8000,
      ssl: local ? false : { rejectUnauthorized: true },
    });
    // An idle connection dropped by the server must not take the process down.
    g.ncPool.on('error', (e) => console.error('[staff db]', e.message));
  }
  return g.ncPool;
}

async function createTables() {
  const c = await pool().connect();
  try {
    await c.query('BEGIN');
    // Two first requests at once would otherwise race to create the tables.
    await c.query('SELECT pg_advisory_xact_lock(5590281)');
    await c.query(SCHEMA);
    await c.query('COMMIT');
  } catch (e) {
    await c.query('ROLLBACK').catch(() => {});
    throw e;
  } finally {
    c.release();
  }
}

/** Tagged-template SQL. Values are always bound as parameters. */
export async function sql<T = Record<string, unknown>>(
  strings: TemplateStringsArray,
  ...values: unknown[]
): Promise<T[]> {
  g.ncSchema ??= createTables().catch((e) => {
    g.ncSchema = undefined;
    throw e;
  });
  await g.ncSchema;
  const text = strings.reduce((a, s, i) => a + s + (i < values.length ? `$${i + 1}` : ''), '');
  return (await pool().query(text, values)).rows as T[];
}
