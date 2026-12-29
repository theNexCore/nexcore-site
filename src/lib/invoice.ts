import 'server-only';
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { sql } from './staff/db';

export interface InvoiceLine { id: number; what: string; says: string; value: number; every: string; comped: boolean; place: string | null }
export interface ClientBill { id: number; number: number | null; name: string; company: string; email: string; month: string; lines: InvoiceLine[] }

export const goodMonth = (v: unknown): v is string => typeof v === 'string' && /^20\d\d-(0[1-9]|1[0-2])$/.test(v);

/** Everything a client has that month, billed or comped. */
export async function getBill(client: number, month: string): Promise<ClientBill | null> {
  const [c] = await sql<Omit<ClientBill, 'month' | 'lines'>>`SELECT id, number, name, company, email FROM customers WHERE id = ${client}`;
  if (!c) return null;
  const first = `${month}-01`;
  const lines = await sql<InvoiceLine>`
    SELECT k.id, k.what, k.says, comp_value(k.id, k.value, ${first}::date) AS value, k.every, k.comped, l.name AS place FROM comps k
    LEFT JOIN square_locations l ON l.id = coalesce(k.location_id, (SELECT i.location_id FROM square_invoices i WHERE i.series = k.series LIMIT 1))
    WHERE k.customer_id = ${client} AND k.since < (${first}::date + interval '1 month') AND (k.ended IS NULL OR k.ended > ${first}::date)
      AND (k.every = 'month' OR (k.every = 'year' AND extract(month FROM k.since) = extract(month FROM ${first}::date)) OR (k.every = 'once' AND date_trunc('month', k.since) = ${first}::date))
    ORDER BY l.name NULLS LAST, k.id`;
  return { ...c, month, lines };
}

/** Made once and kept, so links already sent keep working. */
async function secret(): Promise<string> {
  const read = async () => (await sql<{ value: string }>`SELECT value FROM settings WHERE key = 'invoice-links'`)[0]?.value;
  const have = await read();
  if (have) return have;
  await sql`INSERT INTO settings (key, value) VALUES ('invoice-links', ${JSON.stringify(randomBytes(32).toString('hex'))}::jsonb) ON CONFLICT DO NOTHING`;
  return (await read())!;
}
const sign = async (client: number, month: string) => createHmac('sha256', await secret()).update(`${client}:${month}`).digest('base64url');

/** A private address for one client's invoice for one month. Can't be guessed or changed to someone else's. */
export const invoicePath = async (client: number, month: string) => `/invoice/${client}.${month}.${await sign(client, month)}`;
export async function openInvoice(key: string): Promise<ClientBill | null> {
  const m = /^(\d{1,9})\.(20\d\d-\d\d)\.([\w-]{43})$/.exec(key);
  if (!m || !goodMonth(m[2])) return null;
  const want = Buffer.from(await sign(Number(m[1]), m[2]!));
  const got = Buffer.from(m[3]!);
  return want.length === got.length && timingSafeEqual(want, got) ? getBill(Number(m[1]), m[2]!) : null;
}
