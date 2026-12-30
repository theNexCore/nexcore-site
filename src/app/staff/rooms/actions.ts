'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { book, getRules, goodTime, isRoom, leaveRoom, ROOM_IDS, type Rules } from '@/lib/rooms';
import { bookOffice, moveOffice, OFFICE_NO } from '@/lib/office-days';
import { endSession, requireOwner, requireStaff } from '@/lib/staff/auth';
import { sql } from '@/lib/staff/db';
import { startRoomTablet } from '@/lib/staff/room-tablet';

const idOf = (f: FormData) => z.coerce.number().int().positive().max(2_000_000_000).parse(f.get('id'));
const fresh = () => { revalidatePath('/staff', 'layout'); revalidatePath('/member', 'layout'); };

export async function staffBook(_: { error: string; at: number } | undefined, f: FormData): Promise<{ error: string; at: number } | undefined> {
  const me = await requireStaff();
  const no = (error: string) => ({ error, at: Date.now() });
  const room = f.get('room');
  const starts = Number(f.get('starts'));
  const minutes = Number(f.get('minutes'));
  if (!isRoom(room) || !goodTime(starts, minutes)) return no('Pick a room, a time and a length.');
  const who = String(f.get('member') ?? '');
  const guest = String(f.get('guest') ?? '').trim().slice(0, 120);
  const member = /^\d{1,9}$/.test(who) ? Number(who) : null;
  if (!member && !guest) return no('Say who it’s for.');
  const r = await book({ room, starts: new Date(starts), minutes, title: String(f.get('title') ?? '').trim().slice(0, 100), member, guest: member ? '' : guest, byStaff: me.id, free: f.get('free') === 'on' });
  fresh();
  if (!r.ok) return no(r.why === 'taken' ? 'That time is taken.' : 'That member’s login is turned off.');
  return undefined;
}

export async function staffBookOffice(_: { error: string; at: number } | undefined, f: FormData): Promise<{ error: string; at: number } | undefined> {
  const me = await requireStaff();
  const no = (error: string) => ({ error, at: Date.now() });
  const who = String(f.get('member') ?? '');
  const guest = String(f.get('guest') ?? '').trim().slice(0, 120);
  const member = /^\d{1,9}$/.test(who) ? Number(who) : null;
  if (!member && !guest) return no('Say who it’s for.');
  const r = await bookOffice({ day: String(f.get('day') ?? ''), member, guest: member ? '' : guest, byStaff: me.id, free: f.get('free') === 'on' });
  fresh();
  return r.ok ? undefined : no(OFFICE_NO[r.why]);
}

export async function switchOffice(f: FormData) {
  await requireStaff();
  await moveOffice(idOf(f), String(f.get('office') ?? ''));
  fresh();
}

export async function cancelBooking(f: FormData) {
  const me = await requireStaff();
  // Money already collected shows under "To refund", so giving it back is a decision someone makes.
  await sql`UPDATE room_bookings SET canceled_at = now(), canceled_by = ${me.id}, billing = CASE WHEN billing = 'owed' THEN 'waived' ELSE billing END WHERE id = ${idOf(f)} AND canceled_at IS NULL`;
  fresh();
}

export async function staffLeave(f: FormData) {
  await requireStaff();
  await leaveRoom(idOf(f), null);
  fresh();
}

export async function setBilling(f: FormData) {
  await requireStaff();
  const to = z.enum(['owed', 'charged', 'waived', 'refunded']).parse(f.get('to'));
  if (to === 'refunded') await sql`UPDATE room_bookings SET billing = 'waived' WHERE id = ${idOf(f)} AND (billing = 'refund' OR (billing IN ('charged', 'billed') AND canceled_at IS NOT NULL))`;
  else await sql`UPDATE room_bookings SET billing = ${to} WHERE id = ${idOf(f)} AND charge > 0 AND billing IN ('owed', 'charged', 'waived')`;
  fresh();
}

export async function setAutoBill(f: FormData) {
  const me = await requireOwner();
  await sql`INSERT INTO settings (key, value, updated_by) VALUES ('auto_bill', ${JSON.stringify({ on: f.get('on') === 'yes' })}::jsonb, ${me.id}) ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_by = excluded.updated_by, updated_at = now()`;
  fresh();
}

export async function saveRules(f: FormData) {
  const me = await requireOwner();
  const value: Rules = { plans: (await getRules()).plans, counts: ROOM_IDS.filter((r) => f.get(`counts-${r}`) === 'on') };
  await sql`INSERT INTO settings (key, value, updated_by) VALUES ('rooms', ${JSON.stringify(value)}::jsonb, ${me.id}) ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_by = excluded.updated_by, updated_at = now()`;
  fresh();
}

export async function useAsRoomTablet(f: FormData) {
  const me = await requireStaff();
  const room = f.get('room');
  if (!isRoom(room)) redirect('/staff/rooms');
  await startRoomTablet(room, me.id);
  // It hangs on a wall where anyone can touch it, so staff are signed out of it.
  await endSession();
  redirect('/room-screen');
}

export async function turnOffRoomTablet(f: FormData) {
  await requireStaff();
  await sql`DELETE FROM kiosks WHERE id = ${idOf(f)} AND room IS NOT NULL`;
  fresh();
}
