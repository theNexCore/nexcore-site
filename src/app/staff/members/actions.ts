'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { PLANS, type PlanId } from '@/lib/rooms';
import { hashToken, newToken, requireStaff } from '@/lib/staff/auth';
import { sql } from '@/lib/staff/db';

export type MState = { error?: string; ok?: string; link?: string } | undefined;
const idOf = (f: FormData) => z.coerce.number().int().positive().max(2_000_000_000).parse(f.get('id'));
const plan = z.enum(Object.keys(PLANS) as [PlanId, ...PlanId[]]);

async function makeLink(id: number) {
  const token = newToken();
  await sql`DELETE FROM member_invites WHERE member_id = ${id}`;
  await sql`INSERT INTO member_invites (token_hash, member_id, expires_at) VALUES (${hashToken(token)}, ${id}, now() + interval '7 days')`;
  return `/member/join#${token}`;
}

export async function addMember(_: MState, f: FormData): Promise<MState> {
  await requireStaff();
  const t = (k: string) => String(f.get(k) ?? '').trim();
  const p = z.object({ name: z.string().min(2, 'Add their name.').max(120), company: z.string().max(120), email: z.string().email('That email doesn’t look right.').max(200), plan })
    .safeParse({ name: t('name'), company: t('company'), email: t('email').toLowerCase(), plan: t('plan') });
  if (!p.success) return { error: p.error.issues[0]!.message };
  const [m] = await sql<{ id: number }>`INSERT INTO member_accounts (name, company, email, plan) VALUES (${p.data.name}, ${p.data.company}, ${p.data.email}, ${p.data.plan}) ON CONFLICT DO NOTHING RETURNING id`;
  if (!m) return { error: 'Someone with that email already has a login.' };
  const link = await makeLink(m.id);
  revalidatePath('/staff', 'layout');
  return { ok: `Send this link to ${p.data.name}. It works once, for 7 days.`, link };
}

export async function memberLink(_: MState, f: FormData): Promise<MState> {
  await requireStaff();
  const [m] = await sql<{ id: number; name: string }>`SELECT id, name FROM member_accounts WHERE id = ${idOf(f)} AND active`;
  return m ? { ok: `Send this link to ${m.name}. It works once, for 7 days.`, link: await makeLink(m.id) } : { error: 'That login is turned off.' };
}

export async function setPlan(f: FormData) {
  await requireStaff();
  await sql`UPDATE member_accounts SET plan = ${plan.parse(f.get('plan'))} WHERE id = ${idOf(f)}`;
  revalidatePath('/staff', 'layout');
}

export async function setMemberActive(f: FormData) {
  await requireStaff();
  const id = idOf(f);
  const on = f.get('active') === 'true';
  await sql`UPDATE member_accounts SET active = ${on} WHERE id = ${id}`;
  if (!on) {
    await sql`DELETE FROM member_sessions WHERE member_id = ${id}`;
    await sql`DELETE FROM member_invites WHERE member_id = ${id}`;
  }
  revalidatePath('/staff', 'layout');
}
