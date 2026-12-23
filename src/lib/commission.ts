import 'server-only';
import { monthName } from './money';
import { sql, type Sql } from './staff/db';

/**
 * Commission, for as long as the client pays (Jim, December 22, 2026). The assigned staff
 * member gets 30% of what's collected. If a referral partner sent the client, the partner
 * gets 20% and the staff member 10%.
 */
export const RATE = { staff: 30, partner: 20, staffWithPartner: 10 } as const;
/** The month it started. Money collected before this owes nobody. */
export const START = '2026-12';

export type Kind = 'staff' | 'partner';
export interface Part { payment: string; month: string; client: number; clientName: string; net: number; kind: Kind; name: string; pct: number; earned: number; paid: number }

/** Every payment's commission, who it goes to and how much of it has been paid out. */
export async function commissions(q: Sql = sql): Promise<{ parts: Part[]; loose: { id: number; name: string; got: number }[] }> {
  const [pays, splits, paid] = [
    await q<{ id: string; month: string; net: number; client: number; name: string; seller: string | null; partner: string }>`
      SELECT p.id, to_char(p.at AT TIME ZONE 'America/Chicago', 'YYYY-MM') AS month, (p.amount - p.refunded)::int AS net, c.id AS client, coalesce(nullif(c.company, ''), nullif(c.name, ''), 'No name') AS name, s.name AS seller, c.partner
      FROM square_payments p JOIN square_locations l ON l.id = p.location_id AND l.use JOIN square_customers sc ON sc.id = p.square_customer JOIN customers c ON c.id = sc.customer_id LEFT JOIN staff s ON s.id = c.sold_by
      WHERE p.status = 'COMPLETED' AND to_char(p.at AT TIME ZONE 'America/Chicago', 'YYYY-MM') >= ${START} ORDER BY p.at DESC, p.id`,
    await q<{ payment_id: string; kind: Kind; name: string; pct: number }>`SELECT payment_id, kind, name, pct FROM commission_splits`,
    await q<{ payment_id: string; kind: Kind; total: number }>`SELECT l.payment_id, o.kind, sum(l.amount)::int AS total FROM commission_payout_lines l JOIN commission_payouts o ON o.id = l.payout_id AND o.undone_at IS NULL GROUP BY 1, 2`,
  ];
  const fixed = new Map<string, { kind: Kind; name: string; pct: number }[]>();
  for (const s of splits) fixed.set(s.payment_id, [...(fixed.get(s.payment_id) ?? []), s]);
  const out = new Map(paid.map((p) => [`${p.payment_id}|${p.kind}`, p.total]));
  const parts: Part[] = [];
  const loose = new Map<number, { id: number; name: string; got: number }>();
  for (const p of pays) {
    const f = fixed.get(p.id);
    const partner = f ? f.find((x) => x.kind === 'partner') : p.partner ? { name: p.partner, pct: RATE.partner } : undefined;
    const staff = f?.find((x) => x.kind === 'staff') ?? (p.seller ? { name: p.seller, pct: partner ? RATE.staffWithPartner : RATE.staff } : undefined);
    for (const [kind, who] of [['partner', partner], ['staff', staff]] as const) {
      if (who) parts.push({ payment: p.id, month: p.month, client: p.client, clientName: p.name, net: p.net, kind, name: who.name, pct: who.pct, earned: Math.round((p.net * who.pct) / 100), paid: out.get(`${p.id}|${kind}`) ?? 0 });
    }
    if (!staff && p.net > 0) { const x = loose.get(p.client) ?? { id: p.client, name: p.name, got: 0 }; x.got += p.net; loose.set(p.client, x); }
  }
  return { parts, loose: [...loose.values()] };
}

export interface Person { kind: Kind; name: string; owed: number; earned: number; paid: number; lines: { client: number; clientName: string; month: string; when: string; pct: number; net: number; earned: number; owed: number }[] }

/** One entry per person, with a line for each client and month. */
export function people(parts: Part[]): Person[] {
  const all = new Map<string, Person>();
  for (const p of parts) {
    const k = `${p.kind}|${p.name.toLowerCase()}`;
    const who = all.get(k) ?? { kind: p.kind, name: p.name, owed: 0, earned: 0, paid: 0, lines: [] };
    const owed = p.earned - p.paid;
    who.owed += owed; who.earned += p.earned; who.paid += p.paid;
    const line = who.lines.find((l) => l.client === p.client && l.month === p.month && l.pct === p.pct);
    if (line) { line.net += p.net; line.earned += p.earned; line.owed += owed; } else who.lines.push({ client: p.client, clientName: p.clientName, month: p.month, when: monthName(p.month), pct: p.pct, net: p.net, earned: p.earned, owed });
    all.set(k, who);
  }
  return [...all.values()].sort((a, b) => b.owed - a.owed || b.earned - a.earned);
}
