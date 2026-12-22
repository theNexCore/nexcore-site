'use server';

import { headers } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { endMemberSession, requireMember, startMemberSession } from '@/lib/member-auth';
import { safeDay } from '@/components/DayNav';
import { MIN_POST } from '@/data/onboarding';
import { emailLater, mail } from '@/lib/email';
import { cleanLink, readPicture, saveProfile } from '@/lib/profiles';
import { isSuspended, SUSPENDED } from '@/lib/billing';
import { billWords } from '@/lib/auto-bill';
import { clientIp } from '@/lib/rate-limit';
import { bookOffice, OFFICE_DAY, OFFICE_NO, OFFICE_SETUP } from '@/lib/office-days';
import { usd } from '@/lib/money';
import { book, dayBounds, goodTime, isRoom, leaveRoom, MAX_DAYS, roomName, whenText } from '@/lib/rooms';
import { saveSubmission } from '@/lib/submissions';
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

export async function bookMyOffice(_: BookState, f: FormData): Promise<BookState> {
  const me = await requireMember();
  if (await isSuspended(me.id)) return { error: SUSPENDED, at: Date.now() };
  const day = String(f.get('day') ?? '');
  const bill = await billWords(me.plan === 'addon');
  // Turned on since they opened the page: they haven't seen that yet, so this one isn't charged automatically.
  const auto = bill.auto && f.get('auto') === '1';
  const r = await bookOffice({ day, member: me.id, agreed: Number(f.get('charge')), auto });
  revalidatePath('/member', 'layout');
  if (!r.ok) return { error: OFFICE_NO[r.why], at: Date.now() };
  emailLater(mail.room(r.id, me.email, me.name, OFFICE_DAY, whenText(r.starts.getTime(), 24 * 60), `${usd(r.charge)}, ${auto ? bill.words : 'added to your bill.'}\n\n${OFFICE_SETUP}`));
  redirect('/member?booked=office');
}

/** Lands in the staff inbox. Nothing is added or charged until someone talks with them. */
export async function askFor(f: FormData) {
  const me = await requireMember();
  const id = Number(f.get('item'));
  const [i] = Number.isInteger(id) && id > 0 && id < 2_000_000_000 ? await sql<{ id: number; name: string }>`SELECT id, name FROM items WHERE id = ${id} AND active AND offer` : [];
  if (!i) redirect('/member/services');
  const [had] = await sql`SELECT 1 FROM submissions WHERE form = 'Service request' AND email = ${me.email.toLowerCase()} AND fields->>'item' = ${String(i.id)} AND status <> 'done'`;
  if (!had) await saveSubmission('Service request', { name: me.name, email: me.email, business: me.company, service: i.name, item: String(i.id) });
  revalidatePath('/member', 'layout');
  redirect('/member/services?asked=1');
}

export async function sharePost(_: { error?: string } | undefined, f: FormData): Promise<{ error?: string } | undefined> {
  const me = await requireMember();
  const t = (k: string, max: number) => String(f.get(k) ?? '').replace(/\r\n/g, '\n').trim().slice(0, max);
  const kind = f.get('kind') === 'event' ? 'event' : 'win';
  const title = t('title', 120).replace(/\s+/g, ' ');
  if (title.length < 3) return { error: 'Give it a title.' };
  const [n] = await sql<{ n: number }>`SELECT count(*)::int AS n FROM member_posts WHERE member_id = ${me.id} AND created_at > now() - interval '1 day'`;
  if (n!.n >= 10) return { error: 'That’s ten today. Send the rest tomorrow.' };
  let when: { a: Date; b: Date | null } | null = null;
  let link = '';
  if (kind === 'event') {
    const day = t('day', 10);
    const [from, to] = [t('from', 5), t('to', 5)];
    const clock = /^([01]\d|2[0-3]):[0-5]\d$/;
    if (safeDay(day, '', today(), '2100-01-01') !== day || !clock.test(from) || (to && !clock.test(to))) return { error: 'Pick a date and a start time.' };
    // An end before the start means it runs past midnight.
    const [r] = await sql<{ a: Date; b: Date | null }>`SELECT (${`${day} ${from}`}::timestamp) AT TIME ZONE 'America/Chicago' AS a, CASE WHEN ${to} <> '' THEN (${`${day} ${to || from}`}::timestamp + CASE WHEN ${to} <= ${from} THEN interval '1 day' ELSE interval '0' END) AT TIME ZONE 'America/Chicago' END AS b`;
    if (r!.a.getTime() < Date.now()) return { error: 'That time has passed.' };
    when = r!;
    if (!t('place', 160)) return { error: 'Tell us where it is.' };
    if (t('link', 300)) {
      const l = cleanLink(t('link', 300));
      if (!l) return { error: 'That link doesn’t look right.' };
      link = l;
    }
  }
  const pic = await readPicture(f.get('photo'), 'picture', MIN_POST);
  if ('error' in pic) return pic;
  const [p] = await sql<{ id: number }>`INSERT INTO member_posts (member_id, kind, title, body, photo, starts, ends, place, link)
    VALUES (${me.id}, ${kind}, ${title}, ${t('body', 1500)}, ${pic.path ?? null}, ${when?.a ?? null}, ${when?.b ?? null}, ${kind === 'event' ? t('place', 160) : ''}, ${link}) RETURNING id`;
  emailLater(mail.post(p!.id, kind, me.name, title));
  revalidatePath('/member', 'layout');
  redirect('/member/wins?sent=1');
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
  if (await isSuspended(me.id)) return { error: SUSPENDED, at: Date.now() };
  const no = (error: string) => ({ error, at: Date.now() });
  const room = f.get('room');
  const starts = Number(f.get('starts'));
  const minutes = Number(f.get('minutes'));
  if (!isRoom(room) || !goodTime(starts, minutes)) return no('Pick a room, a time and a length.');
  // They can start right now, give or take a few minutes.
  if (starts < Date.now() - 6 * 60_000) return no('That time has passed.');
  const last = (await dayBounds(today())).from + MAX_DAYS * 86_400_000;
  if (starts > last) return no(`You can book up to ${MAX_DAYS} days ahead.`);
  const agreed = Number(f.get('charge'));
  const bill = await billWords(me.plan === 'addon');
  const auto = bill.auto && f.get('auto') === '1';
  const r = await book({ auto, room, starts: new Date(starts), minutes, title: String(f.get('title') ?? '').trim().slice(0, 100), member: me.id, agreed: Number.isInteger(agreed) ? agreed : -1 });
  if (r.ok) emailLater(mail.room(r.id, me.email, me.name, roomName(room), whenText(starts, minutes), r.charge ? `${usd(r.charge)}, ${auto ? bill.words : 'added to your bill.'}` : ''));
  revalidatePath('/member', 'layout');
  if (!r.ok) return no(r.why === 'taken' ? 'Someone just took that time. Pick another.' : r.why === 'price' ? 'The cost changed since you opened this page. Check it, then book again.' : 'Your membership isn’t active. Please call us.');
  redirect('/member?booked=1');
}
