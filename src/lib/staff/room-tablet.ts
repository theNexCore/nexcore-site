import 'server-only';
import { cookies } from 'next/headers';
import { clearHolds, isRoom, roomName, type RoomId } from '@/lib/rooms';
import { hashToken, newToken } from './auth';
import { dbReady, sql } from './db';

const COOKIE = 'nc_room';
const keep = { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/room-screen', maxAge: 400 * 86400 } as const;

/** Turns this device into one room's wall tablet. It can book that room and nothing else. */
export async function startRoomTablet(room: RoomId, staffId: number) {
  const token = newToken();
  await sql`INSERT INTO kiosks (token_hash, label, created_by, room) VALUES (${hashToken(token)}, ${roomName(room)}, ${staffId}, ${room})`;
  (await cookies()).set(COOKIE, token, keep);
}

export async function tabletRoom(): Promise<RoomId | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token || !dbReady()) return null;
  const [k] = await sql<{ id: number; room: string; stale: boolean }>`SELECT id, room, last_used < now() - interval '5 minutes' AS stale FROM kiosks WHERE token_hash = ${hashToken(token)} AND room IS NOT NULL`;
  if (!k || !isRoom(k.room)) return null;
  // The screen asks every few seconds; writing it down every 5 minutes is plenty.
  if (k.stale) await sql`UPDATE kiosks SET last_used = now() WHERE id = ${k.id}`;
  return k.room;
}

/** Browsers drop a cookie after 400 days, so a tablet that's in use keeps pushing that out. */
export async function keepTablet() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) jar.set(COOKIE, token, keep);
}

export interface RoomNow { room: RoomId; now: number; version: string; taken: { starts: number; ends: number }[] }

/** What's taken from now through the next day and a half. Times only: a wall never shows who booked. */
export async function roomNow(room: RoomId): Promise<RoomNow> {
  await clearHolds();
  const rows = await sql<{ starts: Date; ends: Date }>`
    SELECT starts, ends FROM room_bookings WHERE room = ${room} AND canceled_at IS NULL AND ends > now() AND starts < now() + interval '36 hours' ORDER BY starts`;
  return { room, now: Date.now(), version: process.env.VERCEL_GIT_COMMIT_SHA ?? 'local', taken: rows.map((r) => ({ starts: r.starts.getTime(), ends: r.ends.getTime() })) };
}
