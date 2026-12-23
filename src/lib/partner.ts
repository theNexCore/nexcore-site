import 'server-only';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { memberNumbers } from './money';
import { getOffices } from './offices';
import { hashToken, newToken } from './staff/auth';
import { dbReady, sql } from './staff/db';

/** A business partner's own sign-in (Jim, December 23, 2026): four numbers and nothing else. */
const COOKIE = 'nc_partner';
const DAYS = 30;
export interface Partner { id: number; name: string; email: string }

export async function startPartner(id: number) {
  const token = newToken();
  await sql`DELETE FROM partner_sessions WHERE expires_at < now()`;
  await sql`INSERT INTO partner_sessions (token_hash, partner_id, expires_at) VALUES (${hashToken(token)}, ${id}, now() + ${`${DAYS} days`}::interval)`;
  (await cookies()).set(COOKIE, token, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/partner', maxAge: DAYS * 86400 });
}
export async function endPartner() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await sql`DELETE FROM partner_sessions WHERE token_hash = ${hashToken(token)}`;
  jar.delete({ name: COOKIE, path: '/partner' });
}
export async function currentPartner(): Promise<Partner | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token || !dbReady()) return null;
  return (await sql<Partner>`SELECT p.id, p.name, p.email FROM partner_sessions s JOIN partners p ON p.id = s.partner_id WHERE s.token_hash = ${hashToken(token)} AND s.expires_at > now()`)[0] ?? null;
}
export const requirePartner = async (): Promise<Partner> => (await currentPartner()) ?? redirect('/partner/login');

export async function partnerLink(id: number) {
  const token = newToken();
  await sql`DELETE FROM partner_invites WHERE partner_id = ${id}`;
  await sql`INSERT INTO partner_invites (token_hash, partner_id, expires_at) VALUES (${hashToken(token)}, ${id}, now() + interval '7 days')`;
  return `/partner/join#${token}`;
}

export interface Numbers { rented: number; offices: number; coworking: number; members: number; bank: { cents: number; day: string } | null }
export async function partnerNumbers(): Promise<Numbers> {
  const [members, offices, [r], [b]] = await Promise.all([memberNumbers(), getOffices(), sql<{ n: number }>`SELECT count(*)::int AS n FROM office_status WHERE kind = 'rented' AND NOT available`,
    sql<{ amount: string; day: string }>`SELECT amount::text, to_char(as_of, 'FMMonth FMDD, YYYY') AS day FROM bank_balances ORDER BY as_of DESC, id DESC LIMIT 1`]);
  return { rented: r?.n ?? 0, offices: offices.length, coworking: members.coworking, members: members.all, bank: b ? { cents: Number(b.amount), day: b.day } : null };
}
