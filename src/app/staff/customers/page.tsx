import Link from 'next/link';
import { Section } from '@/components/Section';
import { Button } from '@/components/Button';
import { Bar } from '@/components/staff/Bar';
import { field, label } from '@/components/staff/styles';
import { Where } from '@/components/staff/Where';
import { usd } from '@/lib/money';
import { requireOwner } from '@/lib/staff/auth';
import { sql } from '@/lib/staff/db';

export default async function Customers({ searchParams }: { searchParams: Promise<{ q?: string; sort?: string; at?: string }> }) {
  const me = await requireOwner();
  const p = await searchParams;
  const q = typeof p.q === 'string' ? p.q.trim().slice(0, 80) : '';
  const like = `%${q.toLowerCase().replace(/[%_\\]/g, '\\$&')}%`;
  const num = /^c?-?(\d{3,7})$/i.exec(q)?.[1];
  const byYear = p.sort !== 'all';
  const places = await sql<{ id: string; name: string }>`SELECT id, name FROM square_locations WHERE use ORDER BY name`;
  const here = places.find((l) => l.id === p.at);
  const at = here?.id ?? '';
  const rows = await sql<{ id: number; number: number | null; name: string; company: string; year: number; ever: number; owed: number; places: string | null; comped: number }>`
    SELECT c.id, c.number, c.name, c.company,
      coalesce(sum(x.net) FILTER (WHERE x.at >= date_trunc('year', now() AT TIME ZONE 'America/Chicago') AT TIME ZONE 'America/Chicago'), 0)::int AS year, coalesce(sum(x.net), 0)::int AS ever,
      (SELECT coalesce(sum(i.total - i.paid), 0)::int FROM real_invoices i JOIN square_locations l ON l.id = i.location_id AND l.use AND (${at} = '' OR l.id = ${at}) JOIN square_customers s ON s.id = i.square_customer WHERE s.customer_id = c.id AND i.status IN ('UNPAID', 'PARTIALLY_PAID')) AS owed,
      (SELECT coalesce(sum(k.value * comp_times(k.every, k.since, k.ended, CASE WHEN ${byYear} THEN greatest(k.since, date_trunc('year', now() AT TIME ZONE 'America/Chicago')::date) ELSE k.since END)), 0)::int FROM comps k WHERE k.comped AND k.customer_id = c.id AND (${at} = '' OR k.series IS NULL OR EXISTS (SELECT 1 FROM square_invoices i WHERE i.series = k.series AND i.location_id = ${at}))) AS comped,
      string_agg(DISTINCT x.location, ' and ') AS places
    FROM customers c LEFT JOIN (
      SELECT sc.customer_id, p.amount - p.refunded AS net, p.at, l.name AS location FROM square_payments p JOIN square_locations l ON l.id = p.location_id AND l.use AND (${at} = '' OR l.id = ${at}) JOIN square_customers sc ON sc.id = p.square_customer WHERE p.status = 'COMPLETED') x ON x.customer_id = c.id
    WHERE (${q} = '' OR lower(c.name || ' ' || c.company || ' ' || c.email) LIKE ${like} OR c.number = ${num ? Number(num) : null}::int)
    GROUP BY c.id
    HAVING ${at} = '' OR count(x.net) > 0 OR EXISTS (SELECT 1 FROM comps k JOIN square_invoices i ON i.series = k.series AND i.location_id = ${at} WHERE k.comped AND k.customer_id = c.id) OR EXISTS (SELECT 1 FROM real_invoices i JOIN square_customers s ON s.id = i.square_customer WHERE s.customer_id = c.id AND i.location_id = ${at} AND i.status IN ('UNPAID', 'PARTIALLY_PAID'))
    ORDER BY CASE WHEN ${byYear} THEN coalesce(sum(x.net) FILTER (WHERE x.at >= date_trunc('year', now() AT TIME ZONE 'America/Chicago') AT TIME ZONE 'America/Chicago'), 0) ELSE coalesce(sum(x.net), 0) END DESC, lower(c.name)`;
  const pill = (on: boolean) => `inline-flex min-h-[48px] items-center rounded-pill border-2 border-navy px-6 text-[17px] font-semibold ${on ? 'bg-navy text-white' : 'text-navy'}`;
  return (
    <>
      <Bar me={me} />
      <Section>
        <h1 className="text-h2sm text-fg">{here ? `Revenue by client: ${here.name}` : 'Revenue by client'}</h1>
        <Where base="/staff/customers" at={at} places={places} keep={{ ...(q ? { q } : {}), ...(byYear ? {} : { sort: 'all' }) }} />
        <form className="mt-6 flex max-w-[640px] flex-wrap items-end gap-3">
          {at && <input type="hidden" name="at" value={at} />}
          <label className={`${label} min-w-[240px] flex-1`}>Find by name or customer number<input name="q" defaultValue={q} className={field} /></label>
          <Button type="submit" variant="ghost">Find</Button>
        </form>
        {rows.length > 0 && <p className="mt-6 text-[20px] text-fg">Total: <strong>{usd(rows.reduce((t, c) => t + (byYear ? c.year : c.ever), 0))}</strong> {byYear ? 'this year' : 'in all'}{rows.some((c) => c.comped > 0) && <>. Comped: <strong>{usd(rows.reduce((t, c) => t + c.comped, 0))}</strong></>}</p>}
        <nav aria-label="Sort" className="mt-6 flex flex-wrap gap-3">
          <Link href={at ? `/staff/customers?at=${at}` : '/staff/customers'} className={pill(byYear)} aria-current={byYear ? 'page' : undefined}>This year</Link>
          <Link href={`/staff/customers?sort=all${at ? `&at=${at}` : ''}`} className={pill(!byYear)} aria-current={byYear ? undefined : 'page'}>All time</Link>
        </nav>
        <ul className="mt-8 divide-y divide-line border-y border-line">
          {rows.map((c) => (
            <li key={c.id} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 py-4">
              <div className="min-w-0 flex-1 basis-[260px]">
                <Link href={`/staff/customers/${c.id}`} className="break-words text-[20px] font-semibold text-link underline underline-offset-4">{c.name || 'No name'}</Link>
                <p className="text-[17px]">{[c.company, c.number ? `C-${c.number}` : 'No customer number', c.places].filter(Boolean).join(', ')}</p>
                {c.comped > 0 && <p className="text-[17px] font-semibold text-fg">Comped {usd(c.comped)} {byYear ? 'this year' : 'in all'}</p>}
                {c.owed > 0 && <p className="text-[17px] font-semibold text-fg">Owes {usd(c.owed)}</p>}
              </div>
              <p className="text-right text-[22px] font-semibold tabular-nums text-fg">{usd(byYear ? c.year : c.ever)}</p>
            </li>
          ))}
          {rows.length === 0 && <li className="py-5 text-[18px]">{q ? 'Nobody matches that.' : 'Clients show up here once Square is connected.'}</li>}
        </ul>
      </Section>
    </>
  );
}
