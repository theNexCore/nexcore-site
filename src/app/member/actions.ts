'use server';

import { headers } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { endMemberSession, requireMember, startMemberSession } from '@/lib/member-auth';
import { saveProfile } from '@/lib/profiles';
import { clientIp } from '@/lib/rate-limit';
import { book, dayBounds, isRoom, leaveRoom, MAX_DAYS, MAX_MINUTES } from '@/lib/rooms';
import { hashPassword, hashToken, verifyPassword } from '@/lib/staff/auth';
import { dbReady, sql } from '@/lib/staff/db';
import { today } from '@/lib/ticker';

export type MemberState = { error?: string } | undefined;

export async function memberLogin(_: MemberState, f: FormData): Promise<MemberState> {
  if (!dbReady()) return { error: 'Member sign-in isn’t connected yet.' };
  const email = String(f.get('email') ?? '').trim().toLowerCase().slice(0, 200);
  const password = String(f.get('password') ?? '').slice(0, 200);
  if (!email || !password) return { error: 'Enter your email and password.' };
  const byEmail = `member:${email}`;
  const byIp = `ip:${clientIp(await headers())}`;
  const [n] = await sql<{ e: number; i: number }>`
    SELECT (count(*) FILTER (WHERE key = ${byEmail}))::int AS e, (count(*) FILTER (WHERE key = ${byIp}))::int AS i
    FROM staff_login_failures WHERE at > now() - interval '15 minutes' AND key IN (${byEmail}, ${byIp})`;
  if (n!.e >= 8 || n!.i >= 30) return { error: 'Too many tries. Wait 15 minutes, then try again.' };
  const [m] = await sql<{ id: number; password_hash: string | null; active: boolean }>`SELECT id, password_hash, active FROM member_accounts WHERE lower(email) = ${email}`;
  const good = await verifyPassword(password, m?.password_hash);
  if (!m || !good || !m.active) {
    await sql`INSERT INTO staff_login_failures (key) VALUES (${byEmail}), (${byIp})`;
    return { error: 'That email and password don’t match.' };
  }
  await sql`DELETE FROM staff_login_failures WHERE key = ${byEmail}`;
  await startMemberSession(m.id);
  redirect('/member');
}

export async function memberJoin(_: MemberState, f: FormData): Promise<MemberState> {
  if (!dbReady()) return { error: 'Member sign-in isn’t connected yet.' };
  const password = String(f.get('password') ?? '');
  if (password.length < 10) return { error: 'Use at least 10 characters.' };
  if (password.length > 200) return { error: 'That password is too long.' };
  if (password !== String(f.get('confirm') ?? '')) return { error: 'The two passwords don’t match.' };
  const hash = await hashPassword(password);
  const [inv] = await sql<{ member_id: number }>`
    DELETE FROM member_invites i USING member_accounts m WHERE i.token_hash = ${hashToken(String(f.get('token') ?? ''))} AND i.expires_at > now() AND m.id = i.member_id AND m.active RETURNING i.member_id`;
  if (!inv) return { error: 'This link has expired or was already used. Ask us for a new one.' };
  await sql`UPDATE member_accounts SET password_hash = ${hash} WHERE id = ${inv.member_id}`;
  await sql`DELETE FROM member_sessions WHERE member_id = ${inv.member_id}`;
  await startMemberSession(inv.member_id);
  redirect('/member');
}

export async function memberLogout() {
  await endMemberSession();
  redirect('/member/login');
}

export async function saveMine(_: { error?: string; ok?: string } | undefined, f: FormData): Promise<{ error?: string; ok?: string }> {
  const me = await requireMember();
  const r = await saveProfile(me.id, f);
  revalidatePath('/member', 'layout');
  return r;
}

export async function leaveNow(f: FormData) {
  const me = await requireMember();
  const id = Number(f.get('id'));
  const r = Number.isInteger(id) && id > 0 && id < 2_000_000_000 ? await leaveRoom(id, me.id) : null;
  revalidatePath('/member', 'layout');
  redirect(r ? `/member?left=${r.used}` : '/member');
}

export type BookState = { error: string; at: number } | undefined;

export async function bookRoom(_: BookState, f: FormData): Promise<BookState> {
  const me = await requireMember();
  const no = (error: string) => ({ error, at: Date.now() });
  const room = f.get('room');
  const starts = Number(f.get('starts'));
  const minutes = Number(f.get('minutes'));
  const half = 30 * 60_000;
  if (!isRoom(room) || !Number.isInteger(starts) || starts % half || !Number.isInteger(minutes) || minutes % 30 || minutes < 30 || minutes > MAX_MINUTES) return no('Pick a room, a time and a length.');
  // A slot already under way can still be taken.
  if (starts + half <= Date.now()) return no('That time has passed.');
  const last = (await dayBounds(today())).from + MAX_DAYS * 86_400_000;
  if (starts > last) return no(`You can book up to ${MAX_DAYS} days ahead.`);
  const agreed = Number(f.get('charge'));
  const r = await book({ room, starts: new Date(starts), minutes, title: String(f.get('title') ?? '').trim().slice(0, 100), member: me.id, agreed: Number.isInteger(agreed) ? agreed : -1 });
  revalidatePath('/member', 'layout');
  if (!r.ok) return no(r.why === 'taken' ? 'Someone just took that time. Pick another.' : r.why === 'price' ? 'The cost changed since you opened this page. Check it, then book again.' : 'Your membership isn’t active. Please call us.');
  redirect('/member?booked=1');
}
