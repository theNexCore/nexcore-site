import 'server-only';
import { z } from 'zod';
import { abs } from '@/data/site';
import { checkoutPage } from './square';
import { hashToken } from './staff/auth';
import { sql } from './staff/db';

export const guestSchema = z.object({ name: z.string().trim().min(2, 'Add your name.').max(120), email: z.string().trim().toLowerCase().email('That email doesn’t look right.').max(160), phone: z.string().trim().min(7, 'Add a phone number.').max(40) });

/** Opens the Square page for a held booking, or lets the time go and returns null. */
export async function guestCheckout(b: { id: number; cents: number; name: string; email: string; token: string; host: string | null }): Promise<string | null> {
  try {
    const base = process.env.VERCEL_ENV === 'production' || !b.host ? abs('') : `${b.host.startsWith('localhost') ? 'http' : 'https'}://${b.host}`;
    const c = await checkoutPage({ key: `room-${b.id}-${hashToken(b.token).slice(0, 12)}`, name: b.name, cents: b.cents, email: b.email, back: `${base.replace(/\/$/, '')}/coworking/rooms/booked?t=${b.token}` });
    await sql`UPDATE room_bookings SET order_id = ${c.order}, link_id = ${c.link} WHERE id = ${b.id}`;
    return c.url;
  } catch (e) {
    console.error('[guest booking]', e instanceof Error ? e.message : e);
    await sql`UPDATE room_bookings SET canceled_at = now() WHERE id = ${b.id}`;
    return null;
  }
}
export const PAY_FAILED = 'We couldn’t open the payment page. Nothing was booked or charged. Please try again, or call us.';
