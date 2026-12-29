'use server';

import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { bankInvoice, chargeToken, checkoutPage } from '@/lib/square';
import { sendEmail } from '@/lib/email';
import { abs } from '@/data/site';
import { z } from 'zod';
import { STEPS } from '@/data/onboarding';
import { setUpDoors } from '@/lib/door-access';
import { saveProfile } from '@/lib/profiles';
import { clientOf, MAIN_PLANS } from '@/lib/memberships';
import { offices } from '@/data/coworking';
import { PLANS, type PlanId } from '@/lib/rooms';
import { hashToken, newToken, requireOwner, requireStaff } from '@/lib/staff/auth';
import { sql } from '@/lib/staff/db';
import { emailLink, makeLink } from '@/lib/member-invite';

export type MState = { error?: string; ok?: string; link?: string; id?: number } | undefined;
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
  const sent = await emailLink(m.id, p.data.name, p.data.email, link);
  revalidatePath('/staff', 'layout');
  return { ok: `Started.${sent ? ' Their login link is in their email.' : ''} Open their page to walk ${p.data.name.split(' ')[0]} through it now, or send them this link. It works once, for 7 days.`, link, id: m.id };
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

/** Gives a member one or more private offices: the website shows them taken, and each goes on their invoice. Nothing is charged by this. */
export async function giveOffice(_: MState, f: FormData): Promise<MState> {
  const me = await requireOwner();
  const id = idOf(f);
  const picked = f.getAll('office').map(String).map((v) => offices.find((o) => o.id === v)).filter((o): o is (typeof offices)[number] => !!o);
  if (!picked.length) return { error: 'Tick at least one office.' };
  const comped = f.get('comped') === 'on';
  const since = String(f.get('since') ?? '');
  if (!/^20\d\d-\d\d-\d\d$/.test(since) || Number.isNaN(Date.parse(since))) return { error: 'Pick a start date.' };
  const prices = new Map<string, number>();
  for (const o of picked) {
    const price = Number(String(f.get(`price_${o.id}`) ?? '').replace(/[$,\s]/g, '') || NaN);
    if (!(price >= 0 && price <= 100_000)) return { error: `Put in what ${o.name} costs a month, like ${o.price}.` };
    prices.set(o.id, price);
  }
  const [m] = await sql<{ name: string; company: string; email: string; sold_by: number | null; partner: string }>`SELECT name, company, email, sold_by, CASE WHEN partner THEN referred_by ELSE '' END AS partner FROM member_accounts WHERE id = ${id}`;
  if (!m) return { error: 'That member is no longer here.' };
  for (const o of picked) {
    const [taken] = await sql<{ member_id: number | null }>`SELECT member_id FROM office_status WHERE id = ${o.id}`;
    if (taken?.member_id && taken.member_id !== id) return { error: `${o.name} is already given to another member. Let it go there first.` };
  }
  const [place] = await sql<{ id: string }>`SELECT id FROM square_locations WHERE lower(name) = 'nexcore coworking' LIMIT 1`;
  const client = (await clientOf(m.email)) ?? (await sql<{ id: number }>`INSERT INTO customers (name, company, email, sold_by, partner) VALUES (${m.name}, ${m.company}, ${m.email}, ${m.sold_by}, ${m.partner}) RETURNING id`)[0]!.id;
  for (const o of picked) {
    const [had] = await sql<{ member_id: number | null; price: number }>`SELECT member_id, price FROM office_status WHERE id = ${o.id}`;
    if (had?.member_id === id) continue;
    const [line] = await sql<{ id: number }>`INSERT INTO comps (name, what, value, every, since, location_id, comped, customer_id, member_id, added_by) VALUES (${m.company || m.name}, ${'Private office: ' + o.name}, ${Math.round(prices.get(o.id)! * 100)}, 'month', ${since}, ${place?.id ?? null}, ${comped}, ${client}, NULL, ${me.id}) RETURNING id`;
    await sql`INSERT INTO office_status (id, available, kind, price, tenant, member_id, comp_id, updated_by) VALUES (${o.id}, false, ${comped ? 'comped' : 'rented'}, ${had?.price ?? o.price}, ${m.company || m.name}, ${id}, ${line!.id}, ${me.id})
              ON CONFLICT (id) DO UPDATE SET available = false, kind = excluded.kind, tenant = excluded.tenant, member_id = excluded.member_id, comp_id = excluded.comp_id, updated_by = excluded.updated_by, updated_at = now()`;
  }
  for (const path of ['/', '/coworking', '/coworking/offices', '/staff/offices']) revalidatePath(path);
  revalidatePath('/coworking/offices/[slug]', 'page');
  revalidatePath('/staff', 'layout');
  return { ok: `${picked.map((o) => o.name).join(' and ')} ${picked.length > 1 ? 'are' : 'is'} theirs and on their invoice.` };
}

