import 'server-only';
import { randomUUID } from 'node:crypto';
import { officeDay, type Office } from '@/data/coworking';
import { dayPass } from '@/data/memberships';
import { validateBookingDate } from './booking-rules';
import { getOffices } from './offices';
import { clearHolds, dayBounds, getRules, HOLD_MINUTES, MAX_DAYS, poolOf, ROOM_IDS } from './rooms';
import { sql, withLock, type Sql } from './staff/db';
import { today } from './ticker';

/** What customers see. Staff pick the office when the person comes in (Jim, December 22, 2026). */
export const OFFICE_DAY = 'Private office for the day';
export const OFFICE_SETUP = 'When you come in, we’ll set you up in the office that works best for you.';

/** Private offices by the day. One is set aside for each booking and staff can switch it. They share the bookings table with the rooms, so nothing can be booked twice. */
export async function openOffices(day: string, q: Sql = sql): Promise<Pick<Office, 'id' | 'name'>[]> {
  await clearHolds(q);
  const { from, to } = await dayBounds(day);
  const [all, taken] = await Promise.all([getOffices(), q<{ room: string }>`SELECT DISTINCT room FROM room_bookings WHERE canceled_at IS NULL AND starts < ${new Date(to)} AND ends > ${new Date(from)}`]);
  const gone = new Set(taken.map((t) => t.room));
  return all.filter((o) => o.available && !gone.has(o.id)).map(({ id, name }) => ({ id, name }));
}

/** Coworking members pay the member price; Virtual members and guests pay the full one. Cents. */
export async function officePrice(member: number | null): Promise<number | null> {
  if (!member) return officeDay.rate * 100;
  const pool = await poolOf(member);
  return pool ? ((await getRules()).plans[pool.plan].memberRate ? officeDay.member : officeDay.rate) * 100 : null;
}

export const OFFICE_NO = {
  full: 'No offices are open that day. Try another one.', day: 'Pick a day we’re open.', taken: 'That office is taken that day.',
  price: 'The price changed since you opened this page. Check it, then try again.', member: 'That membership isn’t active.',
} as const;

export async function bookOffice(b: {
  day: string; member: number | null; guest?: string; byStaff?: number; free?: boolean; agreed?: number; auto?: boolean;
  hold?: { email: string; phone: string; tokenHash: string };
}): Promise<{ ok: true; id: number; charge: number; starts: Date } | { ok: false; why: keyof typeof OFFICE_NO }> {
  const first = today();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(b.day) || Number.isNaN(Date.parse(b.day)) || new Date(b.day).toISOString().slice(0, 10) !== b.day || b.day < first || Date.parse(b.day) - Date.parse(first) >= MAX_DAYS * 86_400_000) return { ok: false, why: 'day' };
  // Guests can only get in while the front door is staffed. Members have their own access.
  // Virtual members don't, so they're the same as guests here.
  const virtual = b.member && !b.byStaff ? (await poolOf(b.member))?.plan === 'virtual' : false;
  if ((b.hold || virtual) && guestDay(b.day)) return { ok: false, why: 'day' };
  const full = await officePrice(b.member);
  if (full === null) return { ok: false, why: 'member' };
  const charge = b.free ? 0 : full;
  if (b.agreed !== undefined && b.agreed !== charge) return { ok: false, why: 'price' };
  const { from, to } = await dayBounds(b.day);
  try {
    // One at a time, so two people can't be given the last office.
    return await withLock('office-day', async (tx) => {
      const [office] = await openOffices(b.day, tx);
      if (!office) return { ok: false, why: 'full' } as const;
      const [row] = await tx<{ id: number }>`
        INSERT INTO room_bookings (room, member_id, guest, starts, ends, booked_until, rate, charge, billing, by_staff, email, phone, token_hash, bill_ok, hold_until)
        VALUES (${office.id}, ${b.member}, ${b.guest ?? ''}, ${new Date(from)}, ${new Date(to)}, ${new Date(to)}, ${charge}, ${charge}, ${b.hold ? 'hold' : charge ? 'owed' : 'none'}, ${b.byStaff ?? null},
                ${b.hold?.email ?? ''}, ${b.hold?.phone ?? ''}, ${b.hold?.tokenHash ?? null}, ${Boolean(b.auto)}, CASE WHEN ${Boolean(b.hold)} THEN now() + ${`${HOLD_MINUTES} minutes`}::interval END) RETURNING id`;
      return { ok: true, id: row!.id, charge, starts: new Date(from) } as const;
    });
  } catch (e) {
    if ((e as { code?: string }).code === '23P01') return { ok: false, why: 'taken' };
    throw e;
  }
}

/** Why a guest can't have that day, or null when they can. */
export const guestDay = (day: string) => validateBookingDate(day);

/** Staff switching someone to another open office. */
export async function moveOffice(id: number, office: string): Promise<boolean> {
  if (!(await getOffices()).some((o) => o.id === office && o.available)) return false;
  try {
    const [r] = await sql`UPDATE room_bookings SET room = ${office} WHERE id = ${id} AND NOT room = ANY(${[...ROOM_IDS]}) AND room NOT LIKE 'day-pass:%' AND canceled_at IS NULL RETURNING id`;
    return Boolean(r);
  } catch (e) {
    if ((e as { code?: string }).code === '23P01') return false;
    throw e;
  }
}

/** Holds a day pass while they pay. Null when we aren't open that day. */
export async function bookPass(b: { day: string; guest: string; email: string; phone: string; tokenHash: string }): Promise<{ id: number; charge: number } | null> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(b.day) || guestDay(b.day)) return null;
  const { from, to } = await dayBounds(b.day);
  const charge = dayPass.price * 100;
  const [r] = await sql<{ id: number }>`
    INSERT INTO room_bookings (room, guest, starts, ends, booked_until, rate, charge, billing, email, phone, token_hash, hold_until)
    VALUES (${`day-pass:${randomUUID()}`}, ${b.guest}, ${new Date(from)}, ${new Date(to)}, ${new Date(to)}, ${charge}, ${charge}, 'hold', ${b.email}, ${b.phone}, ${b.tokenHash}, now() + ${`${HOLD_MINUTES} minutes`}::interval) RETURNING id`;
  return { id: r!.id, charge };
}
