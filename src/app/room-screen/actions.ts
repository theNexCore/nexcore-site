'use server';

import { isSuspended } from '@/lib/billing';
import { emailLater, mail } from '@/lib/email';
import { book, getRules, goodTime, lengthText, poolOf, roomName, usedMinutes, whenText } from '@/lib/rooms';
import { sql } from '@/lib/staff/db';
import { tabletRoom } from '@/lib/staff/room-tablet';

export type WallResult = { ok: true; name: string; when: string } | { ok: false; error: string; phone?: boolean; retime?: boolean };
const OFF = 'This tablet needs to be set up again. Please see someone at the front.';

/** Finds members by name or business. Shows first name and last initial only. */
export async function findMember(q: string): Promise<{ id: number; label: string; company: string }[]> {
  if (!(await tabletRoom())) return [];
  const query = String(q).trim().toLowerCase().slice(0, 60);
  if (query.length < 2) return [];
  const like = `%${query.replace(/[%_\\]/g, '\\$&')}%`;
  const rows = await sql<{ id: number; name: string; company: string }>`
    SELECT id, name, company FROM member_accounts WHERE active AND (lower(name) LIKE ${like} OR lower(company) LIKE ${like}) ORDER BY lower(name) LIMIT 6`;
  return rows.map((r) => {
    const parts = r.name.trim().split(/\s+/);
    return { id: r.id, label: `${parts[0]}${parts.length > 1 ? ` ${parts[parts.length - 1]![0]}.` : ''}`, company: r.company };
  });
}

/**
 * Books this tablet's room. Nobody signs in at the wall, so it can only spend
 * free hours, never money, and the member always gets the email about it.
 */
export async function bookHere(memberId: number, starts: number, minutes: number): Promise<WallResult> {
  try {
    const room = await tabletRoom();
    if (!room) return { ok: false, error: OFF };
    const now = Date.now();
    if (!goodTime(starts, minutes) || starts < now - 10 * 60_000 || starts > now + 86_400_000) return { ok: false, error: 'That time has passed. Please pick again.', retime: true };
    if (!Number.isInteger(memberId) || memberId < 1 || memberId > 2_000_000_000) return { ok: false, error: 'We couldn’t find that name.' };
    const [m] = await sql<{ name: string; email: string }>`SELECT name, email FROM member_accounts WHERE id = ${memberId} AND active`;
    if (!m) return { ok: false, error: 'We couldn’t find that name.' };
    if (await isSuspended(memberId)) return { ok: false, error: 'We can’t book this one here. Please see someone at the front.' };
    const r = await book({ room, starts: new Date(starts), minutes, title: '', member: memberId, agreed: 0 });
    if (r.ok) {
      const when = whenText(starts, minutes);
      emailLater(mail.room(r.id, m.email, m.name, roomName(room), when, ''));
      return { ok: true, name: m.name.trim().split(/\s+/)[0]!, when };
    }
    if (r.why === 'taken') return { ok: false, error: 'Someone just took that time. Please pick another.', retime: true };
    if (r.why === 'member') return { ok: false, error: 'We can’t book this one here. Please see someone at the front.' };
    const pool = await poolOf(memberId);
    const left = pool ? Math.max(0, (await getRules()).plans[pool.plan].hours * 60 - (await usedMinutes(pool.owner, new Date(starts)))) : 0;
    return { ok: false, phone: true, error: left ? `You have ${lengthText(left)} of free time left this month. Pick a shorter time, or book the longer one on your phone.` : 'You don’t have free time left this month. You can book and pay on your phone.' };
  } catch (e) {
    console.error('[room screen]', e instanceof Error ? e.message : e);
    return { ok: false, error: 'That didn’t go through. Please try once more.' };
  }
}
