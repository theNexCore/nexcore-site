import 'server-only';
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { confirmGuest } from './room-guests';
import { sql } from './staff/db';

/**
 * Reads NexCore's money from Square. The only things it creates there are a
 * payment page for a guest, and charges or bills for extra room time and auto bill.
 *
 * Up to two Square accounts, one access token each. Only the locations named
 * below are read; the owner can change which ones on the Money page.
 */

const API = process.env.SQUARE_API_URL || 'https://connect.squareup.com';
const VERSION = '2026-01-22';
const OURS = ['nexcore', 'nexcore coworking', "it's my assistant", 'it’s my assistant'];

const token = (account: number) => (account === 2 ? process.env.SQUARE_ACCESS_TOKEN_2 : process.env.SQUARE_ACCESS_TOKEN)?.trim() || '';
export const squareAccounts = () => [1, 2].filter((n) => token(n));

type Money = { amount?: number };
interface Payment {
  id: string; status: string; location_id: string; created_at: string; customer_id?: string; buyer_email_address?: string; note?: string; order_id?: string;
  total_money?: Money; refunded_money?: Money; source_type?: string; receipt_url?: string; card_details?: { card?: { card_brand?: string; last_4?: string } };
}
interface Invoice {
  id: string; status: string; location_id: string; created_at: string; invoice_number?: string; title?: string; public_url?: string; subscription_id?: string;
  primary_recipient?: { customer_id?: string };
  payment_requests?: { due_date?: string; computed_amount_money?: Money; total_completed_amount_money?: Money; automatic_payment_source?: string }[];
}
interface SqCustomer { id: string; given_name?: string; family_name?: string; company_name?: string; email_address?: string; phone_number?: string }
interface Payout { id: string; status: string; location_id: string; created_at: string; arrival_date?: string; amount_money?: Money }

class SquareError extends Error {
  constructor(message: string, readonly kinds: string[]) { super(message); }
}

