import 'server-only';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { invoicePath } from './invoice';
import { monthNow } from './money';
import { invoiceNow } from './square';
import { hashToken, newToken } from './staff/auth';
import { dbReady, sql } from './staff/db';

/**
 * The person who pays the bill when it isn't the member: a bookkeeper, a parent,
 * a company office (Jim, December 22, 2026). They get their own sign-in at /pay
 * that shows bills and nothing else. They aren't a member, so no building
 * access, no rooms and no member pages.
 */
const COOKIE = 'nc_pay';
const DAYS = 30;
export interface Payer { id: number; name: string; email: string }

export async function startPayerSession(id: number) {
  const token = newToken();
  await sql`DELETE FROM payer_sessions WHERE expires_at < now()`;
  await sql`INSERT INTO payer_sessions (token_hash, payer_id, expires_at) VALUES (${hashToken(token)}, ${id}, now() + ${`${DAYS} days`}::interval)`;
  (await cookies()).set(COOKIE, token, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/pay', maxAge: DAYS * 86400 });
}
export async function endPayerSession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await sql`DELETE FROM payer_sessions WHERE token_hash = ${hashToken(token)}`;
  jar.delete({ name: COOKIE, path: '/pay' });
}
export async function currentPayer(): Promise<Payer | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token || !dbReady()) return null;
  return (await sql<Payer>`SELECT p.id, p.name, p.email FROM payer_sessions s JOIN payers p ON p.id = s.payer_id WHERE s.token_hash = ${hashToken(token)} AND s.expires_at > now() AND EXISTS (SELECT 1 FROM customers c WHERE c.payer_id = p.id)`)[0] ?? null;
}
export const requirePayer = async (): Promise<Payer> => (await currentPayer()) ?? redirect('/pay/login');

export async function payerLink(id: number) {
  const token = newToken();
  await sql`DELETE FROM payer_invites WHERE payer_id = ${id}`;
  await sql`INSERT INTO payer_invites (token_hash, payer_id, expires_at) VALUES (${hashToken(token)}, ${id}, now() + interval '7 days')`;
  return `/pay/join#${token}`;
}

export interface OpenBill { id: string; title: string; place: string; owed: number; due: string | null; late: boolean; link: string | null }
export interface Account { id: number; name: string; paused: boolean; bills: OpenBill[]; invoice: string }

/** What they owe for each client they pay for. Square is asked right now, so a bill they just paid is gone when they come back. */
export async function accountsFor(payer: number): Promise<Account[]> {
  const clients = await sql<{ id: number; name: string; paused: boolean }>`
    SELECT c.id, coalesce(nullif(c.company, ''), c.name) AS name, EXISTS (SELECT 1 FROM charges x WHERE x.customer_id = c.id AND x.suspended_at IS NOT NULL AND x.forgiven_at IS NULL AND x.state NOT IN ('paid', 'canceled')) AS paused
    FROM customers c WHERE c.payer_id = ${payer} ORDER BY 2`;
  return Promise.all(clients.map(async (c) => {
    const rows = await sql<{ id: string; location: string; place: string; title: string; owed: number; due: string | null; ours: boolean }>`
      SELECT q.id, q.location, l.name AS place, q.title, q.owed, to_char(q.due, 'YYYY-MM-DD') AS due, q.ours FROM (
        SELECT ref AS id, location_id AS location, what AS title, cents AS owed, due, true AS ours FROM charges WHERE customer_id = ${c.id} AND state = 'billed' AND ref IS NOT NULL
        UNION ALL
        SELECT i.id, i.location_id, i.title, i.total - i.paid, i.due, false FROM real_invoices i JOIN square_customers sc ON sc.id = i.square_customer
        WHERE sc.customer_id = ${c.id} AND i.status IN ('UNPAID', 'PARTIALLY_PAID') AND i.paid < i.total AND NOT EXISTS (SELECT 1 FROM charges h WHERE h.ref = i.id)
      ) q JOIN square_locations l ON l.id = q.location ORDER BY q.due NULLS LAST, q.id LIMIT 24`;
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago' }).format(new Date());
    const bills = await Promise.all(rows.map(async (b): Promise<OpenBill | null> => {
      const now = await invoiceNow(b.id, b.location).catch(() => null);
      if (now?.status === 'PAID' || now?.status === 'REFUNDED') {
        if (b.ours) await sql`UPDATE charges SET state = 'paid', paid_at = now() WHERE ref = ${b.id} AND state = 'billed'`;
        else await sql`UPDATE square_invoices SET status = 'PAID', paid = total WHERE id = ${b.id}`;
        return null;
      }
      if (now && ['CANCELED', 'PAYMENT_PENDING', 'DRAFT'].includes(now.status)) return null;
      return { id: b.id, title: b.title || 'NexCore bill', place: b.place, owed: now?.owed ?? b.owed, due: b.due, late: Boolean(b.due && b.due < today), link: now?.url ?? null };
    }));
    return { id: c.id, name: c.name, paused: c.paused && bills.some(Boolean), bills: bills.filter((b) => b !== null), invoice: await invoicePath(c.id, monthNow()) };
  }));
}
