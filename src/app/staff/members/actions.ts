'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { STEPS } from '@/data/onboarding';
import { saveProfile } from '@/lib/profiles';
import { PLANS, type PlanId } from '@/lib/rooms';
import { hashToken, newToken, requireStaff } from '@/lib/staff/auth';
import { sql } from '@/lib/staff/db';

export type MState = { error?: string; ok?: string; link?: string } | undefined;
const idOf = (f: FormData) => z.coerce.number().int().positive().max(2_000_000_000).parse(f.get('id'));
/** An add-on has to be under a main member; nobody else is. */
async function mainMember(planId: PlanId, v: FormDataEntryValue | null, self?: number): Promise<number | null | 'missing'> {
  if (planId !== 'addon') return null;
  const id = Number(v);
  if (!Number.isInteger(id) || id < 1 || id > 2_000_000_000 || id === self) return 'missing';
  const [m] = await sql`SELECT 1 FROM member_accounts WHERE id = ${id} AND plan <> 'addon' AND active`;
  return m ? id : 'missing';
}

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
  const under = await mainMember(p.data.plan, f.get('under'));
  if (under === 'missing') return { error: 'Pick the main member this add-on is under.' };
  const [m] = await sql<{ id: number }>`INSERT INTO member_accounts (name, company, email, plan, under) VALUES (${p.data.name}, ${p.data.company}, ${p.data.email}, ${p.data.plan}, ${under}) ON CONFLICT DO NOTHING RETURNING id`;
  if (!m) return { error: 'Someone with that email already has a login.' };
  const link = await makeLink(m.id);
  revalidatePath('/staff', 'layout');
  return { ok: `Send this link to ${p.data.name}. It works once, for 7 days.`, link };
}

export async function saveMember(_: MState, f: FormData): Promise<MState> {
  await requireStaff();
  const id = z.coerce.number().int().positive().max(2_000_000_000).parse(f.get('member'));
  if (!(await sql`SELECT 1 FROM member_accounts WHERE id = ${id}`)[0]) return { error: 'That member is no longer here.' };
  const r = await saveProfile(id, f);
  revalidatePath('/staff', 'layout');
  return r;
}

/** Who checked it off and when, so the next person can see. */
export async function setStep(f: FormData) {
  const me = await requireStaff();
  const id = idOf(f);
  const step = String(f.get('step'));
  if (!STEPS.some((s) => s.steps.some((x) => x.id === step))) return;
  const by = `${me.name.split(' ')[0]}, ${new Date().toLocaleDateString('en-US', { timeZone: 'America/Chicago', month: 'short', day: 'numeric' })}`;
  const change = f.get('on') === 'true' ? { [step]: by } : {};
  await sql`INSERT INTO member_profiles (member_id, steps) VALUES (${id}, ${JSON.stringify(change)}::jsonb)
            ON CONFLICT (member_id) DO UPDATE SET steps = (member_profiles.steps - ${step}::text) || excluded.steps`;
  revalidatePath('/staff', 'layout');
}

export async function memberLink(_: MState, f: FormData): Promise<MState> {
  await requireStaff();
  const [m] = await sql<{ id: number; name: string }>`SELECT id, name FROM member_accounts WHERE id = ${idOf(f)} AND active`;
  return m ? { ok: `Send this link to ${m.name}. It works once, for 7 days.`, link: await makeLink(m.id) } : { error: 'That login is turned off.' };
}

export async function setPlan(_: MState, f: FormData): Promise<MState> {
  await requireStaff();
  const id = idOf(f);
  const to = plan.parse(f.get('plan'));
  const under = await mainMember(to, f.get('under'), id);
  if (under === 'missing') return { error: 'Pick the main member this add-on is under.' };
  if (to === 'addon' && (await sql`SELECT 1 FROM member_accounts WHERE under = ${id} AND plan = 'addon'`)[0]) return { error: 'Other add-ons are under this member, so they can’t be one.' };
  await sql`UPDATE member_accounts SET plan = ${to}, under = ${under} WHERE id = ${id}`;
  revalidatePath('/staff', 'layout');
  return { ok: 'Saved.' };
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
