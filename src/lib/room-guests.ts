import 'server-only';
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
  const [b] = await sql<{ id: number; billing: string; canceled: boolean }>`SELECT id, billing, canceled_at IS NOT NULL AS canceled FROM room_bookings WHERE order_id = ${order}`;
  if (!b) return null;
  if (b.billing === 'charged') return 'paid';
  if (b.billing === 'refund') return 'refund';
  if (b.billing !== 'hold' || !(await orderPaid(order))) return 'waiting';
  try {
    await sql`UPDATE room_bookings SET billing = 'charged', canceled_at = NULL, hold_until = NULL WHERE id = ${b.id} AND billing = 'hold'`;
    return 'paid';
  } catch (e) {
    if ((e as { code?: string }).code !== '23P01') throw e;
    await sql`UPDATE room_bookings SET billing = 'refund', hold_until = NULL WHERE id = ${b.id} AND billing = 'hold'`;
    return 'refund';
  }
}
