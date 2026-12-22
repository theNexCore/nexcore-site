import 'server-only';
import { officeDay, type Office } from '@/data/coworking';
import { validateBookingDate } from './booking-rules';
import { getOffices } from './offices';
import { clearHolds, dayBounds, getRules, HOLD_MINUTES, MAX_DAYS, poolOf } from './rooms';
import { sql, withLock } from './staff/db';
import { today } from './ticker';

/** Private offices by the day. They share the bookings table with the rooms, so nothing can be booked twice. */
export async function openOffices(day: string): Promise<Pick<Office, 'id' | 'name' | 'photos' | 'desc'>[]> {
  await clearHolds();
  const { from, to } = await dayBounds(day);
  const [all, taken] = await Promise.all([getOffices(), sql<{ room: string }>`SELECT DISTINCT room FROM room_bookings WHERE canceled_at IS NULL AND starts < ${new Date(to)} AND ends > ${new Date(from)}`]);
  const gone = new Set(taken.map((t) => t.room));
  return all.filter((o) => o.available && !gone.has(o.id)).map(({ id, name, photos, desc }) => ({ id, name, photos, desc }));
}

/** Coworking members pay the member price; Virtual members and guests pay the full one. Cents. */
export async function officePrice(member: number | null): Promise<number | null> {
  if (!member) return officeDay.rate * 100;
  const pool = await poolOf(member);
  return pool ? ((await getRules()).plans[pool.plan].memberRate ? officeDay.member : officeDay.rate) * 100 : null;
}

export const OFFICE_NO = {
  office: 'Pick an office.', day: 'Pick a day we’re open.', taken: 'Someone just took that office. Pick another.',
  price: 'The price changed since you opened this page. Check it, then try again.', member: 'That membership isn’t active.',
} as const;

export async function bookOffice(b: {
  office: string; day: string; member: number | null; guest?: string; byStaff?: number; free?: boolean; agreed?: number;
  hold?: { email: string; phone: string; tokenHash: string };
}): Promise<{ ok: true; id: number; charge: number; starts: Date } | { ok: false; why: keyof typeof OFFICE_NO }> {
  const first = today();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(b.day) || Number.isNaN(Date.parse(b.day)) || new Date(b.day).toISOString().slice(0, 10) !== b.day || b.day < first || Date.parse(b.day) - Date.parse(first) >= MAX_DAYS * 86_400_000) return { ok: false, why: 'day' };
  // Guests can only get in while the front door is staffed. Members have their own access.
  if (b.hold && guestDay(b.day)) return { ok: false, why: 'day' };
  if (!(await getOffices()).some((o) => o.id === b.office && o.available)) return { ok: false, why: 'office' };
  const full = await officePrice(b.member);
  if (full === null) return { ok: false, why: 'member' };
  const charge = b.free ? 0 : full;
  if (b.agreed !== undefined && b.agreed !== charge) return { ok: false, why: 'price' };
  const { from, to } = await dayBounds(b.day);
  try {
    return await withLock(`office:${b.office}`, async (tx) => {
      await clearHolds(tx);
      const [row] = await tx<{ id: number }>`
        INSERT INTO room_bookings (room, member_id, guest, starts, ends, booked_until, rate, charge, billing, by_staff, email, phone, token_hash, hold_until)
        VALUES (${b.office}, ${b.member}, ${b.guest ?? ''}, ${new Date(from)}, ${new Date(to)}, ${new Date(to)}, ${charge}, ${charge}, ${b.hold ? 'hold' : charge ? 'owed' : 'none'}, ${b.byStaff ?? null},
                ${b.hold?.email ?? ''}, ${b.hold?.phone ?? ''}, ${b.hold?.tokenHash ?? null}, CASE WHEN ${Boolean(b.hold)} THEN now() + ${`${HOLD_MINUTES} minutes`}::interval END) RETURNING id`;
      return { ok: true, id: row!.id, charge, starts: new Date(from) } as const;
    });
  } catch (e) {
    if ((e as { code?: string }).code === '23P01') return { ok: false, why: 'taken' };
    throw e;
  }
}

/** Why a guest can't have that day, or null when they can. */
export const guestDay = (day: string) => validateBookingDate(day);
