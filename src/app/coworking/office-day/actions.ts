'use server';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { guestCheckout, guestSchema, PAY_FAILED } from '@/lib/guest-pay';
import { bookOffice, OFFICE_NO } from '@/lib/office-days';
import { check, clientIp } from '@/lib/rate-limit';
import { roomName, whenText } from '@/lib/rooms';
import { hashToken, newToken } from '@/lib/staff/auth';

export async function guestOffice(_: { error: string; at: number } | undefined, f: FormData): Promise<{ error: string; at: number } | undefined> {
  const no = (error: string) => ({ error, at: Date.now() });
  const h = await headers();
  if (!check(`guestroom:${clientIp(h)}`, { limit: 6, windowMs: 30 * 60_000 }).ok) return no('That’s a lot of tries. Please wait a few minutes, or call us.');
  const p = guestSchema.safeParse({ name: f.get('name'), email: f.get('email'), phone: f.get('phone') });
  if (!p.success) return no(p.error.issues[0]!.message);
  const office = String(f.get('office') ?? '');
  const token = newToken();
  const b = await bookOffice({ office, day: String(f.get('day') ?? ''), member: null, guest: p.data.name, agreed: Number(f.get('charge')), hold: { email: p.data.email, phone: p.data.phone, tokenHash: hashToken(token) } });
  if (!b.ok) return no(OFFICE_NO[b.why]);
  const url = await guestCheckout({ id: b.id, cents: b.charge, name: `${roomName(office)}, ${whenText(b.starts.getTime(), 24 * 60)}`, email: p.data.email, token, host: h.get('host') });
  if (!url) return no(PAY_FAILED);
  redirect(url);
}
