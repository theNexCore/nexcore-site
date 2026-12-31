'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { PLANS, type PlanId } from '@/lib/rooms';
import { emailLink, makeLink } from '@/lib/member-invite';
import { z } from 'zod';
import { requireStaff } from '@/lib/staff/auth';
import { sql } from '@/lib/staff/db';

export async function updateMessage(f: FormData) {
  const me = await requireStaff();
  const p = z.object({ id: z.coerce.number().int().positive().max(2_000_000_000), status: z.enum(['new', 'working', 'done']), note: z.string().trim().max(2000) })
    .parse({ id: f.get('id'), status: f.get('status'), note: String(f.get('note') ?? '') });
  await sql`UPDATE submissions SET status = ${p.status}, note = ${p.note}, handled_by = ${me.id} WHERE id = ${p.id}`;
  revalidatePath('/staff', 'layout');
}

/** Moves a message out of Spam: into the inbox, and on to the CRM like any other. */
export async function notSpam(f: FormData) {
  const me = await requireStaff();
  const id = z.coerce.number().int().positive().max(2_000_000_000).parse(f.get('id'));
  const live = process.env.VERCEL_ENV === 'production';
  await sql`UPDATE submissions SET spam = false, handled_by = ${me.id}, crm_state = CASE WHEN crm_state = 'skipped' AND ${live} THEN 'waiting' ELSE crm_state END WHERE id = ${id}`;
  revalidatePath('/staff', 'layout');
}

/** Turns a website signup or enquiry into a member and opens their page to walk them through it. */
export async function startFromInbox(f: FormData) {
  await requireStaff();
  const id = z.coerce.number().int().positive().max(2_000_000_000).parse(f.get('id'));
  const [s] = await sql<{ name: string; company: string; email: string; form: string; fields: Record<string, unknown> }>`SELECT name, company, email, form, fields FROM submissions WHERE id = ${id}`;
  if (!s?.email) return;
  const email = s.email.trim().toLowerCase();
  const [had] = await sql<{ id: number }>`SELECT id FROM member_accounts WHERE lower(email) = ${email}`;
  let member = had?.id;
  if (!member) {
    const tier = String(s.fields?.tier ?? '').toLowerCase();
    const plan: PlanId = s.form === 'Office enquiry' ? 'office' : (Object.keys(PLANS) as PlanId[]).find((k) => tier.includes(k) || tier.includes(PLANS[k].toLowerCase().split(' ')[0]!)) ?? 'nexcore';
    const company = s.company || String(s.fields?.business ?? s.fields?.company ?? '');
    [{ id: member }] = await sql<{ id: number }>`INSERT INTO member_accounts (name, company, email, plan) VALUES (${s.name || email}, ${company.slice(0, 120)}, ${email}, ${plan}) RETURNING id`;
    await emailLink(member!, s.name || email, email, await makeLink(member!));
  }
  await sql`UPDATE submissions SET status = 'working' WHERE id = ${id} AND status = 'new'`;
  revalidatePath('/staff', 'layout');
  redirect(`/staff/members/${member}`);
}
