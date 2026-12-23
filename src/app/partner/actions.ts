'use server';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { endPartner, startPartner } from '@/lib/partner';
import { clientIp } from '@/lib/rate-limit';
import { hashPassword, hashToken, verifyPassword } from '@/lib/staff/auth';
import { dbReady, sql } from '@/lib/staff/db';

export type PartnerState = { error?: string } | undefined;

export async function partnerLogin(_: PartnerState, f: FormData): Promise<PartnerState> {
  if (!dbReady()) return { error: 'This isn’t open yet.' };
  const email = String(f.get('email') ?? '').trim().toLowerCase().slice(0, 200);
  const password = String(f.get('password') ?? '').slice(0, 200);
  if (!email || !password) return { error: 'Enter your email and password.' };
  const byEmail = `partner:${email}`, byIp = `ip:${clientIp(await headers())}`;
  const [n] = await sql<{ e: number; i: number }>`
    SELECT (count(*) FILTER (WHERE key = ${byEmail}))::int AS e, (count(*) FILTER (WHERE key = ${byIp}))::int AS i
    FROM staff_login_failures WHERE at > now() - interval '15 minutes' AND key IN (${byEmail}, ${byIp})`;
  if (n!.e >= 8 || n!.i >= 30) return { error: 'Too many tries. Wait 15 minutes, then try again.' };
  const [p] = await sql<{ id: number; password_hash: string | null }>`SELECT id, password_hash FROM partners WHERE lower(email) = ${email}`;
  if (!(await verifyPassword(password, p?.password_hash)) || !p) {
    await sql`INSERT INTO staff_login_failures (key) VALUES (${byEmail}), (${byIp})`;
    return { error: 'That email and password don’t match.' };
  }
  await sql`DELETE FROM staff_login_failures WHERE key = ${byEmail}`;
  await startPartner(p.id);
  redirect('/partner');
}

export async function partnerJoin(_: PartnerState, f: FormData): Promise<PartnerState> {
  if (!dbReady()) return { error: 'This isn’t open yet.' };
  const password = String(f.get('password') ?? '');
  if (password.length < 10) return { error: 'Use at least 10 characters.' };
  if (password.length > 200) return { error: 'That password is too long.' };
  if (password !== String(f.get('confirm') ?? '')) return { error: 'The two passwords don’t match.' };
  const hash = await hashPassword(password);
  const [inv] = await sql<{ partner_id: number }>`DELETE FROM partner_invites WHERE token_hash = ${hashToken(String(f.get('token') ?? ''))} AND expires_at > now() RETURNING partner_id`;
  if (!inv) return { error: 'This link has expired or was already used. Ask us for a new one.' };
  await sql`UPDATE partners SET password_hash = ${hash} WHERE id = ${inv.partner_id}`;
  await sql`DELETE FROM partner_sessions WHERE partner_id = ${inv.partner_id}`;
  await startPartner(inv.partner_id);
  redirect('/partner');
}

export async function partnerLogout() {
  await endPartner();
  redirect('/partner/login');
}
