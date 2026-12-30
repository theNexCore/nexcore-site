import 'server-only';
import { getEvents } from './events-server';
import { isPass, isRoom, roomName } from './rooms';
import { sql, withLock } from './staff/db';

export const KINDS = { 'event-center': 'Event Center', tour: 'Tour', onboarding: 'Onboarding' } as const;
export type Kind = keyof typeof KINDS;
export const isKind = (v: unknown): v is Kind => typeof v === 'string' && Object.hasOwn(KINDS, v);
/** Jim, August 3, 2026: up to two tours at the same time. */
const MAX_TOURS = 2;

export interface Item { key: string; id: number; type: 'appointment' | 'room' | 'event'; what: string; who: string; detail: string; a: string; b: string; day: string; sort: string; href?: string }

const local = (d: string) => `to_char(${d} AT TIME ZONE 'America/Chicago', 'YYYY-MM-DD"T"HH24:MI')`;
export const clockOf = (ts: string) => {
  const [h, m] = [Number(ts.slice(11, 13)), ts.slice(14, 16)];
  return `${h % 12 || 12}:${m} ${h < 12 ? 'AM' : 'PM'}`;
};
const nextDay = (d: string) => new Date(Date.parse(`${d}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);

/** Everything on the books from one day up to, not including, another: every kind, in one list. */
export async function calendar(from: string, to: string): Promise<Item[]> {
  const span = `starts < ($2::date)::timestamp AT TIME ZONE 'America/Chicago' AND ends > ($1::date)::timestamp AT TIME ZONE 'America/Chicago'`;
  const [apps, rooms, { all }] = await Promise.all([
    sql.raw<{ id: number; kind: Kind; name: string; detail: string; a: string; b: string }>(
      `SELECT id, kind, name, concat_ws(', ', nullif(phone, ''), nullif(email, ''), nullif(note, '')) AS detail, ${local('starts')} AS a, ${local('ends')} AS b FROM appointments WHERE canceled_at IS NULL AND ${span}`, [from, to]),
    sql.raw<{ id: number; room: string; who: string; title: string; a: string; b: string }>(
      `SELECT b.id, b.room, coalesce(m.name, b.guest) AS who, b.title, ${local('b.starts')} AS a, ${local('b.ends')} AS b FROM room_bookings b LEFT JOIN member_accounts m ON m.id = b.member_id
       WHERE b.canceled_at IS NULL AND (b.billing <> 'hold' OR b.hold_until > now()) AND ${span.replace('starts', 'b.starts').replace('ends', 'b.ends')}`, [from, to]),
    getEvents(),
  ]);
  const out: Item[] = [];
  /** One line on each day it touches. */
  const put = (x: Omit<Item, 'day' | 'sort' | 'a' | 'b' | 'key'>, a: string, b: string, allDay = false) => {
    for (let d = a.slice(0, 10) < from ? from : a.slice(0, 10); d < to && `${d}T00:00` < b; d = nextDay(d)) {
      const start = a.slice(0, 10) < d ? '' : a;
      const end = b > `${nextDay(d)}T00:00` ? '' : b;
      out.push({ ...x, key: `${x.type}${x.id}-${x.what}-${d}-${a}`, day: d, sort: start || d, a: allDay || (!start && !end) ? 'All day' : start ? clockOf(start) : `Until ${clockOf(end)}`, b: allDay || !start ? '' : end ? clockOf(end) : 'midnight' });
    }
  };
  for (const x of apps) put({ id: x.id, type: 'appointment', what: KINDS[x.kind], who: x.name, detail: x.detail }, x.a, x.b);
  for (const x of rooms) put({ id: x.id, type: 'room', what: roomName(x.room), who: x.who, detail: x.title, href: `/staff/rooms?day=${x.a.slice(0, 10)}` }, x.a, x.b, !isRoom(x.room) || isPass(x.room));
  for (const e of all) if (e.startTS < `${to}T00:00` && e.endTS > `${from}T00:00` && e.locationType === 'nexcore') put({ id: 0, type: 'event', what: 'Event', who: e.title, detail: '', href: `/events/${e.slug}` }, e.startTS, e.endTS);
  return out.sort((x, y) => x.day.localeCompare(y.day) || x.sort.localeCompare(y.sort) || x.what.localeCompare(y.what));
}

export interface NewAppointment { kind: Kind; name: string; email: string; phone: string; note: string; member: number | null; submission: number | null; day: string; start: string; endDay: string; end: string; staff: number; /** They saw the public event at that time and it's in another room. */ sure: boolean }
export type Booked = { ok: true; id: number; starts: Date; ends: Date } | { ok: false; error: string; ask?: boolean };

export async function addAppointment(n: NewAppointment): Promise<Booked> {
  const a = `${n.day}T${n.start}`;
  const b = `${n.endDay}T${n.end}`;
  if (b <= a) return { ok: false, error: 'It has to end after it starts.' };
  if (n.kind === 'event-center' && !n.sure) {
    const clash = (await getEvents()).all.find((e) => e.locationType === 'nexcore' && e.startTS < b && e.endTS > a);
    if (clash) return { ok: false, ask: true, error: `${clash.title} is at NexCore then, ${clash.timeRange}. If it’s in another room, tick the box below and book again.` };
  }
  try {
    return await withLock(`appointments:${n.kind}`, async (tx): Promise<Booked> => {
      const [t] = await tx<{ a: Date; b: Date }>`SELECT (${`${n.day} ${n.start}`}::timestamp) AT TIME ZONE 'America/Chicago' AS a, (${`${n.endDay} ${n.end}`}::timestamp) AT TIME ZONE 'America/Chicago' AS b`;
      if (n.kind === 'tour') {
        const [c] = await tx<{ n: number }>`SELECT count(*)::int AS n FROM appointments WHERE kind = 'tour' AND canceled_at IS NULL AND starts < ${t!.b} AND ends > ${t!.a}`;
        if (c!.n >= MAX_TOURS) return { ok: false, error: 'There are already two tours then. Pick another time.' };
      }
      const [r] = await tx<{ id: number }>`
        INSERT INTO appointments (kind, name, email, phone, note, member_id, submission_id, starts, ends, by_staff)
        VALUES (${n.kind}, ${n.name}, ${n.email}, ${n.phone}, ${n.note}, ${n.member}, ${n.submission}, ${t!.a}, ${t!.b}, ${n.staff}) RETURNING id`;
      return { ok: true, id: r!.id, starts: t!.a, ends: t!.b };
    });
  } catch (e) {
    if ((e as { code?: string }).code === '23P01') return { ok: false, error: 'The Event Center is already booked then.' };
    throw e;
  }
}
