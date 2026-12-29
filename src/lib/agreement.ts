import 'server-only';
import { createHash } from 'node:crypto';
import { LETTER, PARTS, VERSION, type Part } from '@/data/agreement';
import { mail, sendEmail } from './email';
import { getMemberships } from './memberships';
import { usd } from './money';
import { PLANS, type PlanId } from './rooms';
import { hashToken, newToken } from './staff/auth';
import { sql } from './staff/db';

/** A drawn mark: strokes of x, y pairs in a 600 by 200 box. Or typed, for someone who can't draw one. */
export type Ink = { strokes: number[][] } | { typed: string };
export interface Mark { ink: Ink; at: string }
export interface Body { name: string; company: string; plan: string; parts: Part[]; letter: string[] }
export interface Agreement { id: number; member_id: number; version: string; body: Body; initials: Record<string, Mark>; signature: Ink | null; signed_name: string; signed_at: Date | null; seal: string; with_staff: string | null }
interface Approved { version: string; at: string; by: string; parts: Part[]; letter: string[]; mark: string }

/** Tells whether the words changed since. The database reorders fields, so the words themselves can't be compared. */
const MARK = createHash('sha256').update(JSON.stringify([PARTS, LETTER])).digest('hex');

/** What an owner approved. Nobody can sign, and nobody is chased, until there is one. */
export async function approved(): Promise<Approved | null> {
  return (await sql<{ value: Approved }>`SELECT value FROM settings WHERE key = 'agreement'`)[0]?.value ?? null;
}
export async function approve(by: { id: number; name: string }) {
  const value: Approved = { version: VERSION, at: new Date().toISOString(), by: by.name, parts: PARTS, letter: LETTER, mark: MARK };
  await sql`INSERT INTO settings (key, value, updated_by) VALUES ('agreement', ${JSON.stringify(value)}::jsonb, ${by.id}) ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_by = excluded.updated_by, updated_at = now()`;
}
export const isDraft = (a: Approved | null) => !a || a.version !== VERSION || a.mark !== MARK;

/** What they pay a month, from their invoice first. Not known when their level has no set price and it isn't on an invoice yet. */
export async function priceOf(member: number): Promise<{ known: boolean; cents: number | null }> {
  const [r] = await sql<{ plan: PlanId; value: number | null; comped: boolean | null }>`SELECT m.plan, k.value, k.comped FROM member_accounts m LEFT JOIN comps k ON k.member_id = m.id AND k.ended IS NULL AND k.every = 'month' WHERE m.id = ${member} ORDER BY k.id LIMIT 1`;
  if (!r) return { known: false, cents: null };
  if (r.value !== null) return { known: Boolean(r.comped || r.value), cents: r.comped ? null : r.value };
  if (r.plan === 'staff' || r.plan === 'access') return { known: true, cents: null };
  const price = (await getMemberships())[r.plan].price;
  return { known: Boolean(price) && ['virtual', 'nexcore', 'founding', 'nonprofit'].includes(r.plan), cents: price };
}

/**
 * What they actually have: their offices and what all of their billing lines come to, with any
 * ease-in steps spelled out. Null when nothing is on their invoice yet.
 */
