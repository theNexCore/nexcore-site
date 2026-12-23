'use server';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { guestCheckout, guestSchema, PAY_FAILED } from '@/lib/guest-pay';
import { formatEventDate } from '@/lib/events';
import { bookOffice, bookPass, guestDay, OFFICE_DAY, OFFICE_NO } from '@/lib/office-days';
import { check, clientIp } from '@/lib/rate-limit';
import { whenText } from '@/lib/rooms';
import { hashToken, newToken } from '@/lib/staff/auth';

export async function guestOffice(_: { error: string; at: number } | undefined, f: FormData): Promise<{ error: string; at: number } | undefined> {
  const no = (error: string) => ({ error, at: Date.now() });
  const h = await headers();
  if (!check(`guestroom:${clientIp(h)}`, { limit: 6, windowMs: 30 * 60_000 }).ok) return no('That’s a lot of tries. Please wait a few minutes, or call us.');
  const p = guestSchema.safeParse({ name: f.get('name'), email: f.get('email'), phone: f.get('phone') });
  if (!p.success) return no(p.error.issues[0]!.message);
  const token = newToken();
  const b = await bookOffice({ day: String(f.get('day') ?? ''), member: null, guest: p.data.name, agreed: Number(f.get('charge')), hold: { email: p.data.email, phone: p.data.phone, tokenHash: hashToken(token) } });
  if (!b.ok) return no(OFFICE_NO[b.why]);
  const url = await guestCheckout({ id: b.id, cents: b.charge, name: `${OFFICE_DAY}, ${whenText(b.starts.getTime(), 24 * 60)}`, email: p.data.email, token, host: h.get('host') });
  if (!url) return no(PAY_FAILED);
  redirect(url);
}

/** A day pass: held for 15 minutes while they pay on Square's page, in this same window. */
export async function buyDayPass(_: { error: string; at: number } | undefined, f: FormData): Promise<{ error: string; at: number } | undefined> {
  const no = (error: string) => ({ error, at: Date.now() });
  const h = await headers();
  if (!check(`guestroom:${clientIp(h)}`, { limit: 6, windowMs: 30 * 60_000 }).ok) return no('That’s a lot of tries. Please wait a few minutes, or call us.');
  const p = guestSchema.safeParse({ name: f.get('name'), email: f.get('email'), phone: f.get('phone') });
  if (!p.success) return no(p.error.issues[0]!.message);
  const day = String(f.get('day') ?? '');
  const closed = guestDay(day);
  if (closed) return no(closed);
  const token = newToken();
  const b = await bookPass({ day, guest: p.data.name, email: p.data.email, phone: p.data.phone, tokenHash: hashToken(token) });
  if (!b) return no('Pick a day we’re open.');
  const url = await guestCheckout({ id: b.id, cents: b.charge, name: `Day pass, ${formatEventDate(day)}`, email: p.data.email, token, host: h.get('host') });
  if (!url) return no(PAY_FAILED);
  redirect(url);
}
