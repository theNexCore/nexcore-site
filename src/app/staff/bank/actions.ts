'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { emailLater, emailReady, mail } from '@/lib/email';
import { partnerLink } from '@/lib/partner';
import { requireOwner } from '@/lib/staff/auth';
import { sql } from '@/lib/staff/db';
import { today } from '@/lib/ticker';

export async function saveBalance(_: { error?: string; ok?: string } | undefined, f: FormData): Promise<{ error?: string; ok?: string }> {
  const me = await requireOwner();
  const raw = String(f.get('amount') ?? '').replace(/[$,\s]/g, '');
  const day = String(f.get('day') ?? '');
  if (!/^-?\d{1,9}(\.\d{1,2})?$/.test(raw)) return { error: 'Put in the amount, like 12,500.00.' };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || Number.isNaN(Date.parse(day)) || day > today()) return { error: 'Pick the date it was true. It can’t be in the future.' };
  await sql`INSERT INTO bank_balances (amount, as_of, added_by) VALUES (${Math.round(Number(raw) * 100)}, ${day}, ${me.id})`;
  revalidatePath('/staff/bank');
  return { ok: 'Saved.' };
}

export async function removeBalance(f: FormData) {
  await requireOwner();
  const id = Number(f.get('id'));
  if (Number.isInteger(id)) await sql`DELETE FROM bank_balances WHERE id = ${id}`;
  revalidatePath('/staff/bank');
}

export type InviteState = { error?: string; ok?: string; link?: string } | undefined;

/** Invites a business partner, or sends a new password link. */
export async function invitePartner(_: InviteState, f: FormData): Promise<InviteState> {
  await requireOwner();
  const p = z.object({ name: z.string().trim().min(2, 'Add their name.').max(120), email: z.string().trim().toLowerCase().max(200).email('That email doesn’t look right.') }).safeParse({ name: f.get('name'), email: f.get('email') });
  if (!p.success) return { error: p.error.issues[0]!.message };
  const [who] = await sql<{ id: number }>`INSERT INTO partners (name, email) VALUES (${p.data.name}, ${p.data.email}) ON CONFLICT ((lower(email))) DO UPDATE SET name = excluded.name RETURNING id`;
  const link = await partnerLink(who!.id);
  emailLater(mail.partnerIn(who!.id, p.data.email, p.data.name, link));
  revalidatePath('/staff/bank');
  return { ok: emailReady() ? `We’re emailing ${p.data.name} this link now. It works once, for 7 days.` : `Send this link to ${p.data.name}. It works once, for 7 days.`, link };
}

/** Takes away a login. They're signed out right away. */
export async function removePartner(f: FormData) {
  await requireOwner();
  await sql`DELETE FROM partners WHERE id = ${z.coerce.number().int().positive().parse(f.get('id'))}`;
  revalidatePath('/staff/bank');
}
