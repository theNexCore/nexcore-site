'use server';

import { headers } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { dbReady, sql } from '@/lib/staff/db';
import {
  endSession, hashPassword, hashToken, newToken, requireOwner, requireStaff, startSession, verifyPassword,
} from '@/lib/staff/auth';
import { googleReady } from '@/lib/staff/google';
import { clientIp } from '@/lib/rate-limit';
import { KINDS, today } from '@/lib/ticker';

export type State = { error?: string; ok?: string; link?: string; at?: number } | undefined;

const text = (f: FormData, k: string) => String(f.get(k) ?? '').trim();
const idOf = (f: FormData) => z.coerce.number().int().positive().max(2_000_000_000).parse(f.get('id'));

/** The public pages that show the count. */
function refreshSite() {
  for (const p of ['/', '/impact', '/impact/bragging-rights']) revalidatePath(p);
  revalidatePath('/staff', 'layout');
}

/* ---------- Signing in ---------- */

export async function login(_: State, f: FormData): Promise<State> {
  if (googleReady()) return { error: 'Sign in with Google.' };
  if (!dbReady()) return { error: 'The staff login isn’t connected yet.' };
  const email = text(f, 'email').toLowerCase().slice(0, 200);
  const password = String(f.get('password') ?? '').slice(0, 200);
  if (!email || !password) return { error: 'Enter your email and password.' };

  const byEmail = `email:${email}`;
  const byIp = `ip:${clientIp(await headers())}`;
  await sql`DELETE FROM staff_login_failures WHERE at < now() - interval '1 day'`;
  const [n] = await sql<{ e: number; i: number }>`
    SELECT (count(*) FILTER (WHERE key = ${byEmail}))::int AS e, (count(*) FILTER (WHERE key = ${byIp}))::int AS i
    FROM staff_login_failures WHERE at > now() - interval '15 minutes' AND key IN (${byEmail}, ${byIp})`;
  if (n!.e >= 8 || n!.i >= 30) return { error: 'Too many tries. Wait 15 minutes, then try again.' };

  const [s] = await sql<{ id: number; password_hash: string | null; active: boolean }>`
    SELECT id, password_hash, active FROM staff WHERE lower(email) = ${email}`;
  const good = await verifyPassword(password, s?.password_hash);
  if (!s || !good || !s.active) {
    await sql`INSERT INTO staff_login_failures (key) VALUES (${byEmail}), (${byIp})`;
    return { error: 'That email and password don’t match.' };
  }
  await sql`DELETE FROM staff_login_failures WHERE key = ${byEmail}`;
  await startSession(s.id);
  redirect('/staff');
}

export async function logout() {
  await endSession();
  redirect('/staff/login');
}

/** Opens from a one-time link: the person picks their own password. */
export async function join(_: State, f: FormData): Promise<State> {
  if (googleReady()) return { error: 'You don’t need a password now. Go to staff sign in and use Google.' };
  if (!dbReady()) return { error: 'The staff login isn’t connected yet.' };
  const password = String(f.get('password') ?? '');
  if (password.length < 10) return { error: 'Use at least 10 characters.' };
  if (password.length > 200) return { error: 'That password is too long.' };
  if (password !== String(f.get('confirm') ?? '')) return { error: 'The two passwords don’t match.' };
  const hash = await hashPassword(password);
  // Deleting the invite and reading it are one step, so a link works once.
  const [inv] = await sql<{ staff_id: number }>`
    DELETE FROM staff_invites i USING staff s
    WHERE i.token_hash = ${hashToken(text(f, 'token'))} AND i.expires_at > now() AND s.id = i.staff_id AND s.active
    RETURNING i.staff_id`;
  if (!inv) return { error: 'This link has expired or was already used. Ask for a new one.' };
  await sql`UPDATE staff SET password_hash = ${hash} WHERE id = ${inv.staff_id}`;
  await sql`DELETE FROM staff_sessions WHERE staff_id = ${inv.staff_id}`;
  await startSession(inv.staff_id);
  redirect('/staff');
}

/* ---------- The ticker ---------- */

const entry = z.object({
  name: z.string().min(1, 'Add a name.').max(160, 'That name is too long.'),
  kind: z.enum(Object.keys(KINDS) as [keyof typeof KINDS, ...(keyof typeof KINDS)[]]),
  started_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Pick a date.').refine((d) => {
    const t = new Date(`${d}T00:00:00Z`);
    return !Number.isNaN(t.getTime()) && t.toISOString().startsWith(d) && d >= '2000-01-01' && d <= today();
  }, 'Pick a date that isn’t in the future.'),
  notes: z.string().max(1000, 'Keep the note under 1,000 characters.'),
  counts: z.boolean(),
});
const readEntry = (f: FormData) =>
  entry.safeParse({
    name: text(f, 'name').replace(/\s+/g, ' '),
    kind: f.get('kind'),
    started_on: text(f, 'started_on'),
    notes: text(f, 'notes'),
    counts: f.get('counts') === 'on',
  });

