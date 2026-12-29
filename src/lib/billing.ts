import 'server-only';
import { mail, sendEmail } from './email';
import { invoicePath } from './invoice';
import { usd } from './money';
import { cardOnFile, chargeCard, invoiceStatus, sendBill, squareCustomer } from './square';
import { sql, withLock } from './staff/db';
import { today } from './ticker';

/**
 * NexCore's own recurring billing (Jim, December 22, 2026). Each client gets one
 * invoice from us; what's due is collected as one charge per business, so each
 * business's money lands in its own Square location.
 *
 * Runs only on the live site, only once an owner turns it on, and only for
 * services an owner put on auto bill.
 *
 * If a card is declined it's tried again on each of the next three days. Then
 * Square emails a bill and their membership is suspended until it's paid.
 *
 * When someone else pays a client's bills (lib/payer.ts), the bills, the notices
 * and the card charged are all that person's.
 */
export const GRACE_DAYS = 3;
const ERRORS = 6;

export async function billingSetting(): Promise<boolean> {
  return (await sql<{ value: { on?: boolean } }>`SELECT value FROM settings WHERE key = 'billing'`)[0]?.value.on === true;
}
export const billingOn = async () => process.env.VERCEL_ENV === 'production' && (await billingSetting());

/** Every date a line falls due, from the day it went on auto bill. */
const DUE = `
  SELECT k.id AS line, k.customer_id AS client, k.location_id AS location, k.what, comp_value(k.id, k.value, d.day) AS value, d.day FROM comps k
  JOIN LATERAL (SELECT (k.auto_from + CASE WHEN k.every = 'year' THEN make_interval(years => n) ELSE make_interval(months => n) END)::date AS day
    FROM generate_series(0, CASE WHEN k.every = 'once' THEN 0 ELSE 400 END) n) d ON true
  WHERE k.auto_from IS NOT NULL AND NOT k.comped AND k.value > 0 AND k.customer_id IS NOT NULL AND k.location_id IS NOT NULL AND (k.ended IS NULL OR d.day < k.ended)`;
export interface DueLine { line: number; client: number; location: string; what: string; value: number; day: string }

/** What's coming, for the owner to look over. */
export async function comingUp(days: number): Promise<(DueLine & { name: string; place: string })[]> {
  return sql.raw(`SELECT q.line, q.client, q.location, q.what, q.value, to_char(q.day, 'YYYY-MM-DD') AS day, coalesce(nullif(c.company, ''), c.name) AS name, l.name AS place
    FROM (${DUE}) q JOIN customers c ON c.id = q.client JOIN square_locations l ON l.id = q.location
    WHERE q.day >= $1::date AND q.day <= $1::date + $2::int AND NOT EXISTS (SELECT 1 FROM charge_lines x WHERE x.line = q.line AND x.due = q.day) ORDER BY q.day, 7`, [today(), days]);
}

/** One charge per client, business and due date. A line can only ever be on one charge for a date. */
async function makeCharges() {
  await withLock('billing', async (tx) => {
    // Looks back a week, so a day the site was down is caught up and nothing older is.
    const lines = await tx.raw<DueLine>(`SELECT q.line, q.client, q.location, q.what, q.value, to_char(q.day, 'YYYY-MM-DD') AS day FROM (${DUE}) q
      WHERE q.day <= $1::date AND q.day > $1::date - 7 AND NOT EXISTS (SELECT 1 FROM charge_lines x WHERE x.line = q.line AND x.due = q.day) ORDER BY q.line`, [today()]);
    const groups = new Map<string, DueLine[]>();
    for (const l of lines) groups.set(`${l.client}|${l.location}|${l.day}`, [...(groups.get(`${l.client}|${l.location}|${l.day}`) ?? []), l]);
    for (const g of groups.values()) {
      const [c] = await tx<{ id: number }>`INSERT INTO charges (customer_id, location_id, due, cents, what) VALUES (${g[0]!.client}, ${g[0]!.location}, ${g[0]!.day}, ${g.reduce((t, l) => t + l.value, 0)}, ${g.map((l) => l.what).join(', ').slice(0, 480)}) RETURNING id`;
      for (const l of g) await tx`INSERT INTO charge_lines (charge, line, due, what, cents) VALUES (${c!.id}, ${l.line}, ${l.day}, ${l.what}, ${l.value})`;
    }
  });
}

