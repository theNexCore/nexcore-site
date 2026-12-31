import 'server-only';
import { remindAhead } from './cron-times';
import { mail, sendEmail } from './email';
import { pushTo } from './push';
import { ROOM_IDS, roomName } from './rooms';
import { sql } from './staff/db';

/**
 * Before a room starts: at the last run that leaves about 30 minutes, so nobody is missed
 * between runs (lib/cron-times.ts). Marked first and then sent, so two
 * runs at once can't remind anyone twice. Someone who booked in the last half
 * hour doesn't need one.
 */
export async function remindRooms(): Promise<number> {
  const rows = await sql<{ id: number; room: string; member_id: number | null; name: string; email: string; a: string; b: string }>`
    UPDATE room_bookings r SET reminded_at = now()
    FROM (SELECT x.id, coalesce(m.name, x.guest) AS name, coalesce(m.email, x.email) AS email FROM room_bookings x LEFT JOIN member_accounts m ON m.id = x.member_id
          WHERE x.room = ANY(${[...ROOM_IDS]}) AND x.canceled_at IS NULL AND x.billing NOT IN ('hold', 'refund') AND x.reminded_at IS NULL AND x.starts > now() AND x.starts <= now() + make_interval(mins => ${remindAhead(Date.now())})
            AND x.created_at < x.starts - interval '35 minutes' AND (m.id IS NULL OR m.active)) q
    WHERE r.id = q.id AND r.reminded_at IS NULL
    RETURNING r.id, r.room, r.member_id, q.name, q.email, to_char(r.starts AT TIME ZONE 'America/Chicago', 'FMHH12:MI AM') AS a, to_char(r.ends AT TIME ZONE 'America/Chicago', 'FMHH12:MI AM') AS b`;
  await Promise.all(rows.map((r) => Promise.all([
    r.email ? sendEmail(mail.soon(r.id, r.email, r.name, roomName(r.room), `${r.a} to ${r.b}`, r.member_id !== null)) : null,
    r.member_id ? pushTo(r.member_id, { title: `${roomName(r.room)} at ${r.a}`, body: `Yours until ${r.b}.` }) : null,
  ])));
  return rows.length;
}
