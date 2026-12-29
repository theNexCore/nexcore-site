import 'server-only';
import { abs } from '@/data/site';
import { sendEmail } from '@/lib/email';
import { hashToken, newToken } from '@/lib/staff/auth';
import { sql } from '@/lib/staff/db';

/** A one-time join link for a member, good for 7 days. Replaces any earlier one. */
export async function makeLink(id: number) {
  const token = newToken();
  await sql`DELETE FROM member_invites WHERE member_id = ${id}`;
  await sql`INSERT INTO member_invites (token_hash, member_id, expires_at) VALUES (${hashToken(token)}, ${id}, now() + interval '7 days')`;
  return `/member/join#${token}`;
}

/** Emails their join link, so onboarding starts on their end too. False if email isn't set up here. */
export async function emailLink(id: number, name: string, email: string, link: string) {
  return sendEmail({
    to: email, key: `member-join-${id}-${link.slice(-12)}`, subject: 'Welcome to NexCore: set up your member login',
    text: `Hi ${name.split(' ')[0]},\n\nWelcome to NexCore! Set your password here to get into your member back office. The link works once, for 7 days:\n\n${abs(link)}\n\nAfter that, sign in any time at ${abs('/member/login')}.\n\nNexCore\n11820 Tesson Ferry Road, St. Louis, MO 63128`,
  });
}
