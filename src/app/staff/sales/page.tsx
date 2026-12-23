import Link from 'next/link';
import { Section } from '@/components/Section';
import { Bar } from '@/components/staff/Bar';
import { split } from '@/lib/commission';
import { monthName, monthNow, usd } from '@/lib/money';
import { requireOwner } from '@/lib/staff/auth';
import { sql } from '@/lib/staff/db';

const step = (m: string, n: number) => new Date(Date.UTC(Number(m.slice(0, 4)), Number(m.slice(5)) - 1 + n, 1)).toISOString().slice(0, 7);

/** What each person earned in a month, from money that really came in. Nothing is paid out from here. */
export default async function Commissions({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const me = await requireOwner();
  const q = (await searchParams).m ?? '';
  const now = monthNow();
  const month = /^20\d\d-(0[1-9]|1[0-2])$/.test(q) && q <= now ? q : now;
  const rows = await sql<{ id: number; name: string; company: string; seller: string | null; partner: string; got: number }>`
    SELECT c.id, c.name, c.company, s.name AS seller, c.partner, sum(p.amount - p.refunded)::int AS got
    FROM square_payments p JOIN square_locations l ON l.id = p.location_id AND l.use JOIN square_customers sc ON sc.id = p.square_customer JOIN customers c ON c.id = sc.customer_id LEFT JOIN staff s ON s.id = c.sold_by
    WHERE p.status = 'COMPLETED' AND to_char(p.at AT TIME ZONE 'America/Chicago', 'YYYY-MM') = ${month} GROUP BY c.id, s.name HAVING sum(p.amount - p.refunded) > 0 ORDER BY lower(coalesce(nullif(c.company, ''), c.name))`;
  type Line = { id: number; client: string; got: number; pct: string; earned: number };
  const people = new Map<string, { name: string; kind: string; lines: Line[] }>();
  const add = (kind: string, name: string, line: Line) => { const k = `${kind}|${name.toLowerCase()}`; const p = people.get(k) ?? { name, kind, lines: [] }; p.lines.push(line); people.set(k, p); };
  for (const r of rows) {
    const s = split(r.got, Boolean(r.partner));
    const line = { id: r.id, client: r.company || r.name || 'No name', got: r.got };
    if (r.partner) add('Referral partner', r.partner, { ...line, pct: '20%', earned: s.partner });
    if (r.seller) add('Staff', r.seller, { ...line, pct: r.partner ? '10%' : '30%', earned: s.staff });
  }
  const loose = rows.filter((r) => !r.seller);
  const list = [...people.values()].map((p) => ({ ...p, total: p.lines.reduce((t, l) => t + l.earned, 0) })).sort((a, b) => b.total - a.total);
  const link = 'inline-flex min-h-[48px] items-center text-[17px] font-semibold text-link underline underline-offset-4';
  const row = 'flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 py-4 text-[18px]';
  return (
    <>
      <Bar me={me} />
      <Section>
        <Link href="/staff/money" className={link}>Money</Link>
        <h1 className="mt-2 text-h2sm text-fg">Commissions, {monthName(month)}</h1>
        <p className="mt-3 max-w-[70ch] text-[18px]">The person assigned gets 30% of what a client pays, for life. If a referral partner sent them, the partner gets 20% and the person assigned gets 10%. This counts money collected, less refunds, before Square&rsquo;s fees.</p>
        <div className="mt-3 flex gap-7"><Link href={`/staff/sales?m=${step(month, -1)}`} className={link}>Month before</Link>{month < now && <Link href={`/staff/sales?m=${step(month, 1)}`} className={link}>Next month</Link>}</div>
        {list.map((p) => (
          <section key={p.kind + p.name} className="mt-12">
            <div className="flex flex-wrap items-baseline justify-between gap-x-6"><h2 className="text-h2xs text-fg">{p.name}</h2><strong className="text-[26px] text-fg">{usd(p.total)}</strong></div>
            <p className="text-[17px]">{p.kind}</p>
            <ul className="mt-4 divide-y divide-line border-y border-line">{p.lines.map((l) => <li key={l.id} className={row}><div className="min-w-0 flex-1 basis-[240px]"><Link href={`/staff/customers/${l.id}`} className="font-semibold text-link underline underline-offset-4">{l.client}</Link><p>{l.pct} of {usd(l.got)}</p></div><strong className="text-fg">{usd(l.earned)}</strong></li>)}</ul>
          </section>
        ))}
        {loose.length > 0 && (
          <section className="mt-14">
            <h2 className="text-h2xs text-fg">Nobody assigned yet</h2>
            <p className="mt-2 text-[18px]">Open one to pick who it&rsquo;s assigned to.</p>
            <ul className="mt-4 divide-y divide-line border-y border-line">{loose.map((r) => <li key={r.id} className={row}><Link href={`/staff/customers/${r.id}`} className="font-semibold text-link underline underline-offset-4">{r.company || r.name || 'No name'}</Link><span>{usd(r.got)} collected</span></li>)}</ul>
          </section>
        )}
        {!rows.length && <p className="mt-10 text-[18px]">Nothing was collected that month.</p>}
      </Section>
    </>
  );
}