export async function dealOf(member: number): Promise<{ offices: string; price: string } | null> {
  const [m] = await sql<{ email: string; plan: PlanId }>`SELECT email, plan FROM member_accounts WHERE id = ${member}`;
  if (!m) return null;
  const officeRows = await sql<{ id: string }>`SELECT id FROM office_status WHERE member_id = ${member} ORDER BY id`;
  const { offices: all } = await import('@/data/coworking');
  const offices = officeRows.map((o) => all.find((x) => x.id === o.id)?.name ?? o.id).join(' and ');
  const lines = await sql<{ id: number; value: number; comped: boolean }>`SELECT k.id, k.value, k.comped FROM comps k JOIN customers c ON c.id = k.customer_id
    WHERE lower(c.email) = lower(${m.email}) AND k.ended IS NULL AND k.every = 'month' AND (k.member_id = ${member} OR k.id IN (SELECT comp_id FROM office_status WHERE member_id = ${member}))`;
  if (!lines.length) {
    // Someone from a business whose office already includes their membership, like a second doctor.
    const shared = await sql<{ id: string }>`SELECT o.id FROM office_status o JOIN member_accounts t ON t.id = o.member_id JOIN member_accounts me ON me.id = ${member}
      WHERE t.id <> me.id AND t.company <> '' AND lower(t.company) = lower(me.company) ORDER BY o.id`;
    if (!shared.length) return null;
    const names = shared.map((o) => all.find((x) => x.id === o.id)?.name ?? o.id).join(' and ');
    return { offices: names, price: `No separate charge. Your ${PLANS[m.plan]} is included with your business’s office${shared.length > 1 ? 's' : ''}` };
  }
  const billed = lines.filter((l) => !l.comped);
  if (!billed.length) return { offices, price: 'Comped by NexCore' };
  const ids = billed.map((l) => l.id);
  const full = billed.reduce((t, l) => t + l.value, 0);
  const days = await sql<{ day: string; total: number }>`SELECT to_char(d.day, 'YYYY-MM-DD') AS day, sum(comp_value(k.id, k.value, d.day))::int AS total
    FROM (SELECT DISTINCT from_day AS day FROM comp_steps WHERE comp_id = ANY(${ids}) AND from_day > (now() AT TIME ZONE 'America/Chicago')::date) d, comps k WHERE k.id = ANY(${ids}) GROUP BY d.day ORDER BY d.day`;
  const [now] = await sql<{ total: number }>`SELECT sum(comp_value(id, value, (now() AT TIME ZONE 'America/Chicago')::date))::int AS total FROM comps WHERE id = ANY(${ids})`;
  const month = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const incl = offices && m.plan !== 'office' ? `, which includes your ${PLANS[m.plan]}` : '';
  const steps = days.map((d) => `${usd(d.total)} from ${month(d.day)}${d.total >= full ? ' (full price)' : ''}`);
  return { offices, price: `${usd(now!.total)} a month, autopay${incl}${steps.length ? `. Then ${steps.join(', ')}` : ''}` };
}

/** Every place that needs initials, in order. */
export const spots = (parts: Part[]): string[] => parts.flatMap((p) => (p.each ? p.points.map((_, i) => `${p.id}-${i + 1}`) : p.initial ? [p.id] : []));

/** The first page: their level, what it costs and what they get. */
export async function firstPage(plan: PlanId, cents: number | null, office: string, who: { name: string; company: string }, price?: string): Promise<Part> {
  const m = (await getMemberships())[plan];
  return {
    id: 'membership', title: plan === 'access' ? 'Your Access' : 'Your Membership', initial: true,
    facts: [
      { k: 'Member', v: who.name }, ...(who.company ? [{ k: 'Business', v: who.company }] : []), { k: 'Membership', v: PLANS[plan] },
      { k: 'Price', v: plan === 'access' ? 'No charge' : price ?? (cents === null ? 'Comped by NexCore' : `${usd(cents)} a month, autopay`) },
      ...(office ? [{ k: 'Office', v: office }] : []),
      ...(plan === 'access' ? [] : [{ k: 'Renews', v: 'Monthly until you cancel' }]),
    ],
    points: m.includes.map((t) => ({ t })),
  };
}

/** Starts one and gives back its private address, good for a day. */
export async function start(member: number, opts: { cents?: number | null; office?: string; staff?: number }): Promise<string | null> {
  const [[m], ok] = await Promise.all([
    sql<{ id: number; name: string; company: string; plan: PlanId }>`SELECT id, name, company, plan FROM member_accounts WHERE id = ${member} AND active`,
    approved(),
  ]);
  if (!m || !ok) return null;
  const deal = await dealOf(member);
  if (deal) opts = { ...opts, office: opts.office || deal.offices };
  const body: Body = { name: m.name, company: m.company, plan: PLANS[m.plan], letter: ok.letter, parts: [await firstPage(m.plan, opts.cents ?? null, opts.office ?? '', m, deal?.price), ...ok.parts.filter((p) => !p.plans || p.plans.includes(m.plan) || (p.id === 'office' && !!opts.office))] };
  const token = newToken();
  await sql`DELETE FROM agreements WHERE member_id = ${member} AND signed_at IS NULL`;
  await sql`INSERT INTO agreements (member_id, version, body, key_hash, key_until, with_staff) VALUES (${member}, ${ok.version}, ${JSON.stringify(body)}::jsonb, ${hashToken(token)}, now() + interval '1 day', ${opts.staff ?? null})`;
  return `/sign/${token}`;
}