export async function addEntry(_: State, f: FormData): Promise<State> {
  const me = await requireStaff();
  const p = readEntry(f);
  if (!p.success) return { error: p.error.issues[0]!.message };
  const e = p.data;
  const [dupe] = await sql`
    SELECT 1 FROM ticker_entries WHERE lower(name) = lower(${e.name}) AND kind = ${e.kind} AND removed_at IS NULL`;
  if (dupe) return { error: `${e.name} is already on the list.` };
  await sql`INSERT INTO ticker_entries (name, kind, started_on, notes, counts, created_by, updated_by)
            VALUES (${e.name}, ${e.kind}, ${e.started_on}, ${e.notes}, ${e.counts}, ${me.id}, ${me.id})`;
  refreshSite();
  return { ok: e.counts ? `${e.name} is added, and the count went up by one.` : `${e.name} is added. The count didn’t change.`, at: Date.now() };
}

export async function updateEntry(_: State, f: FormData): Promise<State> {
  const me = await requireStaff();
  const p = readEntry(f);
  if (!p.success) return { error: p.error.issues[0]!.message };
  const e = p.data;
  const [row] = await sql`
    UPDATE ticker_entries SET name = ${e.name}, kind = ${e.kind}, started_on = ${e.started_on}, notes = ${e.notes},
      counts = ${e.counts}, updated_by = ${me.id}, updated_at = now()
    WHERE id = ${idOf(f)} AND removed_at IS NULL RETURNING id`;
  if (!row) return { error: 'That entry is no longer on the list.' };
  refreshSite();
  redirect('/staff');
}

/** Kept in the database, just taken off the list, so a mistake can be undone. */
export async function removeEntry(f: FormData) {
  const me = await requireStaff();
  await sql`UPDATE ticker_entries SET removed_at = now(), updated_by = ${me.id}, updated_at = now()
            WHERE id = ${idOf(f)} AND removed_at IS NULL`;
  refreshSite();
  redirect('/staff');
}

/* ---------- Staff accounts (owners only) ---------- */

async function makeLink(staffId: number) {
  const token = newToken();
  await sql`DELETE FROM staff_invites WHERE staff_id = ${staffId}`;
  await sql`INSERT INTO staff_invites (token_hash, staff_id, expires_at)
            VALUES (${hashToken(token)}, ${staffId}, now() + interval '7 days')`;
  // After the #, so the token never reaches a server log or analytics.
  return `/staff/join#${token}`;
}

export async function addStaff(_: State, f: FormData): Promise<State> {
  await requireOwner();
  const p = z
    .object({ name: z.string().min(1, 'Add a name.').max(120), email: z.string().max(200).email('That email doesn’t look right.').refine((e) => e.toLowerCase().endsWith('@thenexcore.com'), 'Staff logins are for thenexcore.com email addresses only.'), role: z.enum(['owner', 'staff']) })
    .safeParse({ name: text(f, 'name'), email: text(f, 'email').toLowerCase(), role: f.get('role') });
  if (!p.success) return { error: p.error.issues[0]!.message };
  const [row] = await sql<{ id: number }>`
    INSERT INTO staff (name, email, role) VALUES (${p.data.name}, ${p.data.email}, ${p.data.role})
    ON CONFLICT DO NOTHING RETURNING id`;
  if (!row) return { error: 'Someone with that email is already on the list.' };
  const link = await makeLink(row.id);
  revalidatePath('/staff/people');
  return { ok: `Send this link to ${p.data.name}. It works once, for 7 days.`, link, at: Date.now() };
}

export async function newLink(_: State, f: FormData): Promise<State> {
  await requireOwner();
  const [s] = await sql<{ id: number; name: string }>`SELECT id, name FROM staff WHERE id = ${idOf(f)} AND active`;
  if (!s) return { error: 'That person isn’t active.' };
  return { ok: `Send this link to ${s.name}. It works once, for 7 days.`, link: await makeLink(s.id) };
}

export async function setActive(f: FormData) {
  const me = await requireOwner();
  const id = idOf(f);
  // You can't lock yourself out, so there is always an owner.
  if (id === me.id) return;
  const on = f.get('active') === 'true';
  await sql`UPDATE staff SET active = ${on} WHERE id = ${id}`;
  if (!on) {
    await sql`DELETE FROM staff_sessions WHERE staff_id = ${id}`;
    await sql`DELETE FROM staff_invites WHERE staff_id = ${id}`;
  }
  revalidatePath('/staff/people');
}