/** Takes an office back: it shows as open on the website again and its invoice line ends today. */
export async function releaseOffice(f: FormData) {
  const me = await requireOwner();
  const id = idOf(f);
  const office = String(f.get('office'));
  const [row] = await sql<{ comp_id: number | null }>`SELECT comp_id FROM office_status WHERE id = ${office} AND member_id = ${id}`;
  if (!row) return;
  if (row.comp_id) await sql`UPDATE comps SET ended = (now() AT TIME ZONE 'America/Chicago')::date WHERE id = ${row.comp_id} AND ended IS NULL`;
  await sql`UPDATE office_status SET available = true, kind = 'occupied', tenant = '', member_id = NULL, comp_id = NULL, updated_by = ${me.id}, updated_at = now() WHERE id = ${office}`;
  for (const path of ['/', '/coworking', '/coworking/offices', '/staff/offices']) revalidatePath(path);
  revalidatePath('/coworking/offices/[slug]', 'page');
  revalidatePath('/staff', 'layout');
}

/** Opens a Square checkout for this member on the tablet in front of them, so they pay here and now. */
export async function payHere(f: FormData) {
  await requireOwner();
  const id = idOf(f);
  const cents = Math.round(Number(String(f.get('amount') ?? '').replace(/[$,\s]/g, '') || NaN) * 100);
  const what = String(f.get('what') ?? '').trim().slice(0, 120) || 'NexCore membership';
  if (!(cents >= 100 && cents <= 10_000_000)) redirect(`/staff/members/${id}?pay=amount`);
  const [m] = await sql<{ email: string; name: string }>`SELECT email, name FROM member_accounts WHERE id = ${id}`;
  if (!m) redirect('/staff/members');
  if (f.get('how') === 'bank') {
    const url = await bankInvoice({ key: `member-${id}-${cents}-${Date.now()}`, name: what, cents, email: m.email, who: m.name }).catch(() => null);
    redirect(url ?? `/staff/members/${id}?pay=failed`);
  }
  const host = (await headers()).get('host') ?? 'www.thenexcore.com';
  const back = `${host.startsWith('localhost') ? 'http' : 'https'}://${host}/staff/members/${id}?pay=done`;
  const page = await checkoutPage({ key: `member-${id}-${cents}-${Date.now()}`, name: what, cents, email: m.email, back }).catch(() => null);
  redirect(page ? page.url : `/staff/members/${id}?pay=failed`);
}

/**
 * Ease-in pricing on one invoice line: starts lower and goes up by the same amount every few months
 * until it reaches the full price. Or type each step yourself, one per line: "2027-01-01 400".
 * An empty schedule takes it off.
 */
