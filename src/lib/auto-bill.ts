import 'server-only';
import { roomName, whenText } from './rooms';
import { cardOnFile, chargeCard, coworkingCustomer, sendBill } from './square';
import { sql } from './staff/db';

/**
 * Charges members for room time past their free hours, and for office days
 * (Jim, December 22, 2026). Runs after the booking ends, so leaving early
 * lowers it first. Their saved card is charged; with no card, or if it's
 * declined, Square emails them a bill due in 7 days.
 *
 * Only for bookings made on the live site while this was on and the page said so.
 */
export async function autoBillOn(): Promise<boolean> {
  if (process.env.VERCEL_ENV !== 'production') return false;
  return autoBillSetting();
}
export async function autoBillSetting(): Promise<boolean> {
  const [r] = await sql<{ value: { on?: boolean } }>`SELECT value FROM settings WHERE key = 'auto_bill'`;
  return r?.value.on === true;
}

/** What the booking page says about paying, or the plain version when this is off. */
export async function billWords(member: number) {
  if (!(await autoBillOn())) return { auto: false, words: 'added to your bill.' };
  const [m] = await sql<{ addon: boolean; payer: boolean }>`
    SELECT m.plan = 'addon' AS addon, EXISTS (SELECT 1 FROM customers c WHERE c.payer_id IS NOT NULL AND lower(c.email) = lower(coalesce(o.email, m.email))) AS payer
    FROM member_accounts m LEFT JOIN member_accounts o ON o.id = m.under AND m.plan = 'addon' WHERE m.id = ${member}`;
  if (m?.payer) return { auto: true, words: 'billed by email to the person who pays your bills, after your time ends.' };
  return { auto: true, words: m?.addon ? 'billed to your main member by email after your time ends.' : 'charged to the card you have on file after your time ends. No card on file? We’ll email you a bill.' };
}

const TRIES = 6;

export async function billExtras(): Promise<number> {
  if (!(await autoBillOn())) return 0;
  // Marked before anything goes to Square. A run that dies is picked up again, and
  // the same key goes to Square each time, so nobody is ever charged twice.
  const rows = await sql<{ id: number; room: string; starts: Date; ends: Date; charge: number; bill_tries: number; name: string; email: string; own: boolean }>`
    UPDATE room_bookings r SET billing = 'sending', bill_at = now(), bill_tries = r.bill_tries + 1
    FROM (SELECT b.id, coalesce(y.name, o.name, m.name) AS name, lower(coalesce(y.email, o.email, m.email)) AS email, o.id IS NULL AND y.id IS NULL AS own FROM room_bookings b
          JOIN member_accounts m ON m.id = b.member_id LEFT JOIN member_accounts o ON o.id = m.under AND m.plan = 'addon'
          LEFT JOIN payers y ON y.id = (SELECT c.payer_id FROM customers c WHERE c.payer_id IS NOT NULL AND lower(c.email) = lower(coalesce(o.email, m.email)) ORDER BY c.id LIMIT 1)
          WHERE b.bill_ok AND b.canceled_at IS NULL AND b.charge > 0 AND b.ends < now() - interval '5 minutes'
            AND (b.billing = 'owed' OR (b.billing = 'sending' AND b.bill_at < now() - interval '10 minutes'))
          ORDER BY b.ends LIMIT 10 FOR UPDATE OF b SKIP LOCKED) q
    WHERE r.id = q.id RETURNING r.id, r.room, r.starts, r.ends, r.charge, r.bill_tries, q.name, q.email, q.own`;
  let done = 0;
  for (const b of rows) {
    try {
      const what = `${roomName(b.room)}, ${whenText(b.starts.getTime(), (b.ends.getTime() - b.starts.getTime()) / 60_000)}`;
      const customer = await coworkingCustomer(b.name, b.email);
      // Nobody can agree to a charge on someone else's card, so that goes out as a bill.
      const card = b.own ? await cardOnFile(customer) : null;
      const paid = card ? await chargeCard({ key: `extra-${b.id}`, cents: b.charge, what, email: b.email, ...card }) : null;
      if (paid) await sql`UPDATE room_bookings SET billing = 'charged', bill_ref = ${paid}, bill_note = 'Charged to their card' WHERE id = ${b.id} AND billing = 'sending'`;
      else {
        const bill = await sendBill({ key: `extra-${b.id}`, cents: b.charge, what, customer: customer[0]! });
        await sql`UPDATE room_bookings SET billing = 'billed', bill_ref = ${bill}, bill_note = ${card ? 'Card declined, so a bill was emailed' : 'Bill emailed'} WHERE id = ${b.id} AND billing = 'sending'`;
      }
      done++;
    } catch (e) {
      console.error('[auto bill]', b.id, e instanceof Error ? e.message : e);
      if (b.bill_tries >= TRIES) await sql`UPDATE room_bookings SET billing = 'owed', bill_ok = false, bill_note = 'Square didn’t take this one. Look in Square first, then charge it by hand.' WHERE id = ${b.id} AND billing = 'sending'`;
    }
  }
  return done;
}
