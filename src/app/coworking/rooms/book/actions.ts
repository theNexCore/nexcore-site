'use server';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { abs } from '@/data/site';
import { check, clientIp } from '@/lib/rate-limit';
import { book, dayBounds, GUEST_MIN, isRoom, MAX_DAYS, MAX_MINUTES, roomName } from '@/lib/rooms';
import { checkoutPage } from '@/lib/square';
import { hashToken, newToken } from '@/lib/staff/auth';
import { sql } from '@/lib/staff/db';
import { today } from '@/lib/ticker';

export async function guestBook(_: { error: string; at: number } | undefined, f: FormData): Promise<{ error: string; at: number } | undefined> {
  const no = (error: string) => ({ error, at: Date.now() });
  const h = await headers();
  // Each try holds a room for a few minutes, so one person can't hold them all.
  if (!check(`guestroom:${clientIp(h)}`, { limit: 6, windowMs: 30 * 60_000 }).ok) return no('That’s a lot of tries. Please wait a few minutes, or call us.');
  const room = f.get('room');
  const starts = Number(f.get('starts'));
  const minutes = Number(f.get('minutes'));
  if (!isRoom(room) || !Number.isInteger(starts) || starts % 1_800_000 || minutes % 30 || !(minutes >= GUEST_MIN && minutes <= MAX_MINUTES)) return no('Pick a room, a time and a length.');
  if (starts <= Date.now()) return no('That time has passed.');
  if (starts > (await dayBounds(today())).from + MAX_DAYS * 86_400_000) return no(`You can book up to ${MAX_DAYS} days ahead.`);
  const p = z.object({ name: z.string().trim().min(2, 'Add your name.').max(120), email: z.string().trim().toLowerCase().email('That email doesn’t look right.').max(160), phone: z.string().trim().min(7, 'Add a phone number.').max(40) })
    .safeParse({ name: f.get('name'), email: f.get('email'), phone: f.get('phone') });
  if (!p.success) return no(p.error.issues[0]!.message);

  const token = newToken();
  const agreed = Number(f.get('charge'));
  const b = await book({ room, starts: new Date(starts), minutes, title: String(f.get('title') ?? '').trim().slice(0, 100), member: null, guest: p.data.name, agreed, hold: { email: p.data.email, phone: p.data.phone, tokenHash: hashToken(token) } });
  if (!b.ok) return no(b.why === 'taken' ? 'Someone just took that time. Pick another.' : 'The cost changed since you opened this page. Check it, then try again.');
  let url: string;
  try {
    const host = h.get('host');
    const base = process.env.VERCEL_ENV === 'production' || !host ? abs('') : `${host.startsWith('localhost') ? 'http' : 'https'}://${host}`;
    const when = new Date(starts).toLocaleString('en-US', { timeZone: 'America/Chicago', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
    const c = await checkoutPage({ key: `room-${b.id}-${hashToken(token).slice(0, 12)}`, name: `${roomName(room)}, ${when}, ${minutes / 60} ${minutes === 60 ? 'hour' : 'hours'}`, cents: b.charge, email: p.data.email, back: `${base.replace(/\/$/, '')}/coworking/rooms/booked?t=${token}` });
    await sql`UPDATE room_bookings SET order_id = ${c.order}, link_id = ${c.link} WHERE id = ${b.id}`;
    url = c.url;
  } catch (e) {
    console.error('[guest room]', e instanceof Error ? e.message : e);
    await sql`UPDATE room_bookings SET canceled_at = now() WHERE id = ${b.id}`;
    return no('We couldn’t open the payment page. Nothing was booked or charged. Please try again, or call us.');
  }
  redirect(url);
}