export async function setEaseIn(_: MState, f: FormData): Promise<MState> {
  await requireOwner();
  const id = idOf(f);
  const line = z.coerce.number().int().min(0).max(2_000_000_000).parse(f.get('line'));
  const [m] = await sql<{ email: string }>`SELECT email FROM member_accounts WHERE id = ${id}`;
  const client = m && (await clientOf(m.email));
  // 0 means all their billed lines together: the schedule is for the total, split by each line's share.
  const ls = client ? await sql<{ id: number; value: number; since: string }>`SELECT id, value, to_char(since, 'YYYY-MM-DD') AS since FROM comps WHERE customer_id = ${client} AND ended IS NULL AND NOT comped AND (${line} = 0 OR id = ${line}) ORDER BY id` : [];
  if (!ls.length) return { error: 'Pick one of their invoice lines.' };
  const full = ls.reduce((t, l) => t + l.value, 0);
  const since = ls.map((l) => l.since).sort()[0]!;
  if (f.get('clear') === 'yes') {
    await sql`DELETE FROM comp_steps WHERE comp_id = ANY(${ls.map((l) => l.id)})`;
    revalidatePath('/staff', 'layout');
    return { ok: 'Back to full price.' };
  }
  const dollars = (k: string) => Number(String(f.get(k) ?? '').replace(/[$,\s]/g, '') || NaN);
  const steps: { day: string; cents: number }[] = [];
  const typed = String(f.get('steps') ?? '').trim();
  const months = [...f.keys()].filter((k) => /^m_20\d\d-\d\d$/.test(k)).sort();
  if (months.length) {
    // Month by month: a price only where it changes; after the last one filled in, it goes to full price.
    let last = -1;
    let lastMonth = '';
    for (const k of months) {
      const v = Number(String(f.get(k) ?? '').replace(/[$,\s]/g, '') || NaN);
      if (!(v >= 0)) continue;
      const cents = Math.round(v * 100);
      lastMonth = k.slice(2);
      if (cents !== last) steps.push({ day: `${lastMonth}-01`, cents });
      last = cents;
    }
    if (!steps.length) return { error: 'Put a price in at least one month.' };
    if (last !== full) {
      const [y, mo] = lastMonth.split('-').map(Number);
      const next = new Date(Date.UTC(y!, mo!, 1, 12));
      steps.push({ day: next.toISOString().slice(0, 10), cents: full });
    }
  } else if (typed) {
    for (const row of typed.split(/\n+/)) {
      const mm = row.trim().match(/^(20\d\d-\d\d-\d\d)\s*[,:\s]\s*\$?([\d,.]+)$/);
      if (!mm || Number.isNaN(Date.parse(mm[1]!))) return { error: `I couldn’t read “${row.trim()}”. Use a date and an amount, like 2027-01-01 400.` };
      steps.push({ day: mm[1]!, cents: Math.round(Number(mm[2]!.replace(/,/g, '')) * 100) });
    }
  } else {
    const start = dollars('start');
    const up = dollars('up');
    const every = z.coerce.number().int().min(1).max(12).safeParse(f.get('every'));
    const from = String(f.get('from') || since);
    if (!(start >= 0) || !(up > 0) || !every.success || Number.isNaN(Date.parse(from))) return { error: 'Fill in the starting price, how much it goes up, and how often.' };
    let cents = Math.round(start * 100);
    let d = new Date(`${from}T12:00:00Z`);
    for (let i = 0; cents < full && i < 60; i++) {
      steps.push({ day: d.toISOString().slice(0, 10), cents });
      cents += Math.round(up * 100);
      d = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + every.data, d.getUTCDate(), 12));
    }
    steps.push({ day: d.toISOString().slice(0, 10), cents: full });
  }
  if (!steps.length) return { error: 'There’s nothing to schedule.' };
  await sql`DELETE FROM comp_steps WHERE comp_id = ANY(${ls.map((l) => l.id)})`;
  for (const st of steps) {
    let left = Math.min(st.cents, 10_000_000);
    for (const [i, l] of ls.entries()) {
      const part = i === ls.length - 1 ? left : Math.round((st.cents * l.value) / full);
      left -= part;
      await sql`INSERT INTO comp_steps (comp_id, from_day, value) VALUES (${l.id}, ${st.day}, ${Math.max(0, part)}) ON CONFLICT (comp_id, from_day) DO UPDATE SET value = excluded.value`;
    }
  }
  revalidatePath('/staff', 'layout');
  return { ok: `Saved: ${steps.length} price steps.` };
}

