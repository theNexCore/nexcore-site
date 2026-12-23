import 'server-only';
import { members } from '@/data/members';
import { crm } from './crm';
import { sql } from './staff/db';

/** Coworking members who haven't come in for this many days are at risk of leaving (Jim, December 22, 2026). */
export const COLD_DAYS = 14;

export interface ColdMember { slug: string; name: string; company: string; email: string; /** Null when they've never checked in. */ last: string | null; days: number }

/**
 * Who hasn't been in. Counts a front-door check-in or a room they used. Nobody
 * is counted from before check-in began, so the list doesn't start with everyone.
 */
export async function coldMembers(): Promise<ColdMember[]> {
  const [visits, rooms, [start]] = await Promise.all([
    sql<{ slug: string; at: Date }>`SELECT member_slug AS slug, max(at) AS at FROM visits WHERE member_slug IS NOT NULL GROUP BY 1`,
    sql<{ email: string; plan: string; joined: Date; at: Date | null }>`
      SELECT lower(m.email) AS email, m.plan, m.created_at AS joined, max(b.starts) FILTER (WHERE b.canceled_at IS NULL AND b.starts <= now()) AS at
      FROM member_accounts m LEFT JOIN room_bookings b ON b.member_id = m.id WHERE m.active GROUP BY m.id`,
    sql<{ at: Date | null }>`SELECT min(at) AS at FROM visits`,
  ]);
  if (!start?.at) return [];
  const came = new Map(visits.map((v) => [v.slug, v.at.getTime()]));
  return members.filter((m) => m.tier !== 'Team').flatMap((m) => {
    const emails = [m.contact.email, m.company.email].map((e) => e.trim().toLowerCase()).filter(Boolean);
    const logins = rooms.filter((r) => emails.includes(r.email));
    // Virtual members aren't expected to come in, and staff and people with building access only aren't at risk of leaving.
    if (logins.length && logins.every((l) => ['virtual', 'staff', 'access'].includes(l.plan))) return [];
    const last = Math.max(came.get(m.slug) ?? 0, ...logins.map((l) => l.at?.getTime() ?? 0));
    const days = Math.floor((Date.now() - Math.max(last, start.at!.getTime(), ...logins.map((l) => l.joined.getTime()))) / 86_400_000);
    if (days < COLD_DAYS) return [];
    return [{ slug: m.slug, name: `${m.firstName} ${m.lastName}`.trim() || m.business, company: m.business, email: emails[0] ?? '', last: last ? new Date(last).toISOString() : null, days }];
  }).sort((a, b) => b.days - a.days);
}

/** Tells the CRM when the list changes. The CRM pops up new names and clears people who came back. */
export async function sendCold(token: string): Promise<number> {
  const list = await coldMembers();
  const key = JSON.stringify(list.map((m) => [m.slug, m.last]).sort());
  const [was] = await sql<{ value: { key: string } }>`SELECT value FROM settings WHERE key = 'cold_sent'`;
  if (was?.value.key === key || (!was && !list.length)) return 0;
  await crm(token, 'cold', { members: list });
  await sql`INSERT INTO settings (key, value) VALUES ('cold_sent', ${JSON.stringify({ key })}::jsonb) ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = now()`;
  return list.length;
}
