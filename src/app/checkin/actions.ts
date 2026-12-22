'use server';

import { z } from 'zod';
import { members } from '@/data/members';
import { getEvents, nowLocal } from '@/lib/events-server';
import { addRegistration } from '@/lib/registrations';
import { isKiosk } from '@/lib/staff/kiosk';
import { sql } from '@/lib/staff/db';

export type Done = { ok: true; name: string } | { ok: false; error: string };
const OFF = { ok: false, error: 'This tablet needs to be set up again. Please see someone at the front.' } as const;
const text = (max: number) => z.string().trim().max(max).default('');
const first = (n: string) => n.split(/\s+/)[0]!;

async function log(v: { kind: 'member' | 'event' | 'visitor'; name: string; company?: string; phone?: string; reason?: string; seeing?: string; member?: string; registration?: number }) {
  // A second tap within two minutes is the same arrival.
  await sql`
    INSERT INTO visits (kind, name, company, phone, reason, seeing, member_slug, registration_id)
    SELECT ${v.kind}, ${v.name}, ${v.company ?? ''}, ${v.phone ?? ''}, ${v.reason ?? ''}, ${v.seeing ?? ''}, ${v.member ?? null}, ${v.registration ?? null}::int
    WHERE NOT EXISTS (SELECT 1 FROM visits WHERE lower(name) = lower(${v.name}) AND lower(company) = lower(${v.company ?? ''}) AND at > now() - interval '2 minutes')`;
}

async function guard<T>(run: () => Promise<T | Done>): Promise<T | Done> {
  try {
    if (!(await isKiosk())) return OFF;
    return await run();
  } catch (e) {
    console.error('[checkin]', e instanceof Error ? e.message : e);
    return { ok: false, error: 'That didn’t go through. Please try once more.' };
  }
}

export async function memberIn(slug: string): Promise<Done> {
  return guard(async (): Promise<Done> => {
    const m = members.find((x) => x.slug === slug);
    if (!m) return { ok: false, error: 'We couldn’t find that name.' };
    await log({ kind: 'member', name: `${m.firstName} ${m.lastName}`.trim(), company: m.business, member: m.slug });
    return { ok: true, name: m.firstName.replace(/^Colonel /, '') };
  });
}

const visitor = z.object({ name: z.string().trim().min(2, 'Please add your name.').max(120), company: text(120), phone: text(40), reason: text(60), seeing: text(120), member: z.boolean().default(false) });

export async function visitorIn(input: unknown): Promise<Done> {
  return guard(async (): Promise<Done> => {
    const p = visitor.safeParse(input);
    if (!p.success) return { ok: false, error: p.error.issues[0]!.message };
    const { member, ...d } = p.data;
    await log({ ...d, kind: member ? 'member' : 'visitor' });
    return { ok: true, name: first(d.name) };
  });
}

/** Today's events here, the only ones the tablet can check into. */
async function todays(slug: string) {
  const { all } = await getEvents();
  const day = nowLocal().slice(0, 10);
  return all.find((e) => e.slug === slug && e.date === day) ?? null;
}

/** Finds people on today's list by name. Shows first name and last initial only. */
export async function findGuest(slug: string, q: string): Promise<{ id: number; label: string }[] | Done> {
  return guard(async () => {
    const query = String(q).trim().toLowerCase().slice(0, 60);
    if (query.length < 2 || !(await todays(slug))) return [];
    const like = `%${query.replace(/[%_\\]/g, '\\$&')}%`;
    const rows = await sql<{ id: number; name: string; company: string }>`
      SELECT id, name, company FROM registrations WHERE event_slug = ${slug} AND checked_in_at IS NULL AND lower(name) LIKE ${like} ORDER BY name LIMIT 6`;
    return rows.map((r) => {
      const parts = r.name.trim().split(/\s+/);
      const last = parts.length > 1 ? ` ${parts[parts.length - 1]![0]}.` : '';
      return { id: r.id, label: `${parts[0]}${last}${r.company ? `, ${r.company}` : ''}` };
    });
  });
}

export async function guestIn(slug: string, id: number): Promise<Done> {
  return guard(async (): Promise<Done> => {
    const e = await todays(slug);
    if (!e || !Number.isInteger(id)) return { ok: false, error: 'That event isn’t today.' };
    const [r] = await sql<{ name: string; company: string }>`UPDATE registrations SET checked_in_at = coalesce(checked_in_at, now()) WHERE id = ${id} AND event_slug = ${slug} RETURNING name, company`;
    if (!r) return { ok: false, error: 'We couldn’t find that name.' };
    await log({ kind: 'event', name: r.name, company: r.company, reason: e.title, registration: id });
    return { ok: true, name: first(r.name) };
  });
}

const walkIn = z.object({ name: z.string().trim().min(2, 'Please add your name.').max(120), email: z.union([z.literal(''), z.string().trim().email('Please check your email address.').max(160)]).default(''), company: text(120), phone: text(40) });

export async function walkInTo(slug: string, input: unknown): Promise<Done> {
  return guard(async (): Promise<Done> => {
    const e = await todays(slug);
    if (!e) return { ok: false, error: 'That event isn’t today.' };
    const p = walkIn.safeParse(input);
    if (!p.success) return { ok: false, error: p.error.issues[0]!.message };
    // They're already standing here, so a full room is the host's call, not the tablet's.
    const r = await addRegistration(e, { ...p.data, guests: 0, source: 'door', checkIn: true, ignoreLimit: true });
    if (r.status === 'already' && r.id) await sql`UPDATE registrations SET checked_in_at = coalesce(checked_in_at, now()) WHERE id = ${r.id}`;
    await log({ kind: 'event', name: p.data.name, company: p.data.company, phone: p.data.phone, reason: e.title, registration: r.id });
    return { ok: true, name: first(p.data.name) };
  });
}
