import 'server-only';
import { emailLater, mail } from './email';
import { usd } from './money';
import { OFFICE_DAY, OFFICE_SETUP } from './office-days';
import { isPass, isRoom, roomName, whenText } from './rooms';
import { orderPaid } from './square';
import { sql } from './staff/db';

/**
 * Marks a guest's booking paid. Called when they come back from Square and when
 * Square tells us about the payment, whichever is first.
 *
 * Someone can pay after their hold ran out. If the time is still open they get
 * it back; if not, it's flagged for staff to refund.
 */
export async function confirmGuest(order: string): Promise<'paid' | 'refund' | 'waiting' | null> {
  const [b] = await sql<{ id: number; billing: string; room: string; guest: string; email: string; charge: number; starts: Date; ends: Date }>`SELECT id, billing, room, guest, email, charge, starts, ends FROM room_bookings WHERE order_id = ${order}`;
  if (!b) return null;
  if (b.billing === 'charged') return 'paid';
  if (b.billing === 'refund') return 'refund';
  if (b.billing !== 'hold' || !(await orderPaid(order))) return 'waiting';
  try {
    const [won] = await sql`UPDATE room_bookings SET billing = 'charged', canceled_at = NULL, hold_until = NULL WHERE id = ${b.id} AND billing = 'hold' RETURNING id`;
    if (won) emailLater(mail.room(b.id, b.email, b.guest, isRoom(b.room) || isPass(b.room) ? roomName(b.room) : OFFICE_DAY, whenText(b.starts.getTime(), (b.ends.getTime() - b.starts.getTime()) / 60_000), `Paid ${usd(b.charge)}${isRoom(b.room) || isPass(b.room) ? '' : `\n\n${OFFICE_SETUP}`}`));
    return 'paid';
  } catch (e) {
    if ((e as { code?: string }).code !== '23P01') throw e;
    await sql`UPDATE room_bookings SET billing = 'refund', hold_until = NULL WHERE id = ${b.id} AND billing = 'hold'`;
    emailLater(mail.refund(b.id, b.guest, usd(b.charge), roomName(b.room)));
    return 'refund';
  }
}
