'use server';

import { headers } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { initial, readInk, sign } from '@/lib/agreement';
import { clientIp } from '@/lib/rate-limit';

/** Both answer with what's wrong, or nothing when it worked. The private address is the permission. */
export async function putInitial(token: string, spot: string, raw: string): Promise<string | null> {
  const ink = readInk(raw, 'initials');
  if (!ink) return 'Please write your initials a little bigger.';
  return (await initial(String(token), String(spot), ink)) ? null : 'This link has expired. Ask us to open it again.';
}

export async function finish(token: string, raw: string, name: string): Promise<string | null> {
  const ink = readInk(raw, 'signature');
  if (!ink) return 'Please write your whole signature.';
  const full = String(name).replace(/\s+/g, ' ').trim().slice(0, 120);
  if (full.length < 2) return 'Put in your full name.';
  const h = await headers();
  const r = await sign(String(token), ink, full, clientIp(h), h.get('user-agent') ?? '');
  if (!r) { revalidatePath('/staff', 'layout'); revalidatePath('/member', 'layout'); }
  return r;
}