const pick = `SELECT a.id, a.member_id, a.version, a.body, a.initials, a.signature, a.signed_name, a.signed_at, a.seal, s.name AS with_staff FROM agreements a LEFT JOIN staff s ON s.id = a.with_staff`;
/** By its private address. Works while it's being signed and for the rest of that day. */
export async function openByKey(token: string): Promise<Agreement | null> {
  if (!/^[\w-]{43}$/.test(token)) return null;
  return (await sql.raw<Agreement>(`${pick} WHERE a.key_hash = $1 AND a.key_until > now()`, [hashToken(token)]))[0] ?? null;
}
export const signedBy = (member: number) => sql.raw<Agreement>(`${pick} WHERE a.member_id = $1 AND a.signed_at IS NOT NULL ORDER BY a.signed_at DESC`, [member]);

/** Null when it isn't a real mark: empty, a dot, or not something our pad could have made. */
export function readInk(raw: unknown, kind: 'initials' | 'signature'): Ink | null {
  let v: unknown;
  try { v = JSON.parse(String(raw)); } catch { return null; }
  if (!v || typeof v !== 'object') return null;
  if ('typed' in v) {
    const t = String(v.typed).replace(/\s+/g, ' ').trim();
    return (kind === 'initials' ? t.length >= 1 && t.length <= 6 : t.length >= 2 && t.length <= 80) ? { typed: t } : null;
  }
  const s = 'strokes' in v ? v.strokes : null;
  if (!Array.isArray(s) || !s.length || s.length > 80) return null;
  let n = 0, len = 0;
  for (const k of s) {
    if (!Array.isArray(k) || k.length < 2 || k.length % 2 || (n += k.length) > 12_000) return null;
    for (let i = 0; i < k.length; i++) {
      if (!Number.isInteger(k[i]) || k[i] < -20 || k[i] > (i % 2 ? 220 : 620)) return null;
      if (i > 2 && i % 2) len += Math.hypot(k[i] - k[i - 2], k[i - 1] - k[i - 3]);
    }
  }
  return len >= (kind === 'initials' ? 60 : 120) ? { strokes: s as number[][] } : null;
}

/** Saves one set of initials with our own clock. */
export async function initial(token: string, spot: string, ink: Ink): Promise<boolean> {
  const a = await openByKey(token);
  if (!a || a.signed_at || !spots(a.body.parts).includes(spot)) return false;
  const mark: Mark = { ink, at: new Date().toISOString() };
  return Boolean((await sql`UPDATE agreements SET initials = initials || ${JSON.stringify({ [spot]: mark })}::jsonb WHERE id = ${a.id} AND signed_at IS NULL RETURNING id`)[0]);
}

export async function sign(token: string, ink: Ink, name: string, ip: string, device: string): Promise<string | null> {
  const a = await openByKey(token);
  if (!a) return 'This link has expired. Ask us to open it again.';
  if (a.signed_at) return null;
  if (spots(a.body.parts).some((s) => !a.initials[s])) return 'Some initials are missing. Go back and finish them first.';
  const at = new Date();
  // A fingerprint of everything on it. If one letter were different, this would be too.
  const seal = createHash('sha256').update(JSON.stringify([a.version, a.body, Object.entries(a.initials).sort(([x], [y]) => (x < y ? -1 : 1)), ink, name, at.toISOString()])).digest('hex');
  const [done] = await sql<{ email: string; name: string }>`
    UPDATE agreements x SET signature = ${JSON.stringify(ink)}::jsonb, signed_name = ${name}, signed_at = ${at.toISOString()}, seal = ${seal}, ip = ${ip}, device = ${device.slice(0, 300)}
    FROM member_accounts m WHERE x.id = ${a.id} AND m.id = x.member_id AND x.signed_at IS NULL AND x.initials = ${JSON.stringify(a.initials)}::jsonb RETURNING m.email, m.name`;
  if (!done) return 'That didn’t go through. Please sign again.';
  const by = `Signed, ${at.toLocaleDateString('en-US', { timeZone: 'America/Chicago', month: 'short', day: 'numeric' })}`;
  await sql`INSERT INTO member_profiles (member_id, steps) VALUES (${a.member_id}, ${JSON.stringify({ agreement: by })}::jsonb) ON CONFLICT (member_id) DO UPDATE SET steps = member_profiles.steps || excluded.steps`;
  await sendEmail(mail.signed(a.id, done.email, done.name, stamp(at), asText(a.body)));
  return null;
}