interface Work { id: number; customer_id: number; location_id: string; due: string; cents: number; what: string; attempt: number; errors: number; name: string; email: string; month: string; payer: boolean; member: string }

async function collect(c: Work) {
  if (!c.email) return void (await sql`UPDATE charges SET state = 'stuck', note = 'No email on their record. Add one, then try again.' WHERE id = ${c.id}`);
  try {
    const ids = await squareCustomer(c.location_id, c.name, c.email);
    const card = await cardOnFile(ids, c.location_id);
    const link = c.payer ? '/pay' : await invoicePath(c.customer_id, c.month);
    if (!card) {
      const bill = await sendBill({ key: `rec-${c.id}`, cents: c.cents, what: c.what, customer: ids[0]!, location: c.location_id, title: 'NexCore invoice', due: c.due < today() ? today() : c.due });
      await sql`UPDATE charges SET state = 'billed', ref = ${bill}, note = 'No card on file, so Square emailed a bill' WHERE id = ${c.id} AND state = 'sending'`;
      return;
    }
    const paid = await chargeCard({ key: `rec-${c.id}-${c.attempt}`, cents: c.cents, what: c.what, email: c.email, location: c.location_id, ...card });
    if (paid) return void (await sql`UPDATE charges SET state = 'paid', ref = ${paid}, note = 'Charged to their card', paid_at = now() WHERE id = ${c.id} AND state = 'sending'`);
    if (c.attempt <= GRACE_DAYS) {
      await sql`UPDATE charges SET state = 'declined', attempt = attempt + 1, next_at = now() + interval '1 day', note = ${`Card declined ${c.attempt === 1 ? 'once' : `${c.attempt} times`}`} WHERE id = ${c.id} AND state = 'sending'`;
      if (c.attempt === 1) await sendEmail(mail.declined(c.id, c.email, c.name, usd(c.cents), c.what, link));
      return;
    }
    const bill = await sendBill({ key: `rec-${c.id}`, cents: c.cents, what: c.what, customer: ids[0]!, location: c.location_id, title: 'NexCore invoice', due: today() });
    await sql`UPDATE charges SET state = 'billed', ref = ${bill}, suspended_at = now(), note = 'Card declined for 3 days. Square emailed a bill.' WHERE id = ${c.id} AND state = 'sending'`;
    await sendEmail(mail.suspended(c.id, c.email, c.name, usd(c.cents), link));
    if (c.payer && c.member) await sendEmail(mail.memberPaused(c.id, c.member));
  } catch (e) {
    console.error('[billing]', c.id, e instanceof Error ? e.message : e);
    // Tried again with the same key, so an answer that got lost can't become a second charge.
    if (c.errors + 1 >= ERRORS) await sql`UPDATE charges SET state = 'stuck', note = 'Square didn’t give a clear answer. Look in Square before trying again.' WHERE id = ${c.id} AND state = 'sending'`;
    else await sql`UPDATE charges SET errors = errors + 1 WHERE id = ${c.id} AND state = 'sending'`;
  }
}

