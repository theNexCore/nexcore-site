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
-- Money in the bank, typed in by an owner with the date it was true (Jim, December 23, 2026).
-- Business partners sign in at /partner and see four numbers. By invitation from an owner only (Jim, December 23, 2026).
CREATE TABLE IF NOT EXISTS partners (id serial PRIMARY KEY, name text NOT NULL, email text NOT NULL, password_hash text, created_at timestamptz NOT NULL DEFAULT now());
CREATE UNIQUE INDEX IF NOT EXISTS partners_email ON partners (lower(email));
CREATE TABLE IF NOT EXISTS partner_sessions (token_hash text PRIMARY KEY, partner_id int NOT NULL REFERENCES partners(id) ON DELETE CASCADE, expires_at timestamptz NOT NULL);
CREATE TABLE IF NOT EXISTS partner_invites (token_hash text PRIMARY KEY, partner_id int NOT NULL REFERENCES partners(id) ON DELETE CASCADE, expires_at timestamptz NOT NULL);
CREATE TABLE IF NOT EXISTS bank_balances (
  id serial PRIMARY KEY,
  amount bigint NOT NULL,
  as_of date NOT NULL,
  added_by int REFERENCES staff(id),
  at timestamptz NOT NULL DEFAULT now()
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
);
-- Events made or changed in the back office. "data" is an EventRecord (data/events.ts);
-- a row with the same slug as an event in that file replaces it.
CREATE TABLE IF NOT EXISTS staff_events (
  slug text PRIMARY KEY,
  data jsonb NOT NULL,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('published','draft','hidden')),
  updated_by int REFERENCES staff(id),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS media (
  id text PRIMARY KEY,
  type text NOT NULL,
  bytes bytea NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS registrations (
  id serial PRIMARY KEY,
  event_slug text NOT NULL,
  name text NOT NULL,
  email text NOT NULL DEFAULT '',
  phone text NOT NULL DEFAULT '',
  company text NOT NULL DEFAULT '',
  guests int NOT NULL DEFAULT 0,
  sms_consent boolean NOT NULL DEFAULT false,
  source text NOT NULL CHECK (source IN ('website','eventbrite','door','staff')),
  external_id text UNIQUE,
  checked_in_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS registrations_event ON registrations (event_slug);
CREATE TABLE IF NOT EXISTS visits (
  id serial PRIMARY KEY,
  kind text NOT NULL CHECK (kind IN ('member','event','visitor')),
  name text NOT NULL,
  company text NOT NULL DEFAULT '',
  phone text NOT NULL DEFAULT '',
  reason text NOT NULL DEFAULT '',
  seeing text NOT NULL DEFAULT '',
  member_slug text,
  registration_id int REFERENCES registrations(id) ON DELETE SET NULL,
  at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS visits_at ON visits (at);
CREATE TABLE IF NOT EXISTS kiosks (
  id serial PRIMARY KEY,
  token_hash text NOT NULL UNIQUE,
  label text NOT NULL,
  created_by int REFERENCES staff(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  last_used timestamptz NOT NULL DEFAULT now()
);
-- The room a wall tablet belongs to. Null is the front door.
ALTER TABLE kiosks ADD COLUMN IF NOT EXISTS room text;
-- Everything sent through a form on the website.
CREATE TABLE IF NOT EXISTS submissions (
  id serial PRIMARY KEY,
  form text NOT NULL,
  name text NOT NULL DEFAULT '',
  email text NOT NULL DEFAULT '',
  phone text NOT NULL DEFAULT '',
  company text NOT NULL DEFAULT '',
  fields jsonb NOT NULL DEFAULT '{}',
  status text NOT NULL DEFAULT 'new' CHECK (status IN ('new','working','done')),
  note text NOT NULL DEFAULT '',
  handled_by int REFERENCES staff(id),
  crm_state text NOT NULL DEFAULT 'waiting' CHECK (crm_state IN ('waiting','sent','skipped')),
  crm_number int,
  crm_tries int NOT NULL DEFAULT 0,
  at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS submissions_at ON submissions (at);
-- One row per customer. "number" is their CRM number (C-1709 is 1709).
CREATE TABLE IF NOT EXISTS customers (
  id serial PRIMARY KEY,
  number int UNIQUE,
  name text NOT NULL DEFAULT '',
  company text NOT NULL DEFAULT '',
  email text NOT NULL DEFAULT '',
  phone text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
-- Copies of what Square holds. Money is in cents. Only locations with "use" on are read.
CREATE TABLE IF NOT EXISTS square_locations (
  id text PRIMARY KEY,
  account int NOT NULL,
  name text NOT NULL,
  business text NOT NULL DEFAULT '',
  use boolean NOT NULL,
  synced_at timestamptz
);
CREATE TABLE IF NOT EXISTS square_customers (
  id text PRIMARY KEY,
  account int NOT NULL,
  customer_id int NOT NULL REFERENCES customers(id)
);
CREATE INDEX IF NOT EXISTS square_customers_customer ON square_customers (customer_id);
CREATE TABLE IF NOT EXISTS square_payments (
  id text PRIMARY KEY,
  location_id text NOT NULL REFERENCES square_locations(id),
  square_customer text,
  email text NOT NULL DEFAULT '',
  what text NOT NULL DEFAULT '',
  amount int NOT NULL,
  refunded int NOT NULL DEFAULT 0,
  status text NOT NULL,
  method text NOT NULL DEFAULT '',
  receipt text,
  at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS square_payments_at ON square_payments (at);
CREATE TABLE IF NOT EXISTS square_invoices (
  id text PRIMARY KEY,
  location_id text NOT NULL REFERENCES square_locations(id),
  square_customer text,
  number text NOT NULL DEFAULT '',
  title text NOT NULL DEFAULT '',
  status text NOT NULL,
  total int NOT NULL,
  paid int NOT NULL DEFAULT 0,
  due date,
  link text,
  -- What repeating bill this belongs to, if any.
  series text,
  created_at timestamptz NOT NULL
);
-- Members who can sign in at /member.
CREATE TABLE IF NOT EXISTS member_accounts (
  id serial PRIMARY KEY,
  name text NOT NULL,
  company text NOT NULL DEFAULT '',
  email text NOT NULL,
  plan text NOT NULL,
  password_hash text,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS member_accounts_email ON member_accounts (lower(email));
CREATE TABLE IF NOT EXISTS member_sessions (
  token_hash text PRIMARY KEY,
  member_id int NOT NULL REFERENCES member_accounts(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL
);
CREATE TABLE IF NOT EXISTS member_invites (
  token_hash text PRIMARY KEY,
  member_id int NOT NULL REFERENCES member_accounts(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL
);
-- Owner's changes to the room rules (lib/rooms.ts has the defaults).
CREATE TABLE IF NOT EXISTS settings (
  key text PRIMARY KEY,
  value jsonb NOT NULL,
  updated_by int REFERENCES staff(id),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE EXTENSION IF NOT EXISTS btree_gist;
CREATE TABLE IF NOT EXISTS room_bookings (
  id serial PRIMARY KEY,
  room text NOT NULL,
  member_id int REFERENCES member_accounts(id),
  -- Who it's for when it isn't a member.
  guest text NOT NULL DEFAULT '',
  title text NOT NULL DEFAULT '',
  starts timestamptz NOT NULL,
  ends timestamptz NOT NULL,
  -- Fixed when it's booked, so the price someone agreed to never moves.
  included_min int NOT NULL DEFAULT 0,
  rate int NOT NULL DEFAULT 0,
  charge int NOT NULL DEFAULT 0,
  billing text NOT NULL DEFAULT 'none' CHECK (billing IN ('none','owed','charged','waived')),
  by_staff int REFERENCES staff(id),
  canceled_at timestamptz,
  canceled_by int REFERENCES staff(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (ends > starts),
  -- The database itself refuses two bookings for one room at the same time.
  CONSTRAINT room_bookings_no_overlap EXCLUDE USING gist (room WITH =, tstzrange(starts, ends) WITH &&) WHERE (canceled_at IS NULL)
);
-- Add-on members share the hours of the member they're under.
ALTER TABLE member_accounts ADD COLUMN IF NOT EXISTS under int REFERENCES member_accounts(id);
-- The end they booked, kept when they leave early and "ends" moves up.
ALTER TABLE room_bookings ADD COLUMN IF NOT EXISTS booked_until timestamptz;
ALTER TABLE room_bookings ADD COLUMN IF NOT EXISTS left_at timestamptz;
-- Guests who book and pay online.
ALTER TABLE room_bookings ADD COLUMN IF NOT EXISTS email text NOT NULL DEFAULT '';
ALTER TABLE room_bookings ADD COLUMN IF NOT EXISTS phone text NOT NULL DEFAULT '';
ALTER TABLE room_bookings ADD COLUMN IF NOT EXISTS hold_until timestamptz;
ALTER TABLE room_bookings ADD COLUMN IF NOT EXISTS order_id text;
ALTER TABLE room_bookings ADD COLUMN IF NOT EXISTS link_id text;
ALTER TABLE room_bookings ADD COLUMN IF NOT EXISTS token_hash text;
-- Charging extra time automatically. 'sending' is on its way to Square; 'billed' has a Square bill they haven't paid.
ALTER TABLE room_bookings DROP CONSTRAINT IF EXISTS room_bookings_billing_check;
ALTER TABLE room_bookings ADD CONSTRAINT room_bookings_billing_check CHECK (billing IN ('none','hold','owed','sending','billed','charged','waived','refund'));
ALTER TABLE room_bookings ADD COLUMN IF NOT EXISTS bill_ok boolean NOT NULL DEFAULT false;
ALTER TABLE room_bookings ADD COLUMN IF NOT EXISTS bill_at timestamptz;
ALTER TABLE room_bookings ADD COLUMN IF NOT EXISTS bill_tries int NOT NULL DEFAULT 0;
ALTER TABLE room_bookings ADD COLUMN IF NOT EXISTS bill_ref text;
ALTER TABLE room_bookings ADD COLUMN IF NOT EXISTS bill_note text NOT NULL DEFAULT '';
-- Whether a repeating bill is on auto bill. Only those count as monthly recurring revenue. With no row here, it's whatever Square says.
CREATE TABLE IF NOT EXISTS auto_bills (series text PRIMARY KEY, auto boolean NOT NULL, by int REFERENCES staff(id), at timestamptz NOT NULL DEFAULT now());
CREATE UNIQUE INDEX IF NOT EXISTS room_bookings_order ON room_bookings (order_id);
-- What we know about a member, from onboarding.
CREATE TABLE IF NOT EXISTS member_profiles (
  member_id int PRIMARY KEY REFERENCES member_accounts(id) ON DELETE CASCADE,
  answers jsonb NOT NULL DEFAULT '{}',
  steps jsonb NOT NULL DEFAULT '{}',
  photo text,
  logo text,
  companies jsonb NOT NULL DEFAULT '[]',
  crm_state text NOT NULL DEFAULT 'waiting',
  crm_number int,
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE room_bookings ADD COLUMN IF NOT EXISTS reminded_at timestamptz;
-- What we give away: a membership, an office. Kept after it ends, for the record.
CREATE TABLE IF NOT EXISTS comps (
  id serial PRIMARY KEY,
  name text NOT NULL,
  what text NOT NULL,
  -- What it would cost each month. Cents.
  value int NOT NULL CHECK (value >= 0),
  since date NOT NULL,
  ended date,
  note text NOT NULL DEFAULT '',
  added_by int REFERENCES staff(id),
  added_at timestamptz NOT NULL DEFAULT now()
);
-- The member whose membership this line is.
ALTER TABLE comps ADD COLUMN IF NOT EXISTS member_id int REFERENCES member_accounts(id) ON DELETE SET NULL;
-- On auto bill from this due date on. Null means it isn't.
ALTER TABLE comps ADD COLUMN IF NOT EXISTS auto_from date;
CREATE TABLE IF NOT EXISTS charges (
  id serial PRIMARY KEY,
  customer_id int NOT NULL REFERENCES customers(id),
  location_id text NOT NULL REFERENCES square_locations(id),
  due date NOT NULL,
  cents int NOT NULL CHECK (cents > 0),
  what text NOT NULL,
  state text NOT NULL DEFAULT 'new' CHECK (state IN ('new', 'sending', 'paid', 'declined', 'billed', 'stuck', 'canceled')),
  attempt int NOT NULL DEFAULT 1,
  errors int NOT NULL DEFAULT 0,
  next_at timestamptz NOT NULL DEFAULT now(),
  sent_at timestamptz, checked_at timestamptz, noticed_at timestamptz, suspended_at timestamptz, forgiven_at timestamptz, paid_at timestamptz,
  ref text,
  note text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
-- The database itself refuses to bill one service twice for one date.
CREATE TABLE IF NOT EXISTS charge_lines (charge int NOT NULL REFERENCES charges(id), line int NOT NULL REFERENCES comps(id), due date NOT NULL, what text NOT NULL, cents int NOT NULL, PRIMARY KEY (line, due));
-- People who pay a client's bills and aren't the member. They sign in at /pay and see bills only.
CREATE TABLE IF NOT EXISTS payers (id serial PRIMARY KEY, name text NOT NULL, email text NOT NULL, password_hash text, created_at timestamptz NOT NULL DEFAULT now());
CREATE UNIQUE INDEX IF NOT EXISTS payers_email ON payers (lower(email));
CREATE TABLE IF NOT EXISTS payer_sessions (token_hash text PRIMARY KEY, payer_id int NOT NULL REFERENCES payers(id) ON DELETE CASCADE, expires_at timestamptz NOT NULL);
CREATE TABLE IF NOT EXISTS payer_invites (token_hash text PRIMARY KEY, payer_id int NOT NULL REFERENCES payers(id) ON DELETE CASCADE, expires_at timestamptz NOT NULL);
ALTER TABLE customers ADD COLUMN IF NOT EXISTS payer_id int REFERENCES payers(id);
-- Who a member is in Verkada, when their email doesn't say.
ALTER TABLE member_accounts ADD COLUMN IF NOT EXISTS verkada_id text;
-- Doors turned off, and the groups they go back into. No row means nothing's been changed.
CREATE TABLE IF NOT EXISTS door_access (
  member_id int PRIMARY KEY REFERENCES member_accounts(id),
  state text NOT NULL CHECK (state IN ('closing', 'off', 'opening', 'on')),
  hand boolean NOT NULL DEFAULT false,
  verkada text,
  groups jsonb NOT NULL DEFAULT '[]',
  error text NOT NULL DEFAULT '',
  at timestamptz NOT NULL DEFAULT now()
);
-- One membership agreement being signed, or signed. The words are copied in when it starts.
CREATE TABLE IF NOT EXISTS agreements (
  id serial PRIMARY KEY,
  member_id int NOT NULL REFERENCES member_accounts(id),
  version text NOT NULL,
  body jsonb NOT NULL,
  key_hash text UNIQUE,
  key_until timestamptz,
  initials jsonb NOT NULL DEFAULT '{}',
  signature jsonb,
  signed_name text NOT NULL DEFAULT '',
  signed_at timestamptz,
  seal text NOT NULL DEFAULT '',
  ip text NOT NULL DEFAULT '',
  device text NOT NULL DEFAULT '',
  with_staff int REFERENCES staff(id),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS agreements_member ON agreements (member_id);
-- Once it's signed, the database itself refuses to change it or take it away.
CREATE OR REPLACE FUNCTION keep_signed() RETURNS trigger LANGUAGE plpgsql AS $f$ BEGIN
  IF OLD.signed_at IS NOT NULL THEN RAISE EXCEPTION 'A signed agreement can''t be changed.'; END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END $f$;
CREATE OR REPLACE TRIGGER agreements_signed BEFORE UPDATE OR DELETE ON agreements FOR EACH ROW EXECUTE FUNCTION keep_signed();
-- Notices sent to someone who hasn't accepted the current agreement. The 14 days start with the first one.
-- Who sent them to us, and who gets credit for the sale.
ALTER TABLE member_accounts ADD COLUMN IF NOT EXISTS referred_by text NOT NULL DEFAULT '';
ALTER TABLE member_accounts ADD COLUMN IF NOT EXISTS sold_by int REFERENCES staff(id);
ALTER TABLE member_accounts ADD COLUMN IF NOT EXISTS partner boolean NOT NULL DEFAULT false;
-- Their office door code, 4 to 8 digits, the same on every office they have.
ALTER TABLE member_accounts ADD COLUMN IF NOT EXISTS door_code text NOT NULL DEFAULT '';
-- Whether they want an AI assistant, and the assistant's email they send requests to.
ALTER TABLE member_accounts ADD COLUMN IF NOT EXISTS ai_wanted boolean;
ALTER TABLE member_accounts ADD COLUMN IF NOT EXISTS ai_email text NOT NULL DEFAULT '';
-- A member's other businesses.
ALTER TABLE member_profiles ADD COLUMN IF NOT EXISTS companies jsonb NOT NULL DEFAULT '[]';
CREATE TABLE IF NOT EXISTS agreement_notices (member_id int NOT NULL REFERENCES member_accounts(id), version text NOT NULL, kind text NOT NULL CHECK (kind IN ('start', 'week', 'last')), sent_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (member_id, version, kind));
-- Someone being set up at the doors: added to Verkada, put in their groups, sent the pass. One row a person, so nothing happens twice.
CREATE TABLE IF NOT EXISTS door_setup (member_id int PRIMARY KEY REFERENCES member_accounts(id), groups jsonb NOT NULL, state text NOT NULL DEFAULT 'working' CHECK (state IN ('working', 'done')), tries int NOT NULL DEFAULT 0, error text NOT NULL DEFAULT '', at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS door_log (id serial PRIMARY KEY, member_id int NOT NULL REFERENCES member_accounts(id), what text NOT NULL, at timestamptz NOT NULL DEFAULT now());
-- How Square collects a bill by itself: 'card', 'bank', 'none', or null when we haven't looked.
ALTER TABLE square_invoices ADD COLUMN IF NOT EXISTS autopay text;
-- The repeating Square bill this covers, if one is still going out.
ALTER TABLE comps ADD COLUMN IF NOT EXISTS series text;
ALTER TABLE comps ADD COLUMN IF NOT EXISTS customer_id int REFERENCES customers(id);
-- What each client has: every line is billed or comped, and they all go on one invoice.
ALTER TABLE comps ADD COLUMN IF NOT EXISTS comped boolean NOT NULL DEFAULT true;
ALTER TABLE comps ADD COLUMN IF NOT EXISTS every text NOT NULL DEFAULT 'month' CHECK (every IN ('once', 'month', 'year'));
-- Who gets credit for the sale (Jim, December 22, 2026: commissions). A service with nobody on it goes by the client.
ALTER TABLE customers ADD COLUMN IF NOT EXISTS sold_by int REFERENCES staff(id);
ALTER TABLE comps ADD COLUMN IF NOT EXISTS sold_by int REFERENCES staff(id);
-- Commission (Jim, December 22, 2026), for life: 30% to the assigned staff member. With a referral partner, 20% to the partner and 10% to staff.
ALTER TABLE customers ADD COLUMN IF NOT EXISTS partner text NOT NULL DEFAULT '';
-- Printed under the line, like "Service provided by NexCore".
ALTER TABLE comps ADD COLUMN IF NOT EXISTS says text NOT NULL DEFAULT '';
ALTER TABLE comps ADD COLUMN IF NOT EXISTS location_id text REFERENCES square_locations(id);
-- How many times a line has come around, from its start (or \`since_day\`) until today or until it ended.
CREATE OR REPLACE FUNCTION comp_times(every text, since date, ended date, since_day date) RETURNS int LANGUAGE sql STABLE AS $fn$
  SELECT count(*)::int FROM generate_series(0, CASE WHEN every = 'once' THEN 0 ELSE 600 END) n,
    LATERAL (SELECT (since + CASE WHEN every = 'year' THEN make_interval(years => n) ELSE make_interval(months => n) END)::date AS d) x
  WHERE x.d >= since_day AND x.d <= (now() AT TIME ZONE 'America/Chicago')::date AND (ended IS NULL OR x.d < ended) $fn$;
-- Ease-in pricing: from each day on, the line costs this much instead of its full value. Cents.
CREATE TABLE IF NOT EXISTS comp_steps (
  comp_id int NOT NULL REFERENCES comps(id) ON DELETE CASCADE,
  from_day date NOT NULL,
  value int NOT NULL CHECK (value >= 0),
  PRIMARY KEY (comp_id, from_day)
);
CREATE OR REPLACE FUNCTION comp_value(line int, full_value int, day date) RETURNS int LANGUAGE sql STABLE AS $fn$
  SELECT coalesce((SELECT s.value FROM comp_steps s WHERE s.comp_id = line AND s.from_day <= day ORDER BY s.from_day DESC LIMIT 1), full_value) $fn$;
-- What we sell. Cents. qty is null for things that don't run out.
CREATE TABLE IF NOT EXISTS items (
  id serial PRIMARY KEY,
  name text NOT NULL,
  about text NOT NULL DEFAULT '',
  price int NOT NULL CHECK (price >= 0),
  every text NOT NULL DEFAULT 'once' CHECK (every IN ('once', 'month', 'year')),
  location_id text REFERENCES square_locations(id),
  qty int CHECK (qty >= 0),
  active boolean NOT NULL DEFAULT true,
  square_id text UNIQUE,
  says text NOT NULL DEFAULT '',
  -- Members see it under Services and can ask for it.
  offer boolean NOT NULL DEFAULT false,
  updated_by int REFERENCES staff(id),
  updated_at timestamptz NOT NULL DEFAULT now()
);
-- Bills we expect to be paid: everything except what's comped right now.
-- Made fresh each time, because a view keeps the columns it started with.
DROP VIEW IF EXISTS real_invoices;
CREATE VIEW real_invoices AS
  SELECT i.* FROM square_invoices i WHERE NOT EXISTS (SELECT 1 FROM comps c WHERE c.series = i.series AND c.ended IS NULL AND c.comped);
-- The Event Center, tours and onboarding meetings. Rooms, offices and day passes are in room_bookings.
CREATE TABLE IF NOT EXISTS appointments (
  id serial PRIMARY KEY,
  kind text NOT NULL CHECK (kind IN ('event-center', 'tour', 'onboarding')),
  name text NOT NULL,
  email text NOT NULL DEFAULT '',
  phone text NOT NULL DEFAULT '',
  note text NOT NULL DEFAULT '',
  member_id int REFERENCES member_accounts(id) ON DELETE SET NULL,
  submission_id int REFERENCES submissions(id) ON DELETE SET NULL,
  starts timestamptz NOT NULL,
  ends timestamptz NOT NULL,
  by_staff int REFERENCES staff(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  canceled_at timestamptz,
  canceled_by int REFERENCES staff(id),
  CHECK (ends > starts),
  -- The database itself refuses to book the Event Center twice at once.
  CONSTRAINT appointments_event_center EXCLUDE USING gist (tstzrange(starts, ends) WITH &&) WHERE (kind = 'event-center' AND canceled_at IS NULL)
);
CREATE INDEX IF NOT EXISTS appointments_starts ON appointments (starts);
-- Phones that said yes to reminders.
CREATE TABLE IF NOT EXISTS member_push (
  endpoint text PRIMARY KEY,
  member_id int NOT NULL REFERENCES member_accounts(id) ON DELETE CASCADE,
  p256dh text NOT NULL,
  auth text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
-- Wins and events members send in. Nothing shows until staff say so.
CREATE TABLE IF NOT EXISTS member_posts (
  id serial PRIMARY KEY,
  member_id int NOT NULL REFERENCES member_accounts(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('win','event')),
  title text NOT NULL,
  body text NOT NULL DEFAULT '',
  photo text,
  starts timestamptz,
  ends timestamptz,
  place text NOT NULL DEFAULT '',
  link text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'new' CHECK (status IN ('new','shown','no')),
  decided_by int REFERENCES staff(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (kind = 'win' OR starts IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS room_bookings_starts ON room_bookings (starts);
-- What staff changed about an office. Anything not here is as data/coworking.ts has it.
CREATE TABLE IF NOT EXISTS office_status (
  id text PRIMARY KEY,
  available boolean NOT NULL,
  price int NOT NULL,
  tenant text NOT NULL DEFAULT '',
  updated_by int REFERENCES staff(id),
  updated_at timestamptz NOT NULL DEFAULT now()
);
-- Why it isn't available: someone pays for it, we give it away, or it's in use and nobody pays.
ALTER TABLE office_status ADD COLUMN IF NOT EXISTS kind text NOT NULL DEFAULT 'occupied' CHECK (kind IN ('rented', 'comped', 'occupied'));
-- The member who has it, when staff gave it to one from their member page.
ALTER TABLE office_status ADD COLUMN IF NOT EXISTS member_id int REFERENCES member_accounts(id) ON DELETE SET NULL;
-- The invoice line for it, so letting it go ends that line.
ALTER TABLE office_status ADD COLUMN IF NOT EXISTS comp_id int REFERENCES comps(id) ON DELETE SET NULL;
-- What the office's Google Home answers to ("turn off the lights in Browning").
ALTER TABLE office_status ADD COLUMN IF NOT EXISTS room_name text NOT NULL DEFAULT '';
-- Lines from uploaded bank statements. Cents; money out is negative.
CREATE TABLE IF NOT EXISTS bank_lines (
  id serial PRIMARY KEY,
  account text NOT NULL,
  day date NOT NULL,
  what text NOT NULL,
  amount int NOT NULL,
  key text NOT NULL UNIQUE,
  added_by int REFERENCES staff(id),
  added_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS bank_lines_day ON bank_lines (day);
-- Expense tracking (Jim, December 23, 2026). A rule sorts everything from one store the same way, now and later.
ALTER TABLE bank_lines ADD COLUMN IF NOT EXISTS vendor text NOT NULL DEFAULT '';
ALTER TABLE bank_lines ADD COLUMN IF NOT EXISTS category text;
CREATE TABLE IF NOT EXISTS expense_rules (
  vendor text PRIMARY KEY,
  category text NOT NULL,
  by int REFERENCES staff(id),
  at timestamptz NOT NULL DEFAULT now()
);
-- Who a payment's commission goes to is fixed the first time any of it is paid out.
CREATE TABLE IF NOT EXISTS commission_splits (
  payment_id text NOT NULL REFERENCES square_payments(id),
  kind text NOT NULL CHECK (kind IN ('staff', 'partner')),
  name text NOT NULL,
  pct int NOT NULL,
  PRIMARY KEY (payment_id, kind)
);
CREATE TABLE IF NOT EXISTS commission_payouts (
  id serial PRIMARY KEY,
  kind text NOT NULL,
  name text NOT NULL,
  amount int NOT NULL,
  paid_on date NOT NULL,
  how text NOT NULL DEFAULT '',
  by int REFERENCES staff(id),
  at timestamptz NOT NULL DEFAULT now(),
  undone_at timestamptz
);
CREATE TABLE IF NOT EXISTS commission_payout_lines (
  payout_id int NOT NULL REFERENCES commission_payouts(id),
  payment_id text NOT NULL REFERENCES square_payments(id),
  amount int NOT NULL,
  PRIMARY KEY (payout_id, payment_id)
);
CREATE TABLE IF NOT EXISTS square_deposits (
  id text PRIMARY KEY,
  location_id text NOT NULL REFERENCES square_locations(id),
  amount int NOT NULL,
  status text NOT NULL,
  arrives date,
  at timestamptz NOT NULL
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

const ready = () =>
  (g.ncSchema ??= createTables().catch((e) => {
    g.ncSchema = undefined;
    throw e;
  }));

export type Sql = {
  <T = Record<string, unknown>>(strings: TemplateStringsArray, ...values: unknown[]): Promise<T[]>;
  /** Fixed text from our own code with $1, $2 values. Never put anything typed by a person in the text. */
  raw: <T = Record<string, unknown>>(text: string, values: unknown[]) => Promise<T[]>;
};

const tag = (run: (text: string, values: unknown[]) => Promise<{ rows: unknown[] }>): Sql =>
  Object.assign(
    async <T,>(strings: TemplateStringsArray, ...values: unknown[]) => (await run(strings.reduce((a, s, i) => a + s + (i < values.length ? `$${i + 1}` : ''), ''), values)).rows as T[],
    { raw: async <T,>(text: string, values: unknown[]) => (await run(text, values)).rows as T[] },
  );

/** Tagged-template SQL. Values are always bound as parameters. */
export const sql: Sql = tag(async (text, values) => {
  await ready();
  return pool().query(text, values);
});

/**
 * Runs several statements as one step, one caller at a time per `lock`.
 * The lock has to be its own statement: a statement that waits for a lock
 * still sees the table as it was before the wait.
 */
export async function withLock<T>(lock: string, run: (sql: Sql) => Promise<T>): Promise<T> {
  await ready();
  const c = await pool().connect();
  try {
    await c.query('BEGIN');
    await c.query('SELECT pg_advisory_xact_lock(hashtext($1))', [lock]);
    const out = await run(tag((t, v) => c.query(t, v)));
    await c.query('COMMIT');
    return out;
  } catch (e) {
    await c.query('ROLLBACK').catch(() => {});
    throw e;
  } finally {
    c.release();
  }
}
