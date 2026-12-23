'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { sql } from '@/lib/staff/db';
import { endSession, requireOwner, requireStaff } from '@/lib/staff/auth';
import { KINDS, today } from '@/lib/ticker';

export type State = { error?: string; ok?: string; at?: number } | undefined;

const text = (f: FormData, k: string) => String(f.get(k) ?? '').trim();
const idOf = (f: FormData) => z.coerce.number().int().positive().max(2_000_000_000).parse(f.get('id'));

/** The public pages that show the count. */
function refreshSite() {
  for (const p of ['/', '/impact', '/impact/bragging-rights']) revalidatePath(p);
  revalidatePath('/staff', 'layout');
}

/* ---------- Signing in ---------- */

export async function logout() {
  await endSession();
  redirect('/staff/login');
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

export async function addStaff(_: State, f: FormData): Promise<State> {
  await requireOwner();
  const p = z
    .object({ name: z.string().min(1, 'Add a name.').max(120), email: z.string().max(200).email('That email doesn’t look right.').refine((e) => e.toLowerCase().endsWith('@thenexcore.com'), 'Staff logins are for thenexcore.com email addresses only.'), role: z.enum(['owner', 'staff', 'viewer']) })
    .safeParse({ name: text(f, 'name'), email: text(f, 'email').toLowerCase(), role: f.get('role') });
  if (!p.success) return { error: p.error.issues[0]!.message };
  const [row] = await sql<{ id: number }>`
    INSERT INTO staff (name, email, role) VALUES (${p.data.name}, ${p.data.email}, ${p.data.role})
    ON CONFLICT DO NOTHING RETURNING id`;
  if (!row) return { error: 'Someone with that email is already on the list.' };
  revalidatePath('/staff/people');
  return { ok: `${p.data.name} can sign in with Google now.`, at: Date.now() };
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
  }
  revalidatePath('/staff/people');
}
