'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requireOwner } from '@/lib/staff/auth';
import { sql } from '@/lib/staff/db';
import { today } from '@/lib/ticker';

export type AutoState = { error?: string; ok?: string } | undefined;
const num = z.coerce.number().int().positive().max(2_000_000_000);
const fresh = () => { revalidatePath('/staff', 'layout'); revalidatePath('/member', 'layout'); };

/** Puts one service on auto bill, or takes it off. */
export async function setAuto(_: AutoState, f: FormData): Promise<AutoState> {
  await requireOwner();
  const id = num.parse(f.get('id'));
  if (f.get('on') !== 'yes') {
    await sql`UPDATE comps SET auto_from = NULL WHERE id = ${id}`;
    fresh();
    return { ok: 'Off auto bill.' };
  }
  const from = String(f.get('from') ?? '');
  if (!/^20\d\d-\d\d-\d\d$/.test(from) || Number.isNaN(Date.parse(from)) || !new Date(from).toISOString().startsWith(from) || from < today()) return { error: 'Pick the next due date, today or later.' };
  if (f.get('agreed') !== 'on') return { error: 'Check that they agreed to be charged automatically.' };
  const [l] = await sql<{ customer_id: number | null; location_id: string | null; value: number; comped: boolean; email: string | null }>`SELECT k.customer_id, k.location_id, k.value, k.comped, coalesce(y.email, nullif(c.email, '')) AS email FROM comps k LEFT JOIN customers c ON c.id = k.customer_id LEFT JOIN payers y ON y.id = c.payer_id WHERE k.id = ${id} AND k.ended IS NULL`;
  if (!l?.customer_id || !l.location_id || !l.value || l.comped) return { error: 'It needs a price and a business first, and it can’t be comped.' };
  if (!l.email) return { error: 'There’s no email on their record. Add one in Square first.' };
  // Two systems must never bill for the same thing.
  const old = await sql<{ title: string }>`
    SELECT DISTINCT i.title FROM square_invoices i JOIN square_customers sc ON sc.id = i.square_customer
    WHERE sc.customer_id = ${l.customer_id} AND i.location_id = ${l.location_id} AND i.series IS NOT NULL
      AND ((i.status IN ('UNPAID', 'PARTIALLY_PAID', 'SCHEDULED', 'PAYMENT_PENDING') AND i.due >= (now() AT TIME ZONE 'America/Chicago')::date) OR (i.series LIKE 'sub:%' AND i.created_at > now() - interval '40 days' AND i.status <> 'CANCELED'))`;
  if (old.length) return { error: `Square is still billing them for ${old.map((o) => o.title || 'something').join(', ')}. End that in Square, press “Get the latest from Square” under Money, then turn this on.` };
  await sql`UPDATE comps SET auto_from = ${from} WHERE id = ${id}`;
  fresh();
  return { ok: 'On auto bill.' };
}

export async function setBilling(f: FormData) {
  const me = await requireOwner();
  await sql`INSERT INTO settings (key, value, updated_by) VALUES ('billing', ${JSON.stringify({ on: f.get('on') === 'yes' })}::jsonb, ${me.id}) ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_by = excluded.updated_by, updated_at = now()`;
  fresh();
}

export async function chargeAction(f: FormData) {
  await requireOwner();
  const id = num.parse(f.get('id'));
  const to = z.enum(['restore', 'suspend', 'retry', 'paid', 'cancel']).parse(f.get('to'));
  if (to === 'restore') await sql`UPDATE charges SET forgiven_at = now() WHERE id = ${id}`;
  if (to === 'suspend') await sql`UPDATE charges SET forgiven_at = NULL, suspended_at = coalesce(suspended_at, now()) WHERE id = ${id} AND state NOT IN ('paid', 'canceled')`;
  // The same key goes to Square, so one that did go through isn't charged twice.
  if (to === 'retry') await sql`UPDATE charges SET state = 'new', errors = 0, next_at = now(), note = '' WHERE id = ${id} AND state IN ('stuck', 'declined')`;
  if (to === 'paid') await sql`UPDATE charges SET state = 'paid', paid_at = now(), note = CASE WHEN state = 'billed' THEN 'Marked paid by hand. Cancel the bill in Square too.' ELSE 'Marked paid by hand' END WHERE id = ${id} AND state IN ('stuck', 'declined', 'billed')`;
  if (to === 'cancel') await sql`UPDATE charges SET state = 'canceled', note = 'Let go' WHERE id = ${id} AND state IN ('new', 'stuck', 'declined')`;
  fresh();
}