export const stamp = (d: Date | string) => new Date(d).toLocaleString('en-US', { timeZone: 'America/Chicago', month: 'long', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit', second: '2-digit', timeZoneName: 'short' });
const asText = (b: Body) => b.parts.map((p) => [p.title.toUpperCase(), p.lead, ...(p.facts ?? []).map((f) => `${f.k}: ${f.v}`), ...p.points.map((x) => `- ${x.h ? `${x.h}: ` : ''}${x.t}`)].filter(Boolean).join('\n')).join('\n\n');

/**
 * Who hasn't accepted the current agreement, in SQL, for the door rule. Someone
 * is only locked out 14 days after their first notice, and only if the last
 * reminder went out too, so an email problem can't lock anyone out.
 */
export const UNSIGNED = `
  SELECT m.id FROM member_accounts m JOIN settings g ON g.key = 'agreement'
    JOIN agreement_notices n ON n.member_id = m.id AND n.version = g.value->>'version' AND n.kind = 'start' AND n.sent_at < now() - interval '14 days'
    JOIN agreement_notices l ON l.member_id = m.id AND l.version = n.version AND l.kind = 'last' AND l.sent_at < now() - interval '20 hours'
  WHERE m.active AND m.plan <> 'staff' AND NOT EXISTS (SELECT 1 FROM agreements a WHERE a.member_id = m.id AND a.version = n.version AND a.signed_at IS NOT NULL)`;

/** A notice right away, one at 7 days, one the day before. New members get three days to come in and sign first. */
export async function chaseAgreements(): Promise<number> {
  const g = await approved();
  if (!g || process.env.VERCEL_ENV !== 'production') return 0;
  const rows = await sql<{ id: number; name: string; email: string; start: Date | null; week: boolean; last: boolean }>`
    SELECT m.id, m.name, m.email, min(n.sent_at) FILTER (WHERE n.kind = 'start') AS start, bool_or(n.kind = 'week') IS TRUE AS week, bool_or(n.kind = 'last') IS TRUE AS last
    FROM member_accounts m LEFT JOIN agreement_notices n ON n.member_id = m.id AND n.version = ${g.version}
    WHERE m.active AND m.plan <> 'staff' AND m.created_at < now() - interval '3 days' AND NOT EXISTS (SELECT 1 FROM agreements a WHERE a.member_id = m.id AND a.version = ${g.version} AND a.signed_at IS NOT NULL)
    GROUP BY m.id`;
  let sent = 0;
  for (const r of rows) {
    const days = r.start ? (Date.now() - r.start.getTime()) / 86_400_000 : 0;
    const kind = !r.start ? 'start' : !r.last && days >= 13 ? 'last' : !r.week && !r.last && days >= 7 ? 'week' : null;
    if (!kind) continue;
    const by = new Date(Math.max((r.start?.getTime() ?? Date.now()) + 14 * 86_400_000, kind === 'last' ? Date.now() + 86_400_000 : 0)).toLocaleDateString('en-US', { timeZone: 'America/Chicago', weekday: 'long', month: 'long', day: 'numeric' });
    if (!(await sendEmail(mail.accept(r.id, g.version, kind, r.email, r.name, by)))) continue;
    await sql`INSERT INTO agreement_notices (member_id, version, kind) VALUES (${r.id}, ${g.version}, ${kind}) ON CONFLICT DO NOTHING`;
    sent++;
  }
  return sent;
}
