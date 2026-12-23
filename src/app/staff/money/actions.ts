'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { readStatement, saveStatement } from '@/lib/money';
import { squareAccounts, syncSquare } from '@/lib/square';
import { requireOwner } from '@/lib/staff/auth';
import { sql } from '@/lib/staff/db';

export type MoneyState = { error?: string; ok?: string } | undefined;

export async function getLatest(_: MoneyState, _f: FormData): Promise<MoneyState> {
  await requireOwner();
  if (!squareAccounts().length) return { error: 'Square isn’t connected yet.' };
  try {
    const n = await syncSquare();
    revalidatePath('/staff', 'layout');
    return { ok: `Up to date. Checked ${n} payments.` };
  } catch (e) {
    console.error('[square]', e instanceof Error ? e.message : e);
    return { error: 'Square didn’t answer properly. Try again in a minute.' };
  }
}

export async function useLocation(f: FormData) {
  await requireOwner();
  await sql`UPDATE square_locations SET use = ${f.get('use') === 'true'} WHERE id = ${String(f.get('id'))}`;
  revalidatePath('/staff', 'layout');
}

export async function uploadStatement(_: MoneyState, f: FormData): Promise<MoneyState> {
  const me = await requireOwner();
  const account = z.string().trim().min(2).max(60).safeParse(f.get('account'));
  if (!account.success) return { error: 'Say which account this is.' };
  const file = f.get('file');
  if (!(file instanceof File) || !file.size) return { error: 'Choose a file.' };
  if (file.size > 3_000_000) return { error: 'That file is too big. Download a shorter date range.' };
  const r = readStatement(await file.text());
  if ('error' in r) return r;
  const added = await saveStatement(account.data, r.rows, me.id);
  revalidatePath('/staff', 'layout');
  const already = r.rows.length - added;
  return { ok: `Added ${added} transactions.${already ? ` ${already} were already here.` : ''}${r.skipped ? ` ${r.skipped} lines had no date or amount and were left out.` : ''}` };
}

/** Sets a customer's CRM number. If another customer already has it, they're the same person, so the two are joined. */
export async function setNumber(_: MoneyState, f: FormData): Promise<MoneyState> {
  await requireOwner();
  const p = z.object({ id: z.coerce.number().int().positive(), number: z.string().trim().regex(/^(c-?)?\d{4,7}$/i, 'It looks like C-1709.') }).safeParse({ id: f.get('id'), number: f.get('number') });
  if (!p.success) return { error: p.error.issues[0]!.message };
  const number = Number(p.data.number.replace(/\D/g, ''));
  const [same] = await sql<{ id: number }>`SELECT id FROM customers WHERE number = ${number} AND id <> ${p.data.id}`;
  if (same) {
    // One statement, so a failure can't leave payments with no customer.
    await sql`WITH moved AS (UPDATE square_customers SET customer_id = ${p.data.id} WHERE customer_id = ${same.id}) UPDATE customers SET number = NULL WHERE id = ${same.id}`;
    await sql`DELETE FROM customers WHERE id = ${same.id} AND NOT EXISTS (SELECT 1 FROM square_customers WHERE customer_id = ${same.id})`;
  }
  await sql`UPDATE customers SET number = ${number} WHERE id = ${p.data.id}`;
  revalidatePath('/staff', 'layout');
  return { ok: same ? `Saved. The two records for C-${number} are now one.` : 'Saved.' };
}

/** Marks a repeating bill as auto bill, so it counts as recurring revenue, or not. Nothing changes in Square. */
export async function countBill(f: FormData) {
  const me = await requireOwner();
  const series = z.string().min(1).max(200).parse(f.get('series'));
  await sql`INSERT INTO auto_bills (series, auto, by) VALUES (${series}, ${f.get('auto') === 'yes'}, ${me.id}) ON CONFLICT (series) DO UPDATE SET auto = excluded.auto, by = excluded.by, at = now()`;
  revalidatePath('/staff', 'layout');
}