async function call<T>(account: number, path: string, body?: unknown): Promise<T> {
  const res = await fetch(`${API}/v2/${path}`, {
    method: body ? 'POST' : 'GET',
    headers: { authorization: `Bearer ${token(account)}`, 'square-version': VERSION, 'content-type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(20_000),
    cache: 'no-store',
  });
  if (!res.ok) {
    const { errors = [] } = (await res.json().catch(() => ({}))) as { errors?: { category?: string; code?: string }[] };
    throw new SquareError(`Square answered ${res.status} for ${path.split('?')[0]} ${errors.map((e) => e.code).join(' ')}`.trim(), errors.map((e) => e.category ?? ''));
  }
  return (await res.json()) as T;
}

async function pages<T>(account: number, path: string, key: string, params: Record<string, string>): Promise<T[]> {
  const out: T[] = [];
  let cursor = '';
  do {
    const q = new URLSearchParams({ ...params, ...(cursor ? { cursor } : {}) });
    const r = await call<Record<string, unknown> & { cursor?: string }>(account, `${path}?${q}`);
    out.push(...((r[key] as T[] | undefined) ?? []));
    cursor = r.cursor ?? '';
  } while (cursor);
  return out;
}

/** Lists each account's locations. New ones start off unless they're NexCore or NexCore Coworking. */
export async function refreshLocations() {
  for (const account of squareAccounts()) {
    const { locations = [] } = await call<{ locations?: { id: string; name?: string; business_name?: string }[] }>(account, 'locations');
    for (const l of locations) {
      const name = l.name?.trim() || l.id;
      await sql`INSERT INTO square_locations (id, account, name, business, use) VALUES (${l.id}, ${account}, ${name}, ${l.business_name ?? ''}, ${OURS.includes(name.toLowerCase())})
                ON CONFLICT (id) DO UPDATE SET name = excluded.name, business = excluded.business, account = excluded.account`;
    }
  }
}

const inUse = async (id: string) => (await sql<{ account: number }>`SELECT account FROM square_locations WHERE id = ${id} AND use`)[0]?.account ?? null;

const digits = (p: string) => p.replace(/\D/g, '').slice(-10);

/**
 * Files a Square customer under one NexCore customer. The same person can have a
 * profile in each account, so email decides, then phone with the same name.
 */
async function linkCustomer(account: number, id: string) {
  if ((await sql`SELECT 1 FROM square_customers WHERE id = ${id}`)[0]) return;
  let c: SqCustomer;
  try {
    c = (await call<{ customer: SqCustomer }>(account, `customers/${id}`)).customer;
  } catch {
    return; // Deleted in Square. The payment is still recorded.
  }
  const email = c.email_address?.trim().toLowerCase() ?? '';
  const phone = digits(c.phone_number ?? '');
  const name = `${c.given_name ?? ''} ${c.family_name ?? ''}`.trim();
  const [match] = await sql<{ id: number }>`
    SELECT id FROM customers WHERE (${email} <> '' AND lower(email) = ${email})
      OR (${phone} <> '' AND ${name} <> '' AND right(regexp_replace(phone, '\\D', '', 'g'), 10) = ${phone} AND lower(name) = lower(${name})) ORDER BY id LIMIT 1`;
  // A bill sent to the person who pays belongs to the client they pay for.
  const [paysFor] = match || !email ? [] : await sql<{ id: number }>`SELECT c.id FROM customers c JOIN payers p ON p.id = c.payer_id WHERE lower(p.email) = ${email} ORDER BY c.id LIMIT 1`;
  const customer = match ?? paysFor ?? (await sql<{ id: number }>`INSERT INTO customers (name, company, email, phone) VALUES (${name || c.company_name || email}, ${c.company_name ?? ''}, ${email}, ${c.phone_number ?? ''}) RETURNING id`)[0]!;
  await sql`INSERT INTO square_customers (id, account, customer_id) VALUES (${id}, ${account}, ${customer.id}) ON CONFLICT DO NOTHING`;
}

const whatFrom = (names: (string | undefined)[]) => names.filter(Boolean).join(', ').slice(0, 200);

async function savePayment(account: number, p: Payment, names?: Map<string, string>) {
  if (p.customer_id) await linkCustomer(account, p.customer_id);
  let what = (p.order_id && names?.get(p.order_id)) || '';
  if (!names && p.order_id) {
    what = await call<{ order?: { line_items?: { name?: string }[] } }>(account, `orders/${p.order_id}`).then((r) => whatFrom((r.order?.line_items ?? []).map((l) => l.name)), () => '');
  }
  const card = p.card_details?.card;
  const method = card?.last_4 ? `${(card.card_brand ?? 'Card').replace(/_/g, ' ').toLowerCase()} ${card.last_4}` : (p.source_type ?? '').replace(/_/g, ' ').toLowerCase();
  await sql`
    INSERT INTO square_payments (id, location_id, square_customer, email, what, amount, refunded, status, method, receipt, at)
    VALUES (${p.id}, ${p.location_id}, ${p.customer_id ?? null}, ${p.buyer_email_address?.toLowerCase() ?? ''}, ${what || p.note || ''}, ${p.total_money?.amount ?? 0}, ${p.refunded_money?.amount ?? 0}, ${p.status}, ${method}, ${p.receipt_url ?? null}, ${p.created_at})
    ON CONFLICT (id) DO UPDATE SET square_customer = excluded.square_customer, email = excluded.email, what = CASE WHEN excluded.what = '' THEN square_payments.what ELSE excluded.what END, amount = excluded.amount, refunded = excluded.refunded, status = excluded.status, method = excluded.method, receipt = excluded.receipt`;
}

async function saveInvoice(account: number, i: Invoice) {
  const who = i.primary_recipient?.customer_id;
  if (who) await linkCustomer(account, who);
  const reqs = i.payment_requests ?? [];
  const sum = (k: 'computed_amount_money' | 'total_completed_amount_money') => reqs.reduce((t, r) => t + (r[k]?.amount ?? 0), 0);
  // The earliest part that still has money owing.
  const due = reqs.filter((r) => (r.total_completed_amount_money?.amount ?? 0) < (r.computed_amount_money?.amount ?? 0)).map((r) => r.due_date).filter(Boolean).sort()[0] ?? reqs.at(-1)?.due_date ?? null;
  // Square numbers repeating invoices "…-R-0001", "…-R-0002"; memberships bought online carry a subscription.
  const repeat = /^(.+)-R-\d+$/.exec(i.invoice_number ?? '');
  const series = i.subscription_id ? `sub:${i.subscription_id}` : repeat ? `${i.location_id}:${repeat[1]}` : null;
  const auto = reqs.map((r) => r.automatic_payment_source).find((x) => x && x !== 'NONE');
  const autopay = !reqs.length ? null : auto === 'CARD_ON_FILE' ? 'card' : auto === 'BANK_ON_FILE' ? 'bank' : 'none';
  await sql`
    INSERT INTO square_invoices (id, location_id, square_customer, number, title, status, total, paid, due, link, series, autopay, created_at)
    VALUES (${i.id}, ${i.location_id}, ${who ?? null}, ${i.invoice_number ?? ''}, ${i.title ?? ''}, ${i.status}, ${sum('computed_amount_money')}, ${sum('total_completed_amount_money')}, ${due}, ${i.public_url ?? null}, ${series}, ${autopay}, ${i.created_at})
    ON CONFLICT (id) DO UPDATE SET square_customer = excluded.square_customer, number = excluded.number, title = excluded.title, status = excluded.status, total = excluded.total, paid = excluded.paid, due = excluded.due, link = excluded.link, series = excluded.series, autopay = excluded.autopay`;
  // A bill we sent for extra room time.
  if (i.status === 'PAID' || i.status === 'CANCELED') await sql`UPDATE room_bookings SET billing = ${i.status === 'PAID' ? 'charged' : 'waived'} WHERE bill_ref = ${i.id} AND billing = 'billed'`;
}

async function saveDeposit(d: Payout) {
  await sql`INSERT INTO square_deposits (id, location_id, amount, status, arrives, at) VALUES (${d.id}, ${d.location_id}, ${d.amount_money?.amount ?? 0}, ${d.status}, ${d.arrival_date ?? null}, ${d.created_at})
            ON CONFLICT (id) DO UPDATE SET amount = excluded.amount, status = excluded.status, arrives = excluded.arrives`;
}

/** Brings in payments, invoices and deposits for the chosen locations. The first run goes back a year. */
export async function syncSquare(): Promise<number> {
  await refreshLocations();
  const locations = await sql<{ id: string; account: number; synced_at: Date | null }>`SELECT id, account, synced_at FROM square_locations WHERE use ORDER BY id`;
  let seen = 0;
  for (const l of locations.filter((x) => token(x.account))) {
    const started = new Date();
    // Refunds and late captures change older payments, so each run looks back 45 days.
    const from = new Date(l.synced_at ? l.synced_at.getTime() - 45 * 86_400_000 : started.getTime() - 365 * 86_400_000).toISOString();
    const payments = await pages<Payment>(l.account, 'payments', 'payments', { location_id: l.id, begin_time: from, limit: '100' });
    const names = new Map<string, string>();
    const orders = [...new Set(payments.map((p) => p.order_id).filter(Boolean))] as string[];
    for (let i = 0; i < orders.length; i += 100) {
      const r = await call<{ orders?: { id: string; line_items?: { name?: string }[] }[] }>(l.account, 'orders/batch-retrieve', { location_id: l.id, order_ids: orders.slice(i, i + 100) });
      for (const o of r.orders ?? []) names.set(o.id, whatFrom((o.line_items ?? []).map((x) => x.name)));
    }
    for (const p of payments) await savePayment(l.account, p, names);
    for (const i of await pages<Invoice>(l.account, 'invoices', 'invoices', { location_id: l.id, limit: '200' })) await saveInvoice(l.account, i);
    for (const d of await pages<Payout>(l.account, 'payouts', 'payouts', { location_id: l.id, begin_time: from, limit: '100' })) await saveDeposit(d);
    await sql`UPDATE square_locations SET synced_at = ${started} WHERE id = ${l.id}`;
    seen += payments.length;
  }
  return seen;
}

/** Copies what's for sale in Square's item list. Things already here keep the price and details set here. */
export async function importItems(by: number): Promise<number> {
  let added = 0;
  const locs = await sql<{ id: string; account: number }>`SELECT id, account FROM square_locations WHERE use`;
  for (const account of squareAccounts()) {
    interface Obj { id: string; is_deleted?: boolean; present_at_all_locations?: boolean; present_at_location_ids?: string[]; item_data?: { name?: string; description_plaintext?: string; is_archived?: boolean; variations?: { id: string; is_deleted?: boolean; item_variation_data?: { name?: string; price_money?: Money } }[] } }
    for (const o of await pages<Obj>(account, 'catalog/list', 'objects', { types: 'ITEM' })) {
      const d = o.item_data;
      if (o.is_deleted || !d?.name || d.is_archived) continue;
      const mine = locs.filter((l) => l.account === account && (o.present_at_all_locations || o.present_at_location_ids?.includes(l.id)));
      if (!mine.length) continue;
      const vs = (d.variations ?? []).filter((v) => !v.is_deleted);
      for (const v of vs) {
        const kind = v.item_variation_data?.name;
        const name = vs.length > 1 && kind && kind !== 'Regular' ? `${d.name}, ${kind}` : d.name;
        const [row] = await sql`INSERT INTO items (name, about, price, location_id, square_id, updated_by) VALUES (${name.slice(0, 160)}, ${(d.description_plaintext ?? '').slice(0, 1000)}, ${v.item_variation_data?.price_money?.amount ?? 0}, ${mine.length === 1 ? mine[0]!.id : null}, ${v.id}, ${by}) ON CONFLICT DO NOTHING RETURNING id`;
        if (row) added++;
      }
    }
  }
  return added;
}

/* ---------- Live updates from Square ---------- */

/** Which account signed this message, or null if neither did. */
export function signedBy(url: string, body: string, signature: string): number | null {
  for (const n of [1, 2]) {
    const key = (n === 2 ? process.env.SQUARE_WEBHOOK_KEY_2 : process.env.SQUARE_WEBHOOK_KEY)?.trim();
    if (!key || !token(n)) continue;
    const want = createHmac('sha256', key).update(url + body).digest();
    const got = Buffer.from(signature, 'base64');
    if (got.length === want.length && timingSafeEqual(got, want)) return n;
  }
  return null;
}

/** The message only says what changed; the current record is read back from Square. */
export async function applyEvent(account: number, type: string, object: Record<string, { id?: string; payment_id?: string; location_id?: string }>) {
  const paymentId = type.startsWith('payment.') ? object.payment?.id : type.startsWith('refund.') ? object.refund?.payment_id : undefined;
  if (paymentId) {
    const { payment } = await call<{ payment: Payment }>(account, `payments/${paymentId}`);
    if ((await inUse(payment.location_id)) !== account) return;
    await savePayment(account, payment);
    if (payment.order_id && payment.status === 'COMPLETED') await confirmGuest(payment.order_id);
  } else if (type.startsWith('invoice.') && object.invoice?.id) {
    if (type === 'invoice.deleted') return void (await sql`DELETE FROM square_invoices WHERE id = ${object.invoice.id}`);
    const { invoice } = await call<{ invoice: Invoice }>(account, `invoices/${object.invoice.id}`);
    if ((await inUse(invoice.location_id)) === account) await saveInvoice(account, invoice);
  } else if (type.startsWith('payout.') && object.payout?.id) {
    const { payout } = await call<{ payout: Payout }>(account, `payouts/${object.payout.id}`);
    if ((await inUse(payout.location_id)) === account) await saveDeposit(payout);
  }
}

/* ---------- Guests paying for a room ---------- */

/** The NexCore Coworking location, or null when Square isn't connected. */
async function coworking(): Promise<{ id: string; account: number } | null> {
  const find = async () => (await sql<{ id: string; account: number }>`SELECT id, account FROM square_locations WHERE use AND lower(name) = 'nexcore coworking'`).find((l) => token(l.account)) ?? null;
  const l = await find();
  if (l || !squareAccounts().length) return l;
  await refreshLocations();
  return find();
}
/** A location by ID, or NexCore Coworking when none is given. */
async function place(id?: string): Promise<{ id: string; account: number }> {
  const l = id ? (await sql<{ id: string; account: number }>`SELECT id, account FROM square_locations WHERE id = ${id} AND use`).find((x) => token(x.account)) : await coworking();
  if (!l) throw new Error('Square isn’t connected.');
  return l;
}
export const canTakePayment = async () => (await coworking().catch(() => null)) !== null;

/** A one-time Square checkout page. */
export async function checkoutPage(o: { key: string; name: string; cents: number; email: string; back: string }): Promise<{ url: string; link: string; order: string }> {
  const l = await coworking();
  if (!l) throw new Error('Square isn’t connected.');
  const r = await call<{ payment_link: { id: string; url: string; order_id: string } }>(l.account, 'online-checkout/payment-links', {
    idempotency_key: o.key,
    quick_pay: { name: o.name, price_money: { amount: o.cents, currency: 'USD' }, location_id: l.id },
    checkout_options: { redirect_url: o.back, allow_tipping: false },
    pre_populated_data: { buyer_email: o.email },
  });
  return { url: r.payment_link.url, link: r.payment_link.id, order: r.payment_link.order_id };
}

/**
 * A Square invoice they can pay by card or by bank (ACH). Pay links can't take bank payments, invoices can.
 * Gives back the invoice's page so they can pay it on the tablet right now.
 */
export async function bankInvoice(o: { key: string; name: string; cents: number; email: string; who: string }): Promise<string> {
  const l = await coworking();
  if (!l) throw new Error('Square isn’t connected.');
  const [customer] = await coworkingCustomer(o.who, o.email.toLowerCase());
  const { order } = await call<{ order: { id: string } }>(l.account, 'orders', { idempotency_key: `${o.key}-o`, order: { location_id: l.id, customer_id: customer, line_items: [{ name: o.name, quantity: '1', base_price_money: { amount: o.cents, currency: 'USD' } }] } });
  const day = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Chicago' });
  const { invoice } = await call<{ invoice: { id: string; version: number } }>(l.account, 'invoices', { idempotency_key: `${o.key}-i`, invoice: { location_id: l.id, order_id: order.id, primary_recipient: { customer_id: customer }, title: o.name, delivery_method: 'SHARE_MANUALLY', payment_requests: [{ request_type: 'BALANCE', due_date: day }], accepted_payment_methods: { card: true, bank_account: true } } });
  const { invoice: live } = await call<{ invoice: { public_url?: string } }>(l.account, `invoices/${invoice.id}/publish`, { idempotency_key: `${o.key}-p`, version: invoice.version });
  if (!live.public_url) throw new Error('No invoice page came back.');
  return live.public_url;
}

/** What the payment form on our own pages needs: Square's app id and the coworking location. Both are public. */
export async function payForm(): Promise<{ app: string; location: string } | null> {
  const l = await coworking();
  if (!l) return null;
  const r = await fetch(`${API}/oauth2/token/status`, { method: 'POST', headers: { authorization: `Bearer ${token(l.account)}`, 'square-version': VERSION, 'content-type': 'application/json' }, body: '{}', next: { revalidate: 86400 } }).catch(() => null);
  const j = r?.ok ? ((await r.json()) as { client_id?: string }) : null;
  return j?.client_id ? { app: j.client_id, location: l.id } : null;
}

/** Charges a card or bank token from that form. The webhook records it like any other payment. */
export async function chargeToken(o: { key: string; token: string; cents: number; name: string; email: string; who: string; buyer?: string; save?: boolean }): Promise<{ ok: boolean; pending: boolean; saved?: boolean; error?: string }> {
  const l = await coworking();
  if (!l) return { ok: false, pending: false, error: 'Square isn’t connected.' };
  const [customer] = await coworkingCustomer(o.who, o.email.toLowerCase());
  try {
    const { payment } = await call<{ payment: { id: string; status: string } }>(l.account, 'payments', {
      idempotency_key: o.key, source_id: o.token, location_id: l.id, customer_id: customer, buyer_email_address: o.email,
      amount_money: { amount: o.cents, currency: 'USD' }, autocomplete: true, note: o.name.slice(0, 500), ...(o.buyer ? { verification_token: o.buyer } : {}),
    });
    const ok = payment.status !== 'FAILED' && payment.status !== 'CANCELED';
    let saved = false;
    // Kept on their Square customer, so monthly autopay uses it.
    if (ok && o.save && payment.id) saved = await call(l.account, 'cards', { idempotency_key: `${o.key}-save`, source_id: payment.id, card: { customer_id: customer } }).then(() => true, () => false);
    return { ok, pending: payment.status === 'PENDING', saved };
  } catch (e) {
    return { ok: false, pending: false, error: e instanceof Error ? e.message : 'Square said no.' };
  }
}

/** True once the order is paid in full. */
export async function orderPaid(order: string): Promise<boolean> {
  const l = await coworking();
  if (!l) return false;
  const { order: o } = await call<{ order?: { net_amount_due_money?: Money; tenders?: unknown[]; state?: string } }>(l.account, `orders/${order}`);
  return Boolean(o && o.state !== 'CANCELED' && o.tenders?.length && (o.net_amount_due_money?.amount ?? 0) === 0);
}

/* ---------- Members paying for extra room time ---------- */

/** Their Square customer IDs in the coworking account, by exact email. Added if they're new. */
export const coworkingCustomer = (name: string, email: string) => squareCustomer(undefined, name, email);
export async function squareCustomer(location: string | undefined, name: string, email: string): Promise<string[]> {
  const l = await place(location);
  const { customers = [] } = await call<{ customers?: { id: string; email_address?: string }[] }>(l.account, 'customers/search', { query: { filter: { email_address: { exact: email } } }, limit: 20 });
  const ids = customers.filter((c) => c.email_address?.trim().toLowerCase() === email).map((c) => c.id);
  if (ids.length) return ids;
  const [given, ...rest] = name.split(' ');
  const { customer } = await call<{ customer: { id: string } }>(l.account, 'customers', { idempotency_key: `member-${createHash('sha256').update(email).digest('hex').slice(0, 32)}`, given_name: given, family_name: rest.join(' '), email_address: email });
  return [customer.id];
}

/** The newest saved card that hasn't expired. */
export async function cardOnFile(customers: string[], location?: string): Promise<{ card: string; customer: string } | null> {
  const l = await place(location);
  const now = new Date().getUTCFullYear() * 12 + new Date().getUTCMonth() + 1;
  const all: { id: string; customer: string; created_at?: string }[] = [];
  for (const customer of customers) {
    const { cards = [] } = await call<{ cards?: { id: string; enabled?: boolean; created_at?: string; exp_year?: number; exp_month?: number }[] }>(l.account, `cards?${new URLSearchParams({ customer_id: customer })}`);
    all.push(...cards.filter((c) => c.enabled !== false && (!c.exp_year || c.exp_year * 12 + (c.exp_month ?? 12) >= now)).map((c) => ({ id: c.id, customer, created_at: c.created_at })));
  }
  const best = all.sort((a, b) => (b.created_at ?? '').localeCompare(a.created_at ?? ''))[0];
  return best ? { card: best.id, customer: best.customer } : null;
}

/** The payment's ID, or null when the card was declined. Anything unclear throws, and the same key is tried again. */
export async function chargeCard(o: { key: string; cents: number; what: string; email: string; card: string; customer: string; location?: string }): Promise<string | null> {
  const l = await place(o.location);
  try {
    const { payment } = await call<{ payment: { id: string; status: string } }>(l.account, 'payments', {
      idempotency_key: `${o.key}-card`, source_id: o.card, customer_id: o.customer, location_id: l.id, amount_money: { amount: o.cents, currency: 'USD' },
      autocomplete: true, note: o.what.slice(0, 500), reference_id: o.key, buyer_email_address: o.email, customer_details: { customer_initiated: false, seller_keyed_in: false },
    });
    if (payment.status === 'COMPLETED') return payment.id;
    if (payment.status === 'FAILED' || payment.status === 'CANCELED') return null;
    throw new Error(`Payment is ${payment.status}`);
  } catch (e) {
    if (e instanceof SquareError && e.kinds.includes('PAYMENT_METHOD_ERROR')) return null;
    throw e;
  }
}

export async function invoiceStatus(id: string, location: string): Promise<string> {
  const l = await place(location);
  return (await call<{ invoice: Invoice }>(l.account, `invoices/${id}`)).invoice.status;
}

/** How a bill stands this minute, and the page where it can be paid. */
export async function invoiceNow(id: string, location: string): Promise<{ status: string; url: string | null; owed: number | null }> {
  const l = await place(location);
  const { invoice: i } = await call<{ invoice: Invoice }>(l.account, `invoices/${encodeURIComponent(id)}`);
  const sum = (k: 'computed_amount_money' | 'total_completed_amount_money') => (i.payment_requests ?? []).reduce((t, r) => t + (r[k]?.amount ?? 0), 0);
  return { status: i.status, url: i.public_url?.startsWith('https://') ? i.public_url : null, owed: i.payment_requests?.length ? sum('computed_amount_money') - sum('total_completed_amount_money') : null };
}

/** Square emails them a bill, due in 7 days unless a date is given. Returns its ID. */
export async function sendBill(o: { key: string; cents: number; what: string; customer: string; location?: string; title?: string; due?: string }): Promise<string> {
  const l = await place(o.location);
  const { order } = await call<{ order: { id: string } }>(l.account, 'orders', {
    idempotency_key: `${o.key}-order`,
    order: { location_id: l.id, customer_id: o.customer, reference_id: o.key, line_items: [{ name: o.what.slice(0, 500), quantity: '1', base_price_money: { amount: o.cents, currency: 'USD' } }] },
  });
  const due = o.due ?? new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago' }).format(new Date(Date.now() + 7 * 86_400_000));
  const { invoice } = await call<{ invoice: Invoice & { version: number } }>(l.account, 'invoices', {
    idempotency_key: `${o.key}-bill-${due}`,
    invoice: {
      location_id: l.id, order_id: order.id, primary_recipient: { customer_id: o.customer }, title: o.title ?? 'Extra room time', delivery_method: 'EMAIL',
      payment_requests: [{ request_type: 'BALANCE', due_date: due }], accepted_payment_methods: { card: true, bank_account: true },
    },
  });
  await call(l.account, `invoices/${invoice.id}/publish`, { version: invoice.version, idempotency_key: `${o.key}-publish` });
  return invoice.id;
}
