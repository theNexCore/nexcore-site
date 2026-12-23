import Link from 'next/link';
import { Section } from '@/components/Section';
import { Bar } from '@/components/staff/Bar';
import { commissions, people } from '@/lib/commission';
import { byCategory, isBusiness, sortedLines, sortNew, unsorted } from '@/lib/expenses';
import { monthName, monthNow, usd } from '@/lib/money';
import { requireOwner } from '@/lib/staff/auth';
import { sql } from '@/lib/staff/db';

/** The year on one page: what came in, what went out, what's left and what's still owed. */
export default async function Report({ searchParams }: { searchParams: Promise<{ y?: string }> }) {
  const me = await requireOwner();
  const now = monthNow().slice(0, 4);
  const q = (await searchParams).y ?? '';
  const year = /^20\d\d$/.test(q) && q <= now ? q : now;
  await sortNew();
  const [came, lines, piles, com] = await Promise.all([
    sql<{ m: string; location: string; total: number }>`SELECT to_char(p.at AT TIME ZONE 'America/Chicago', 'YYYY-MM') AS m, l.name AS location, sum(p.amount - p.refunded)::int AS total FROM square_payments p JOIN square_locations l ON l.id = p.location_id AND l.use WHERE p.status = 'COMPLETED' AND to_char(p.at AT TIME ZONE 'America/Chicago', 'YYYY') = ${year} GROUP BY 1, 2`,
    sortedLines(year), unsorted(), commissions(),
  ]);
  const t = byCategory(lines);
  const got = came.reduce((a, r) => a + r.total, 0);
  const owed = people(com.parts).reduce((a, p) => a + Math.max(0, p.owed), 0);
  const waiting = piles.reduce((a, p) => a + p.total, 0);
  const months = [...new Set([...came.map((r) => r.m), ...lines.map((l) => l.day.slice(0, 7))])].sort();
  const inOf = (m: string) => came.filter((r) => r.m === m).reduce((a, r) => a + r.total, 0);
  const outOf = (m: string) => lines.filter((l) => l.day.startsWith(m) && isBusiness(l.category)).reduce((a, l) => a - l.amount, 0);
  const places = [...new Set(came.map((r) => r.location))].sort();
  const link = 'inline-flex min-h-[48px] items-center text-[17px] font-semibold text-link underline underline-offset-4';
  const row = 'flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 py-4 text-[18px]';
  const th = 'py-3 pl-4 text-right';
  return (
    <>
      <Bar me={me} />
      <Section>
        <div className="flex flex-wrap gap-x-7"><Link href="/staff/money" className={link}>Money</Link><Link href="/staff/expenses" className={link}>Expenses</Link><Link href="/staff/sales" className={link}>Commissions</Link></div>
        <h1 className="mt-2 text-h2sm text-fg">Report for {year}</h1>
        <div className="flex gap-7"><Link href={`/staff/report?y=${Number(year) - 1}`} className={link}>{Number(year) - 1}</Link>{year < now && <Link href={`/staff/report?y=${Number(year) + 1}`} className={link}>{Number(year) + 1}</Link>}</div>
        <dl className="mt-6 grid gap-x-10 gap-y-8 border-y border-line py-8 sm:grid-cols-2 lg:grid-cols-4">
          {([['Collected', usd(got), 'Through Square, less refunds'], ['Expenses', usd(t.total), waiting ? `${usd(waiting)} more needs a category` : 'From your statements'], ['Left', usd(got - t.total), 'Collected less expenses'], ['Commissions to pay', usd(owed), 'Not taken out of what’s left yet']] as const).map(([k, v, note]) => (
            <div key={k}><dt className="text-[17px]">{k}</dt><dd className="mt-1 font-sora text-[34px] font-semibold leading-tight tracking-[-0.02em] text-fg">{v}</dd><dd className="mt-1 text-[17px]">{note}</dd></div>
          ))}
        </dl>
        <p className="mt-5 max-w-[70ch] text-[17px]">Collected is before Square&rsquo;s fees. Money that didn&rsquo;t come through Square isn&rsquo;t in here. Have your accountant check this before it goes on a tax return.</p>
        <div className="mt-12 grid grid-cols-[minmax(0,1fr)] gap-14 lg:grid-cols-2 lg:gap-20">
          <section className="min-w-0">
            <h2 className="text-h2xs text-fg">Month by month</h2>
            {months.length === 0 ? <p className="mt-3 text-[18px]">Nothing for {year} yet.</p> : (
              <div className="mt-4 overflow-x-auto" tabIndex={0} role="region" aria-label="Month by month"><table className="w-full min-w-[460px] text-[18px]">
                <thead><tr className="border-b-2 border-navy text-fg"><th scope="col" className="py-3 text-left">Month</th><th scope="col" className={th}>Collected</th><th scope="col" className={th}>Expenses</th><th scope="col" className={th}>Left</th></tr></thead>
                <tbody>{months.map((m) => <tr key={m} className="border-b border-line"><th scope="row" className="py-3 text-left font-normal">{monthName(m).split(' ')[0]}</th><td className={th}>{usd(inOf(m))}</td><td className={th}>{usd(outOf(m))}</td><td className={`${th} font-semibold text-fg`}>{usd(inOf(m) - outOf(m))}</td></tr>)}</tbody>
              </table></div>
            )}
            {places.length > 1 && <ul className="mt-8 divide-y divide-line border-y border-line">{places.map((p) => <li key={p} className={row}><span className="text-fg">{p}</span><strong className="text-fg">{usd(came.filter((r) => r.location === p).reduce((a, r) => a + r.total, 0))}</strong></li>)}</ul>}
          </section>
          <section className="min-w-0">
            <h2 className="text-h2xs text-fg">Where it went</h2>
            {t.business.length === 0 ? <p className="mt-3 text-[18px]">No expenses sorted for {year} yet. <Link href="/staff/expenses" className="font-semibold text-link underline underline-offset-4">Add a statement</Link>.</p> : <ul className="mt-4 divide-y divide-line border-y border-line">{t.business.map((c) => <li key={c.id} className={row}><span className="text-fg">{c.name}<span className="block text-[16px] text-body">Schedule C, line {c.line}</span></span><strong className="text-fg">{usd(c.total)}</strong></li>)}</ul>}
            <a href={`/staff/expenses/download?y=${year}`} className={`${link} mt-4`}>Download {year} expenses as a spreadsheet</a>
          </section>
        </div>
      </Section>
    </>
  );
}
