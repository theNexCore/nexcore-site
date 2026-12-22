'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requireOwner } from '@/lib/staff/auth';
import { sql } from '@/lib/staff/db';
import { today } from '@/lib/ticker';

export type CompState = { error?: string; ok?: string; at?: number } | undefined;

const day = z.string().refine((d) => /^\d{4}-\d\d-\d\d$/.test(d) && !Number.isNaN(Date.parse(d)) && new Date(d).toISOString().startsWith(d) && d >= '2000-01-01', 'Pick a date.');
const schema = z.object({
  name: z.string().trim().min(2, 'Say who it’s for.').max(120),
  what: z.string().trim().min(2, 'Say what’s comped.').max(120),
  value: z.string().trim().transform((v) => Number(v.replace(/[$,\s]/g, '') || NaN)).refine((n) => Number.isFinite(n) && n >= 0 && n <= 100_000, 'Put in what it’s worth a month, like 199.'),
  since: day,
  note: z.string().trim().max(500),
  series: z.string().max(200),
});

export async function saveComp(_: CompState, f: FormData): Promise<CompState> {
  const me = await requireOwner();
  const p = schema.safeParse(Object.fromEntries(['name', 'what', 'value', 'since', 'note', 'series'].map((k) => [k, String(f.get(k) ?? '')])));
  if (!p.success) return { error: p.error.issues[0]!.message };
  const { name, what, since, note } = p.data;
  const series = p.data.series || null;
  const cents = Math.round(p.data.value * 100);
  const id = Number(f.get('id'));
  if (Number.isInteger(id) && id > 0 && id < 2_000_000_000) await sql`UPDATE comps SET name = ${name}, what = ${what}, value = ${cents}, since = ${since}, note = ${note}, series = ${series} WHERE id = ${id}`;
  else await sql`INSERT INTO comps (name, what, value, since, note, series, added_by) VALUES (${name}, ${what}, ${cents}, ${since}, ${note}, ${series}, ${me.id})`;
  revalidatePath('/staff', 'layout');
  return { ok: 'Saved.', at: Date.now() };
}

/** Ended, not deleted, so the record stays. */
export async function endComp(f: FormData) {
  await requireOwner();
  const id = z.coerce.number().int().positive().max(2_000_000_000).parse(f.get('id'));
  await sql`UPDATE comps SET ended = ${f.get('end') === 'true' ? today() : null} WHERE id = ${id}`;
  revalidatePath('/staff', 'layout');
}
