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
  value: z.string().trim().transform((v) => Number(v.replace(/[$,\s]/g, '') || NaN)).refine((n) => Number.isFinite(n) && n >= 0 && n <= 100_000, 'Put in what it’s worth, like 199.'),
  since: day,
  note: z.string().trim().max(500),
  series: z.string().max(200),
  every: z.enum(['once', 'month', 'year']),
  says: z.string().trim().max(160),
});

export async function saveComp(_: CompState, f: FormData): Promise<CompState> {
  const me = await requireOwner();
  const p = schema.safeParse(Object.fromEntries(['name', 'what', 'value', 'since', 'note', 'series', 'every', 'says'].map((k) => [k, String(f.get(k) ?? '')])));
  if (!p.success) return { error: p.error.issues[0]!.message };
  const { name, what, since, note } = p.data;
  const series = p.data.series || null;
  // The client comes from the bill, or from a company or person with the same name.
  const [c] = await sql<{ id: number }>`
    SELECT c.id FROM customers c LEFT JOIN square_customers s ON s.customer_id = c.id LEFT JOIN square_invoices i ON i.square_customer = s.id AND i.series = ${series}
    WHERE i.id IS NOT NULL OR lower(c.company) = lower(${name}) OR lower(c.name) = lower(${name}) ORDER BY (i.id IS NOT NULL) DESC, c.id LIMIT 1`;
  const client = c?.id ?? null;
  const cents = Math.round(p.data.value * 100);
  const id = Number(f.get('id'));
  if (Number.isInteger(id) && id > 0 && id < 2_000_000_000) await sql`UPDATE comps SET name = ${name}, what = ${what}, value = ${cents}, since = ${since}, note = ${note}, series = ${series}, customer_id = ${client}, every = ${p.data.every}, says = ${p.data.says} WHERE id = ${id}`;
  else await sql`INSERT INTO comps (name, what, value, since, note, series, customer_id, every, says, added_by) VALUES (${name}, ${what}, ${cents}, ${since}, ${note}, ${series}, ${client}, ${p.data.every}, ${p.data.says}, ${me.id})`;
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
