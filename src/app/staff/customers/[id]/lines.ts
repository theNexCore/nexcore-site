'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { mail, sendEmail } from '@/lib/email';
import { getBill, goodMonth, invoicePath } from '@/lib/invoice';
import { monthName, usd } from '@/lib/money';
import { requireOwner } from '@/lib/staff/auth';
import { sql } from '@/lib/staff/db';
import { today } from '@/lib/ticker';

export type LineState = { error?: string; ok?: string; at?: number } | undefined;
const num = z.coerce.number().int().positive().max(2_000_000_000);
const schema = z.object({
  what: z.string().trim().min(2, 'Pick or type a service.').max(160),
  value: z.string().trim().transform((v) => (v === '' ? 0 : Number(v.replace(/[$,\s]/g, '') || NaN))).refine((n) => Number.isFinite(n) && n >= 0 && n <= 1_000_000, 'Put in a price, like 25.'),
  every: z.enum(['once', 'month', 'year']),
  since: z.string().refine((d) => /^\d{4}-\d\d-\d\d$/.test(d) && !Number.isNaN(Date.parse(d)) && new Date(d).toISOString().startsWith(d) && d >= '2000-01-01', 'Pick a start date.'),
  says: z.string().trim().max(160),
  location: z.string().max(60),
});

/** Someone on the staff list, or nobody. */
async function salesperson(v: FormDataEntryValue | null): Promise<number | null> {
  const id = Number(v);
  return Number.isInteger(id) && id > 0 && id < 2_000_000_000 ? ((await sql<{ id: number }>`SELECT id FROM staff WHERE id = ${id}`)[0]?.id ?? null) : null;
}

export async function setSeller(f: FormData) {
  await requireOwner();
  await sql`UPDATE customers SET sold_by = ${await salesperson(f.get('seller'))} WHERE id = ${num.parse(f.get('id'))}`;
  revalidatePath('/staff', 'layout');
}

export async function saveLine(_: LineState, f: FormData): Promise<LineState> {
  const me = await requireOwner();
  const client = num.parse(f.get('client'));
  const p = schema.safeParse(Object.fromEntries(['what', 'value', 'every', 'since', 'says', 'location'].map((k) => [k, String(f.get(k) ?? '')])));
  if (!p.success) return { error: p.error.issues[0]!.message };
  const d = p.data;
  const [l] = await sql<{ id: string }>`SELECT id FROM square_locations WHERE use AND id = ${d.location}`;
  if (!l) return { error: 'Pick which business it’s from.' };
  const cents = Math.round(d.value * 100);
  const comped = f.get('comped') === 'yes';
  const seller = await salesperson(f.get('seller'));
  if (f.get('id')) await sql`UPDATE comps SET what = ${d.what}, value = ${cents}, every = ${d.every}, since = ${d.since}, says = ${d.says}, location_id = ${l.id}, comped = ${comped}, sold_by = ${seller} WHERE id = ${num.parse(f.get('id'))} AND customer_id = ${client}`;
  else {
    const [c] = await sql<{ name: string }>`SELECT coalesce(nullif(company, ''), name) AS name FROM customers WHERE id = ${client}`;
    if (!c) return { error: 'That client is no longer here.' };
    await sql`INSERT INTO comps (name, what, value, every, since, says, location_id, comped, customer_id, sold_by, added_by) VALUES (${c.name}, ${d.what}, ${cents}, ${d.every}, ${d.since}, ${d.says}, ${l.id}, ${comped}, ${client}, ${seller}, ${me.id})`;
  }
  revalidatePath('/staff', 'layout');
  return { ok: 'Saved.', at: Date.now() };
}

/** Only when an owner presses the button. */
export async function emailInvoice(_: LineState, f: FormData): Promise<LineState> {
  await requireOwner();
  const month = String(f.get('month') ?? '');
  const bill = goodMonth(month) ? await getBill(num.parse(f.get('client')), month) : null;
  if (!bill?.email || !bill.lines.length) return { error: 'There’s nothing to send.' };
  const due = bill.lines.filter((l) => !l.comped).reduce((t, l) => t + l.value, 0);
  const ok = await sendEmail(mail.invoice(bill.id, month, bill.email, bill.name, monthName(month), usd(due), await invoicePath(bill.id, month)));
  return ok ? { ok: `Sent to ${bill.email}.` } : { error: 'It didn’t send. Try again in a minute.' };
}

export async function endLine(f: FormData) {
  await requireOwner();
  await sql`UPDATE comps SET ended = ${f.get('end') === 'true' ? today() : null} WHERE id = ${num.parse(f.get('id'))}`;
  revalidatePath('/staff', 'layout');
}