/** Bills Square emailed: paid ones clear, late ones get a notice and then a suspension. */
async function checkBills() {
  const open = await sql<{ id: number; ref: string; location_id: string; cents: number; customer_id: number; name: string; email: string; month: string; late: number; noticed: boolean; stopped: boolean; payer: boolean; member: string }>`
    UPDATE charges c SET checked_at = now() FROM customers p LEFT JOIN payers y ON y.id = p.payer_id WHERE p.id = c.customer_id AND c.id IN (SELECT id FROM charges WHERE state = 'billed' AND (checked_at IS NULL OR checked_at < now() - interval '1 hour') ORDER BY checked_at NULLS FIRST LIMIT 25)
    RETURNING c.id, c.ref, c.location_id, c.cents, c.customer_id, coalesce(y.name, p.name) AS name, coalesce(y.email, p.email) AS email, y.id IS NOT NULL AS payer, p.email AS member, to_char(c.due, 'YYYY-MM') AS month, (${today()}::date - c.due) AS late, c.noticed_at IS NOT NULL AS noticed, (c.suspended_at IS NOT NULL OR c.forgiven_at IS NOT NULL) AS stopped`;
  for (const b of open) {
    try {
      const s = await invoiceStatus(b.ref, b.location_id);
      if (s === 'PAID') await sql`UPDATE charges SET state = 'paid', paid_at = now() WHERE id = ${b.id} AND state = 'billed'`;
      else if (s === 'CANCELED') await sql`UPDATE charges SET state = 'canceled', note = 'Canceled in Square' WHERE id = ${b.id} AND state = 'billed'`;
      else if (s === 'PAYMENT_PENDING' || b.stopped) continue;
      else if (b.late >= GRACE_DAYS) {
        await sql`UPDATE charges SET suspended_at = now() WHERE id = ${b.id} AND state = 'billed'`;
        await sendEmail(mail.suspended(b.id, b.email, b.name, usd(b.cents), b.payer ? '/pay' : await invoicePath(b.customer_id, b.month)));
        if (b.payer && b.member) await sendEmail(mail.memberPaused(b.id, b.member));
      } else if (b.late >= 1 && !b.noticed) {
        await sql`UPDATE charges SET noticed_at = now() WHERE id = ${b.id}`;
        await sendEmail(mail.unpaid(b.id, b.email, b.name, usd(b.cents), b.payer ? '/pay' : await invoicePath(b.customer_id, b.month)));
      }
    } catch (e) {
      console.error('[billing check]', b.id, e instanceof Error ? e.message : e);
    }
  }
}

export async function runBilling(): Promise<number> {
  if (!(await billingOn())) return 0;
  // Nobody's card is charged in the middle of the night.
  const hour = Number(new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', hour: 'numeric', hourCycle: 'h23' }).format(new Date()));
  if (!process.env.BILLING_ANY_HOUR && (hour < 8 || hour >= 20)) return 0;
  await makeCharges();
  const work = await sql<Work>`
    UPDATE charges c SET state = 'sending', sent_at = now() FROM customers p LEFT JOIN payers y ON y.id = p.payer_id
    WHERE p.id = c.customer_id AND c.id IN (SELECT id FROM charges WHERE (state IN ('new', 'declined') AND next_at <= now()) OR (state = 'sending' AND sent_at < now() - interval '10 minutes') ORDER BY id LIMIT 15 FOR UPDATE SKIP LOCKED)
    RETURNING c.id, c.customer_id, c.location_id, to_char(c.due, 'YYYY-MM-DD') AS due, to_char(c.due, 'YYYY-MM') AS month, c.cents, c.what, c.attempt, c.errors, coalesce(y.name, p.name) AS name, lower(coalesce(y.email, p.email)) AS email, y.id IS NOT NULL AS payer, p.email AS member`;
  for (const c of work) await collect(c);
  await checkBills();
  return work.length;
}

/** Unpaid for 3 days. Covers a member's own account, or their main member's if they're an add-on. */
export const PAUSED = `
  SELECT m.id FROM member_accounts m LEFT JOIN member_accounts o ON o.id = m.under AND m.plan = 'addon' JOIN customers p ON lower(p.email) = lower(coalesce(o.email, m.email)) JOIN charges c ON c.customer_id = p.id
  WHERE c.suspended_at IS NOT NULL AND c.forgiven_at IS NULL AND c.state NOT IN ('paid', 'canceled')`;
export const isSuspended = async (member: number): Promise<boolean> => Boolean((await sql.raw(`${PAUSED} AND m.id = $1 LIMIT 1`, [member]))[0]);
export const SUSPENDED = 'Your membership is paused because a payment didn’t go through. Pay the bill we emailed you, or call us, and you’re back in.';
