import Link from 'next/link';
import { Section } from '@/components/Section';
import { Bar } from '@/components/staff/Bar';
import { monthName, monthNow, recurring, usd } from '@/lib/money';
import { requireOwner } from '@/lib/staff/auth';
import { sql } from '@/lib/staff/db';

/** What each salesperson brought in. No commission is worked out until Jim sets the rates. */
export default async function Sales() {
  const me = await requireOwner();
  const month = monthNow();
  const [people, credit, own, bills, paid] = await Promise.all([
    sql<{ id: number; name: string }>`SELECT id, name FROM staff ORDER BY name`,
    sql<{ id: number; sold_by: number | null }>`SELECT id, sold_by FROM customers`,
    sql<{ id: number; sold_by: number | null }>`SELECT id, sold_by FROM comps WHERE sold_by IS NOT NULL`,
    recurring(),
    sql<{ customer: number; total: number }>`SELECT sc.customer_id AS customer, sum(p.amount - p.refunded)::int AS total FROM square_payments p JOIN square_locations l ON l.id = p.location_id AND l.use JOIN square_customers sc ON sc.id = p.square_customer WHERE p.status = 'COMPLETED' AND sc.customer_id IS NOT NULL AND to_char(p.at AT TIME ZONE 'America/Chicago', 'YYYY-MM') = ${month} GROUP BY 1`,
  ]);
  const client = new Map(credit.map((c) => [c.id, c.sold_by]));
  const line = new Map(own.map((l) => [`ours:${l.id}`, l.sold_by]));
  const who = (b: (typeof bills)[number]) => line.get(b.series) ?? (b.customer_id ? client.get(b.customer_id) : null) ?? null;
  const rows = [...people, { id: null, name: 'Nobody yet' }].map((p) => {
    const theirs = bills.filter((b) => who(b) === p.id);
    return { ...p, theirs, monthly: theirs.reduce((t, b) => t + b.monthly, 0), clients: credit.filter((c) => c.sold_by === p.id).length, came: paid.filter((x) => (client.get(x.customer) ?? null) === p.id).reduce((t, x) => t + x.total, 0) };
  }).filter((r) => r.theirs.length || (r.id && r.clients) || r.came);
  return (
    <>
      <Bar me={me} />
      <Section>
        <Link href="/staff/money" className="inline-flex min-h-[48px] items-center text-[17px] font-semibold text-link underline underline-offset-4">Money</Link>
        <h1 className="mt-2 text-h2sm text-fg">Sales by person</h1>
        <p className="mt-3 max-w-[70ch] text-[18px]">Pick the salesperson on each client&rsquo;s page. If someone else sold them one service, pick that person on the service. Commission isn&rsquo;t figured yet.</p>
        {rows.map((r) => (
          <section key={r.id ?? 0} className="mt-12">
            <h2 className="text-h2xs text-fg">{r.name}</h2>
            <p className="mt-2 text-[19px] text-fg">{usd(r.monthly)} a month. {usd(r.came)} collected from their clients in {monthName(month)}.</p>
            <ul className="mt-4 divide-y divide-line border-y border-line empty:hidden">
              {r.theirs.map((b) => <li key={b.series} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 py-4 text-[18px]"><div className="min-w-0 flex-1 basis-[240px]">{b.customer_id ? <Link href={`/staff/customers/${b.customer_id}`} className="font-semibold text-link underline underline-offset-4">{b.name}</Link> : <strong className="text-fg">{b.name}</strong>}<p className="break-words">{[b.title, b.location].filter(Boolean).join(', ')}</p></div><strong className="text-[20px] text-fg">{usd(b.monthly)}</strong></li>)}
            </ul>
          </section>
        ))}
        {!rows.length && <p className="mt-10 text-[18px]">Nothing yet.</p>}
      </Section>
    </>
  );
}
