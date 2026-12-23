'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { commissions } from '@/lib/commission';
import { usd } from '@/lib/money';
import { requireOwner } from '@/lib/staff/auth';
import { withLock } from '@/lib/staff/db';
import { today } from '@/lib/ticker';

type S = { error?: string; ok?: string } | undefined;

/** Writes down that someone was paid. It moves no money. */
export async function markPaid(_: S, f: FormData): Promise<S> {
  const me = await requireOwner();
  const p = z.object({ kind: z.enum(['staff', 'partner']), name: z.string().min(1).max(200), amount: z.coerce.number().int().positive(), day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), how: z.string().trim().max(120) }).safeParse({ kind: f.get('kind'), name: f.get('name'), amount: f.get('amount'), day: f.get('day'), how: f.get('how') ?? '' });
  if (!p.success || Number.isNaN(Date.parse(p.data.day)) || p.data.day > today()) return { error: 'Pick the day you paid them. It can’t be in the future.' };
  const { kind, name, amount, day, how } = p.data;
  const r = await withLock('commissions', async (q): Promise<S> => {
    const { parts } = await commissions(q);
    const due = parts.filter((x) => x.kind === kind && x.name.toLowerCase() === name.toLowerCase() && x.earned !== x.paid);
    const total = due.reduce((t, x) => t + x.earned - x.paid, 0);
    if (total !== amount) return { error: `The amount changed to ${usd(total)}. Nothing was marked. Check it and press it again.` };
    const [o] = await q<{ id: number }>`INSERT INTO commission_payouts (kind, name, amount, paid_on, how, by) VALUES (${kind}, ${name}, ${amount}, ${day}, ${how}, ${me.id}) RETURNING id`;
    const ids = new Set(due.map((x) => x.payment));
    const fix = parts.filter((x) => ids.has(x.payment)).map((x) => ({ payment_id: x.payment, kind: x.kind, name: x.name, pct: x.pct }));
    await q`INSERT INTO commission_splits (payment_id, kind, name, pct) SELECT payment_id, kind, name, pct FROM jsonb_to_recordset(${JSON.stringify(fix)}::jsonb) AS x(payment_id text, kind text, name text, pct int) ON CONFLICT DO NOTHING`;
    await q`INSERT INTO commission_payout_lines (payout_id, payment_id, amount) SELECT ${o!.id}, payment_id, amount FROM jsonb_to_recordset(${JSON.stringify(due.map((x) => ({ payment_id: x.payment, amount: x.earned - x.paid })))}::jsonb) AS x(payment_id text, amount int)`;
    return { ok: `Marked ${name} paid, ${usd(amount)}.` };
  });
  revalidatePath('/staff', 'layout');
  return r;
}

export async function undoPaid(f: FormData) {
  await requireOwner();
  const id = z.coerce.number().int().positive().parse(f.get('id'));
  await withLock('commissions', async (q) => {
    await q`UPDATE commission_payouts SET undone_at = now() WHERE id = ${id} AND undone_at IS NULL`;
    // Payments with nothing paid out any more go back to following who the client is assigned to.
    await q`DELETE FROM commission_splits s WHERE s.payment_id IN (SELECT payment_id FROM commission_payout_lines WHERE payout_id = ${id}) AND NOT EXISTS (SELECT 1 FROM commission_payout_lines l JOIN commission_payouts o ON o.id = l.payout_id AND o.undone_at IS NULL WHERE l.payment_id = s.payment_id)`;
  });
  revalidatePath('/staff', 'layout');
}
