import 'server-only';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import type { PlanId } from './rooms';
import { hashToken, newToken } from './staff/auth';
import { dbReady, sql } from './staff/db';

/** Member sign-in. Separate accounts, cookies and pages from staff: neither one opens the other. */

const COOKIE = 'nc_member';
const DAYS = 60;

export interface Member { id: number; name: string; company: string; email: string; plan: PlanId }

export async function startMemberSession(id: number) {
  const token = newToken();
  await sql`DELETE FROM member_sessions WHERE expires_at < now()`;
  await sql`INSERT INTO member_sessions (token_hash, member_id, expires_at) VALUES (${hashToken(token)}, ${id}, now() + ${`${DAYS} days`}::interval)`;
  (await cookies()).set(COOKIE, token, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/member', maxAge: DAYS * 86400 });
}

export async function endMemberSession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await sql`DELETE FROM member_sessions WHERE token_hash = ${hashToken(token)}`;
  jar.delete({ name: COOKIE, path: '/member' });
}

export async function currentMember(): Promise<Member | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token || !dbReady()) return null;
  const [m] = await sql<Member>`SELECT m.id, m.name, m.company, m.email, m.plan FROM member_sessions s JOIN member_accounts m ON m.id = s.member_id WHERE s.token_hash = ${hashToken(token)} AND s.expires_at > now() AND m.active`;
  return m ?? null;
}

/** Every member page and action calls this first. */
export async function requireMember(): Promise<Member> {
  return (await currentMember()) ?? redirect('/member/login');
}
