import 'server-only';
import { spaces } from '@/data/coworking';
import { sql, withLock, type Sql } from './staff/db';

/** The four rooms members can book. */
export const ROOM_IDS = ['west-conference', 'east-conference', 'war-room', 'studio'] as const;
export type RoomId = (typeof ROOM_IDS)[number];
export const isRoom = (v: unknown): v is RoomId => ROOM_IDS.includes(v as RoomId);
export const roomOf = (id: string) => spaces.find((s) => s.id === id)!;
export const roomName = (id: string) => spaces.find((s) => s.id === id)?.name ?? id;

export const PLANS = { virtual: 'Virtual Membership', nexcore: 'NexCore Membership', founding: 'Founding Member' } as const;
export type PlanId = keyof typeof PLANS;

export interface Rules {
  /** Free hours a month, and whether extra time is at the member rate. */
  plans: Record<PlanId, { hours: number; memberRate: boolean }>;
  /** Rooms the free hours can be used on. */
  counts: RoomId[];
}

/** From the memberships page: six conference room hours and member pricing come with the NexCore and Founding memberships. */
export const DEFAULT_RULES: Rules = {
  plans: { virtual: { hours: 0, memberRate: false }, nexcore: { hours: 6, memberRate: true }, founding: { hours: 6, memberRate: true } },
  counts: ['west-conference', 'east-conference', 'war-room'],
};

export async function getRules(q: Sql = sql): Promise<Rules> {
  const [r] = await q<{ value: Rules }>`SELECT value FROM settings WHERE key = 'rooms'`;
  return r?.value ?? DEFAULT_RULES;
}

export const MAX_DAYS = 90;
export const MAX_MINUTES = 12 * 60;

export interface Slot { room: string; starts: number; ends: number }

/** Midnight to midnight in St. Louis, as real times. Handles the two days a year that aren't 24 hours. */
export async function dayBounds(day: string) {
  const [r] = await sql<{ a: Date; b: Date }>`SELECT (${day}::date)::timestamp AT TIME ZONE 'America/Chicago' AS a, (${day}::date + 1)::timestamp AT TIME ZONE 'America/Chicago' AS b`;
  return { from: r!.a.getTime(), to: r!.b.getTime() };
}

/** What's taken that day. Times only: members never see who booked. */
export async function takenOn(day: string): Promise<Slot[]> {
  const { from, to } = await dayBounds(day);
  const rows = await sql<{ room: string; starts: Date; ends: Date }>`SELECT room, starts, ends FROM room_bookings WHERE canceled_at IS NULL AND starts < ${new Date(to)} AND ends > ${new Date(from)} ORDER BY starts`;
  return rows.map((r) => ({ room: r.room, starts: r.starts.getTime(), ends: r.ends.getTime() }));
}

/** Free minutes already used by bookings that start in the same St. Louis month as `when`. */
export async function usedMinutes(member: number, when: Date, q: Sql = sql): Promise<number> {
  const [r] = await q<{ n: number }>`
    SELECT coalesce(sum(included_min), 0)::int AS n FROM room_bookings WHERE member_id = ${member} AND canceled_at IS NULL
      AND date_trunc('month', starts AT TIME ZONE 'America/Chicago') = date_trunc('month', ${when}::timestamptz AT TIME ZONE 'America/Chicago')`;
  return r!.n;
}

/** Cost of a booking: free hours first, then the hourly rate for the rest. Cents. */
export function price(room: RoomId, minutes: number, plan: PlanId | null, used: number, rules: Rules) {
  const s = roomOf(room);
  const p = plan ? rules.plans[plan] : null;
  const free = p && rules.counts.includes(room) ? Math.min(minutes, Math.max(0, p.hours * 60 - used)) : 0;
  const rate = (p?.memberRate && s.member !== null ? s.member : s.rate) * 100;
  return { free, rate, charge: Math.round(((minutes - free) / 60) * rate) };
}

export interface NewBooking { room: RoomId; starts: Date; minutes: number; title: string; member: number | null; guest?: string; byStaff?: number; free?: boolean; agreed?: number }

/** `price` means the cost changed since they saw it, so they get to look again first. */
export async function book(b: NewBooking): Promise<{ ok: true; id: number; charge: number } | { ok: false; why: 'taken' | 'price' | 'member' }> {
  const ends = new Date(b.starts.getTime() + b.minutes * 60_000);
  try {
    // One at a time per member, so two phones can't both spend the last free hour.
    return await withLock(b.member ? `rooms:${b.member}` : 'rooms:guest', async (tx) => {
      const [m] = b.member ? await tx<{ plan: PlanId }>`SELECT plan FROM member_accounts WHERE id = ${b.member} AND active` : [];
      if (b.member && !m) return { ok: false, why: 'member' } as const;
      const c = b.free ? { free: 0, rate: 0, charge: 0 } : price(b.room, b.minutes, m?.plan ?? null, b.member ? await usedMinutes(b.member, b.starts, tx) : 0, await getRules(tx));
      if (b.agreed !== undefined && b.agreed !== c.charge) return { ok: false, why: 'price' } as const;
      const [row] = await tx<{ id: number }>`
        INSERT INTO room_bookings (room, member_id, guest, title, starts, ends, included_min, rate, charge, billing, by_staff)
        VALUES (${b.room}, ${b.member}, ${b.guest ?? ''}, ${b.title}, ${b.starts}, ${ends}, ${c.free}, ${c.rate}, ${c.charge}, ${c.charge ? 'owed' : 'none'}, ${b.byStaff ?? null}) RETURNING id`;
      return { ok: true, id: row!.id, charge: c.charge } as const;
    });
  } catch (e) {
    if ((e as { code?: string }).code === '23P01') return { ok: false, why: 'taken' };
    throw e;
  }
}
