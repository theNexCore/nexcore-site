'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { payerLink } from '@/lib/payer';
import { requireOwner } from '@/lib/staff/auth';
import { sql } from '@/lib/staff/db';

export type PayerState = { error?: string; ok?: string; link?: string } | undefined;
const num = z.coerce.number().int().positive().max(2_000_000_000);

/** Sets who pays this client's bills, or makes them a new link. */
export async function setPayer(_: PayerState, f: FormData): Promise<PayerState> {
  await requireOwner();
  const id = num.parse(f.get('id'));
  const p = z.object({ name: z.string().min(2, 'Add their name.').max(120), email: z.string().email('That email doesn’t look right.').max(200) }).safeParse({ name: String(f.get('name') ?? '').trim(), email: String(f.get('email') ?? '').trim().toLowerCase() });
  if (!p.success) return { error: p.error.issues[0]!.message };
  const [who] = await sql<{ id: number }>`INSERT INTO payers (name, email) VALUES (${p.data.name}, ${p.data.email}) ON CONFLICT ((lower(email))) DO UPDATE SET name = excluded.name RETURNING id`;
  await sql`UPDATE customers SET payer_id = ${who!.id} WHERE id = ${id}`;
  revalidatePath('/staff', 'layout');
  return { ok: `Send this link to ${p.data.name}. It works once, for 7 days.`, link: await payerLink(who!.id) };
}

export async function dropPayer(f: FormData) {
  await requireOwner();
  await sql`UPDATE customers SET payer_id = NULL WHERE id = ${num.parse(f.get('id'))}`;
  revalidatePath('/staff', 'layout');
}
