'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { STEPS } from '@/data/onboarding';
import { setUpDoors } from '@/lib/door-access';
import { saveProfile } from '@/lib/profiles';
import { clientOf, MAIN_PLANS } from '@/lib/memberships';
import { PLANS, type PlanId } from '@/lib/rooms';
import { hashToken, newToken, requireOwner, requireStaff } from '@/lib/staff/auth';
import { sql } from '@/lib/staff/db';

export type MState = { error?: string; ok?: string; link?: string } | undefined;
const idOf = (f: FormData) => z.coerce.number().int().positive().max(2_000_000_000).parse(f.get('id'));
/** An add-on has to be under a main member; nobody else is. */
async function mainMember(planId: PlanId, v: FormDataEntryValue | null, self?: number): Promise<number | null | 'missing'> {
  if (planId !== 'addon') return null;
  const id = Number(v);
  if (!Number.isInteger(id) || id < 1 || id > 2_000_000_000 || id === self) return 'missing';
  const [m] = await sql`SELECT 1 FROM member_accounts WHERE id = ${id} AND plan = ANY(${MAIN_PLANS}) AND active`;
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
  if (!MAIN_PLANS.includes(to) && (await sql`SELECT 1 FROM member_accounts WHERE under = ${id} AND plan = 'addon'`)[0]) return { error: 'Add-ons are under this member. They need a NexCore, Founding, Office, Elevate or Ignite membership.' };
  await sql`UPDATE member_accounts SET plan = ${to}, under = ${under} WHERE id = ${id}`;
  revalidatePath('/staff', 'layout');
  return { ok: 'Saved.' };
}

/** Puts their membership on their invoice, billed or comped. Nothing is charged by this. */
export async function putOnInvoice(_: MState, f: FormData): Promise<MState> {
  const me = await requireOwner();
  const id = idOf(f);
  const price = Number(String(f.get('price') ?? '').replace(/[$,\s]/g, '') || NaN);
  const since = String(f.get('since') ?? '');
  if (!(price >= 0 && price <= 100_000)) return { error: 'Put in what it costs a month, like 199.' };
  if (!/^20\d\d-\d\d-\d\d$/.test(since) || Number.isNaN(Date.parse(since)) || !new Date(since).toISOString().startsWith(since)) return { error: 'Pick a start date.' };
  const [m] = await sql<{ name: string; company: string; email: string; plan: PlanId; sold_by: number | null; partner: string }>`SELECT name, company, email, plan, sold_by, CASE WHEN partner THEN referred_by ELSE '' END AS partner FROM member_accounts WHERE id = ${id}`;
  if (!m) return { error: 'That member is no longer here.' };
  if ((await sql`SELECT 1 FROM comps WHERE member_id = ${id} AND ended IS NULL`)[0]) return { error: 'It’s already on their invoice.' };
  const [place] = await sql<{ id: string }>`SELECT id FROM square_locations WHERE lower(name) = 'nexcore coworking' LIMIT 1`;
  const client = (await clientOf(m.email)) ?? (await sql<{ id: number }>`INSERT INTO customers (name, company, email, sold_by, partner) VALUES (${m.name}, ${m.company}, ${m.email}, ${m.sold_by}, ${m.partner}) RETURNING id`)[0]!.id;
  await sql`INSERT INTO comps (name, what, value, every, since, location_id, comped, customer_id, member_id, added_by) VALUES (${m.company || m.name}, ${PLANS[m.plan]}, ${Math.round(price * 100)}, 'month', ${since}, ${place?.id ?? null}, ${f.get('comped') === 'yes'}, ${client}, ${id}, ${me.id})`;
  revalidatePath('/staff', 'layout');
  revalidatePath('/member', 'layout');
  return { ok: 'On their invoice.' };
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

export async function sendDoorPass(_: MState, f: FormData): Promise<MState> {
  await requireOwner();
  const error = await setUpDoors(idOf(f), f.getAll('group').map(String).slice(0, 50));
  revalidatePath('/staff', 'layout');
  return error ? { error } : { ok: 'Done. Verkada is emailing them the pass now.' };
}

/** Who sent them, and who gets credit for the sale. The credit goes on their client record too. */
export async function saveCredit(_: MState, f: FormData): Promise<MState> {
  await requireStaff();
  const id = idOf(f);
  const by = String(f.get('referred') ?? '').replace(/\s+/g, ' ').trim().slice(0, 160);
  const n = Number(f.get('seller'));
  const seller = Number.isInteger(n) && n > 0 && n < 2_000_000_000 ? ((await sql<{ id: number }>`SELECT id FROM staff WHERE id = ${n}`)[0]?.id ?? null) : null;
  const partner = f.get('partner') === 'on' && by !== '';
  const [m] = await sql<{ email: string }>`UPDATE member_accounts SET referred_by = ${by}, partner = ${partner}, sold_by = ${seller} WHERE id = ${id} RETURNING email`;
  const client = m && (await clientOf(m.email));
  if (client) await sql`UPDATE customers SET sold_by = ${seller}, partner = ${partner ? by : ''} WHERE id = ${client}`;
  revalidatePath('/staff', 'layout');
  return { ok: 'Saved.' };
}
