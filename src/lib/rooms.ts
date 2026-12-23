import 'server-only';
import { offices, spaces } from '@/data/coworking';
import { sql, withLock, type Sql } from './staff/db';

/** The four rooms members can book. */
export const ROOM_IDS = ['west-conference', 'east-conference', 'war-room', 'studio'] as const;
export type RoomId = (typeof ROOM_IDS)[number];
export const isRoom = (v: unknown): v is RoomId => ROOM_IDS.includes(v as RoomId);
export const roomOf = (id: string) => spaces.find((s) => s.id === id)!;
/** Day passes share the bookings table. Each gets its own made-up room, so any number fit in a day. */
export const isPass = (room: string) => room.startsWith('day-pass:');
export const roomName = (id: string) => isPass(id) ? 'Day pass' : spaces.find((s) => s.id === id)?.name ?? offices.find((o) => o.id === id)?.name ?? id;

export const PLANS = { virtual: 'Virtual Membership', nexcore: 'NexCore Membership', founding: 'Founding Member', nonprofit: 'Nonprofit Membership', office: 'Office Member', addon: 'Add-on Member', elevate: 'Elevate Member', ignite: 'Ignite Member', access: 'Building Access', staff: 'Staff Member' } as const;
export type PlanId = keyof typeof PLANS;

export interface Rules {
  /** Free hours a month, and whether extra time is at the member rate. */
  plans: Record<PlanId, { hours: number; memberRate: boolean }>;
  /** Rooms the free hours can be used on. */
  counts: RoomId[];
}

/**
 * Jim, December 22, 2026: NexCore members get 6 hours a month and offices 10.
 * Add-on members get none of their own and share the main member's. Unused time
 * is gone at the end of the month.
 */
export const DEFAULT_RULES: Rules = {
  plans: { virtual: { hours: 0, memberRate: false }, nexcore: { hours: 6, memberRate: true }, founding: { hours: 6, memberRate: true }, nonprofit: { hours: 6, memberRate: true }, office: { hours: 10, memberRate: true }, addon: { hours: 0, memberRate: true }, elevate: { hours: 6, memberRate: true }, ignite: { hours: 6, memberRate: true }, access: { hours: 0, memberRate: false }, staff: { hours: 6, memberRate: true } },
  counts: [...ROOM_IDS],
};

export async function getRules(q: Sql = sql): Promise<Rules> {
  const [r] = await q<{ value: Rules }>`SELECT value FROM settings WHERE key = 'rooms'`;
  // Saved rules may be older than a plan added since.
  return r ? { counts: r.value.counts, plans: { ...DEFAULT_RULES.plans, ...r.value.plans } } : DEFAULT_RULES;
}

/** Everyone is billed in 5-minute steps; guests book an hour or more. */
export const STEP = 5;
export const GUEST_MIN = 60;
export const HOLD_MINUTES = 15;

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
  await clearHolds();
  const { from, to } = await dayBounds(day);
  const rows = await sql<{ room: string; starts: Date; ends: Date }>`SELECT room, starts, ends FROM room_bookings WHERE canceled_at IS NULL AND starts < ${new Date(to)} AND ends > ${new Date(from)} ORDER BY starts`;
  return rows.map((r) => ({ room: r.room, starts: r.starts.getTime(), ends: r.ends.getTime() }));
}

/** A guest who never paid gives the time back. */
export async function clearHolds(q: Sql = sql) {
  await q`UPDATE room_bookings SET canceled_at = now() WHERE billing = 'hold' AND canceled_at IS NULL AND hold_until < now()`;
}

export interface Pool { owner: number; plan: PlanId }

/** Whose hours a member uses: their own, or the main member's if they're an add-on. */
export async function poolOf(member: number, q: Sql = sql): Promise<Pool | null> {
  const [m] = await q<Pool>`
    SELECT coalesce(o.id, m.id) AS owner, coalesce(o.plan, m.plan) AS plan FROM member_accounts m
    LEFT JOIN member_accounts o ON o.id = m.under AND m.plan = 'addon' WHERE m.id = ${member} AND m.active AND (o.id IS NULL OR o.active)`;
  return m ?? null;
}