/** Adds someone from the same business as this member, with their own login and onboarding. */
export async function addTeammate(_: MState, f: FormData): Promise<MState> {
  await requireStaff();
  const id = idOf(f);
  const t = (k: string) => String(f.get(k) ?? '').trim();
  const p = z.object({ name: z.string().min(2, 'Add their name.').max(120), email: z.string().email('That email doesn’t look right.').max(200), plan })
    .safeParse({ name: t('name'), email: t('email').toLowerCase(), plan: t('plan') });
  if (!p.success) return { error: p.error.issues[0]!.message };
  const [main] = await sql<{ company: string; name: string }>`SELECT company, name FROM member_accounts WHERE id = ${id}`;
  if (!main) return { error: 'That member is no longer here.' };
  const under = p.data.plan === 'addon' ? id : null;
  if (under && !(await sql`SELECT 1 FROM member_accounts WHERE id = ${id} AND plan = ANY(${MAIN_PLANS})`)[0]) return { error: `${main.name} needs a main membership before someone can be an add-on under them.` };
  const [m] = await sql<{ id: number }>`INSERT INTO member_accounts (name, company, email, plan, under) VALUES (${p.data.name}, ${main.company}, ${p.data.email}, ${p.data.plan}, ${under}) ON CONFLICT DO NOTHING RETURNING id`;
  if (!m) return { error: 'Someone with that email already has a login.' };
  const link = await makeLink(m.id);
  const sent = await emailLink(m.id, p.data.name, p.data.email, link);
  revalidatePath('/staff', 'layout');
  return { ok: `${p.data.name} is added${sent ? ' and their login link is in their email' : ''}. Open their page to walk them through it.`, link, id: m.id };
}

/** Their office door code: 4 to 8 digits, the same on each of their offices. Empty takes it off. */
export async function saveDoorCode(_: MState, f: FormData): Promise<MState> {
  await requireOwner();
  const id = idOf(f);
  const code = String(f.get('code') ?? '').replace(/\s/g, '');
  if (code && !/^\d{4,8}$/.test(code)) return { error: 'Use 4 to 8 digits.' };
  await sql`UPDATE member_accounts SET door_code = ${code} WHERE id = ${id}`;
  revalidatePath(`/staff/members/${id}`);
  return { ok: code ? 'Saved.' : 'Taken off.' };
}

/** Charges the card or bank account they just entered on this page. */
export async function chargeHere(input: { id: number; cents: number; what: string; token: string; buyer?: string; save?: boolean }): Promise<{ ok: boolean; msg: string }> {
  await requireOwner();
  const id = z.number().int().positive().parse(input.id);
  const cents = z.number().int().min(100).max(10_000_000).parse(input.cents);
  const what = String(input.what).trim().slice(0, 120) || 'NexCore membership';
  const [m] = await sql<{ email: string; name: string }>`SELECT email, name FROM member_accounts WHERE id = ${id}`;
  if (!m) return { ok: false, msg: 'Member not found.' };
  const r = await chargeToken({ key: `member-${id}-${createHashKey(input.token)}`, token: String(input.token), cents, name: what, email: m.email, who: m.name, buyer: input.buyer, save: input.save === true });
  revalidatePath(`/staff/members/${id}`);
  if (!r.ok) return { ok: false, msg: r.error ?? 'The payment didn’t go through.' };
  const kept = r.saved ? ' Their card is saved for monthly autopay.' : input.save ? ' The card couldn’t be saved, so they’ll need to add it for autopay.' : '';
  return { ok: true, msg: (r.pending ? 'Bank payment started. It clears in 2 to 3 business days.' : 'Paid. Thank you!') + kept };
}
const createHashKey = (t: string) => t.replace(/[^\w]/g, '').slice(-40);

/** The name each office's Google Home answers to. */
export async function saveRoomNames(_: MState, f: FormData): Promise<MState> {
  await requireOwner();
  const id = idOf(f);
  const rows = await sql<{ id: string }>`SELECT id FROM office_status WHERE member_id = ${id}`;
  for (const r of rows) {
    const name = String(f.get(`room_${r.id}`) ?? '').replace(/\s+/g, ' ').trim().slice(0, 40);
    await sql`UPDATE office_status SET room_name = ${name} WHERE id = ${r.id} AND member_id = ${id}`;
  }
  revalidatePath(`/staff/members/${id}`);
  return { ok: 'Saved.' };
}

/** Whether they want an AI assistant, and its email. */
export async function saveAi(_: MState, f: FormData): Promise<MState> {
  await requireOwner();
  const id = idOf(f);
  const w = String(f.get('wanted') ?? '');
  const wanted = w === 'yes' ? true : w === 'no' ? false : null;
  const email = String(f.get('email') ?? '').trim().toLowerCase().slice(0, 200);
  if (email && !z.string().email().safeParse(email).success) return { error: 'That email doesn’t look right.' };
  await sql`UPDATE member_accounts SET ai_wanted = ${wanted}, ai_email = ${email} WHERE id = ${id}`;
  revalidatePath(`/staff/members/${id}`);
  return { ok: 'Saved.' };
}