/** Free minutes the whole pool has used in the St. Louis month `when` falls in. */
export async function usedMinutes(owner: number, when: Date, q: Sql = sql): Promise<number> {
  const [r] = await q<{ n: number }>`
    SELECT coalesce(sum(b.included_min), 0)::int AS n FROM room_bookings b JOIN member_accounts m ON m.id = b.member_id
    WHERE (m.id = ${owner} OR (m.under = ${owner} AND m.plan = 'addon')) AND b.canceled_at IS NULL
      AND date_trunc('month', b.starts AT TIME ZONE 'America/Chicago') = date_trunc('month', ${when}::timestamptz AT TIME ZONE 'America/Chicago')`;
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

export interface NewBooking {
  room: RoomId; starts: Date; minutes: number; title: string; member: number | null; guest?: string; byStaff?: number; free?: boolean; agreed?: number;
  /** The page told them it would be charged automatically. */
  auto?: boolean;
  /** A guest paying online: the time is held until they do. */
  hold?: { email: string; phone: string; tokenHash: string };
}

/** `price` means the cost changed since they saw it, so they get to look again first. */
export async function book(b: NewBooking): Promise<{ ok: true; id: number; charge: number } | { ok: false; why: 'taken' | 'price' | 'member' }> {
  const ends = new Date(b.starts.getTime() + b.minutes * 60_000);
  const pool = b.member ? await poolOf(b.member) : null;
  if (b.member && !pool) return { ok: false, why: 'member' };
  try {
    // One at a time per pool, so two phones can't both spend the last free hour.
    return await withLock(pool ? `rooms:${pool.owner}` : 'rooms:guest', async (tx) => {
      await clearHolds(tx);
      const c = b.free ? { free: 0, rate: 0, charge: 0 } : price(b.room, b.minutes, pool?.plan ?? null, pool ? await usedMinutes(pool.owner, b.starts, tx) : 0, await getRules(tx));
      if (b.agreed !== undefined && b.agreed !== c.charge) return { ok: false, why: 'price' } as const;
      const [row] = await tx<{ id: number }>`
        INSERT INTO room_bookings (room, member_id, guest, title, starts, ends, booked_until, included_min, rate, charge, billing, by_staff, email, phone, token_hash, bill_ok, hold_until)
        VALUES (${b.room}, ${b.member}, ${b.guest ?? ''}, ${b.title}, ${b.starts}, ${ends}, ${ends}, ${c.free}, ${c.rate}, ${c.charge}, ${b.hold ? 'hold' : c.charge ? 'owed' : 'none'}, ${b.byStaff ?? null},
                ${b.hold?.email ?? ''}, ${b.hold?.phone ?? ''}, ${b.hold?.tokenHash ?? null}, ${Boolean(b.auto)}, CASE WHEN ${Boolean(b.hold)} THEN now() + ${`${HOLD_MINUTES} minutes`}::interval END) RETURNING id`;
      return { ok: true, id: row!.id, charge: c.charge } as const;
    });
  } catch (e) {
    if ((e as { code?: string }).code === '23P01') return { ok: false, why: 'taken' };
    throw e;
  }
}

/** "1 hour 20 minutes" */
export const lengthText = (m: number) => [Math.floor(m / 60) ? `${Math.floor(m / 60)} ${m < 120 ? 'hour' : 'hours'}` : '', m % 60 ? `${m % 60} minutes` : ''].filter(Boolean).join(' ');

/** A start on a 5-minute mark and a length in 5-minute steps. */
export const goodTime = (starts: number, minutes: number, min = STEP) => Number.isInteger(starts) && starts > 0 && starts % (STEP * 60_000) === 0 && Number.isInteger(minutes) && minutes % STEP === 0 && minutes >= min && minutes <= MAX_MINUTES;

/** "Friday, December 25, 10:00 AM to 11:00 AM" */
export function whenText(starts: number, minutes: number) {
  const at = (t: number, o: Intl.DateTimeFormatOptions) => new Date(t).toLocaleString('en-US', { timeZone: 'America/Chicago', ...o });
  // Offices are rented by the day. 23 hours covers the short day in March.
  if (minutes >= 23 * 60) return `${at(starts, { weekday: 'long', month: 'long', day: 'numeric' })}, all day`;
  const clock = (t: number) => at(t, { hour: 'numeric', minute: '2-digit' });
  return `${at(starts, { weekday: 'long', month: 'long', day: 'numeric' })}, ${clock(starts)} to ${clock(starts + minutes * 60_000)}`;
}

/** Time used, rounded up to the next 5 minutes and never more than was booked. */
export const roundUp = (ms: number, booked: number) => Math.min(booked, Math.max(STEP, Math.ceil(ms / 60_000 / STEP) * STEP));

/**
 * They left. The rest of the time goes back: to the room, to their free hours,
 * and off the charge. Free hours are used first, so paid time comes off first.
 */
export async function leaveRoom(id: number, member: number | null): Promise<{ used: number; charge: number } | null> {
  const [b] = await sql<{ member_id: number | null }>`SELECT member_id FROM room_bookings WHERE id = ${id}`;
  if (!b || (member !== null && b.member_id !== member)) return null;
  const pool = b.member_id ? await poolOf(b.member_id) : null;
  return withLock(pool ? `rooms:${pool.owner}` : 'rooms:guest', async (tx) => {
    const [r] = await tx<{ starts: Date; ends: Date; included_min: number; rate: number; charge: number; billing: string; now: Date }>`
      SELECT starts, ends, included_min, rate, charge, billing, now() AS now FROM room_bookings WHERE id = ${id} AND room = ANY(${[...ROOM_IDS]}) AND canceled_at IS NULL AND left_at IS NULL AND starts <= now() AND ends > now()`;
    if (!r) return null;
    const used = roundUp(r.now.getTime() - r.starts.getTime(), (r.ends.getTime() - r.starts.getTime()) / 60_000);
    const free = Math.min(used, r.included_min);
    // Money already collected stays put; a refund is a person's decision.
    const settled = r.billing !== 'owed';
    const charge = settled ? r.charge : Math.round(((used - free) / 60) * r.rate);
    await tx`UPDATE room_bookings SET left_at = now(), ends = starts + make_interval(mins => ${used}), included_min = ${free}, charge = ${charge}, billing = ${settled ? r.billing : charge ? 'owed' : 'none'} WHERE id = ${id}`;
    return { used, charge };
  });
}
