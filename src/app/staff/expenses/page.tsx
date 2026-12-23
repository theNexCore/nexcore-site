import Link from 'next/link';
import { Button } from '@/components/Button';
import { Section } from '@/components/Section';
import { CategorySelect } from '@/components/staff/AccountingForms';
import { Bar } from '@/components/staff/Bar';
import { UploadStatement } from '@/components/staff/MoneyForms';
import { categoryOf } from '@/data/expense-categories';
import { byCategory, sortedLines, sortNew, unsorted } from '@/lib/expenses';
import { monthName, monthNow, usd } from '@/lib/money';
import { requireOwner } from '@/lib/staff/auth';
import { sql } from '@/lib/staff/db';
import { agreeAll, moveLine, sortPile } from './actions';

const step = (m: string, n: number) => new Date(Date.UTC(Number(m.slice(0, 4)), Number(m.slice(5)) - 1 + n, 1)).toISOString().slice(0, 7);
const day = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric' });

export default async function Expenses({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const me = await requireOwner();
  const q = (await searchParams).m ?? '';
  const month = /^20\d\d-(0[1-9]|1[0-2])$/.test(q) ? q : monthNow();
  await sortNew();
  const [piles, lines, accounts] = await Promise.all([unsorted(), sortedLines(month), sql<{ account: string }>`SELECT DISTINCT account FROM bank_lines ORDER BY 1`]);
  const t = byCategory(lines);
  const guesses = piles.filter((p) => p.guess).length;
  const link = 'inline-flex min-h-[48px] items-center text-[17px] font-semibold text-link underline underline-offset-4';
  const row = 'flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 py-4 text-[18px]';
  return (
    <>
      <Bar me={me} />
      <Section>
        <div className="flex flex-wrap gap-x-7"><Link href="/staff/money" className={link}>Money</Link><Link href="/staff/report" className={link}>Report</Link><a href={`/staff/expenses/download?y=${month.slice(0, 4)}`} className={link}>Download {month.slice(0, 4)} as a spreadsheet</a></div>
        <h1 className="mt-2 text-h2sm text-fg">Expenses</h1>

        {piles.length > 0 && (
          <section className="mt-10">
            <h2 className="text-h2xs text-fg">Needs a category: {usd(piles.reduce((a, p) => a + p.total, 0))}</h2>
            <p className="mt-2 max-w-[70ch] text-[18px]">Pick one and press Save. The next ones from the same place go there by themselves. Nothing counts until you save it.</p>
            {guesses > 0 && <form action={agreeAll} className="mt-5"><Button type="submit" variant="red">Agree with {guesses === 1 ? 'the 1 suggestion' : `all ${guesses} suggestions`}</Button></form>}
            <ul className="mt-6 divide-y divide-line border-y border-line">
              {piles.map((p) => (
                <li key={p.key} className="grid items-center gap-x-8 gap-y-3 py-5 lg:grid-cols-[1fr_minmax(0,480px)]">
                  <div className="min-w-0"><p className="break-words text-[19px] font-semibold text-fg">{p.what}</p><p className="text-[17px]">{usd(p.total)}{p.n > 1 ? ` in ${p.n} charges, ${p.first} to ${p.last}` : `, ${p.last}`}{p.guess && `. Looks like ${categoryOf(p.guess)!.name.toLowerCase()}.`}</p></div>
                  <form action={sortPile} className="flex items-center gap-3"><input type="hidden" name="key" value={p.key} /><CategorySelect value={p.guess} name={p.what} /><Button type="submit" variant="ghost">Save</Button></form>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="mt-14">
          <h2 className="text-h2xs text-fg">{monthName(month)}: {usd(t.total)}</h2>
          <div className="mt-1 flex gap-7"><Link href={`/staff/expenses?m=${step(month, -1)}`} className={link}>Month before</Link>{month < monthNow() && <Link href={`/staff/expenses?m=${step(month, 1)}`} className={link}>Next month</Link>}</div>
          {t.business.length === 0 ? <p className="mt-3 text-[18px]">Nothing sorted for this month yet.</p> : <ul className="mt-3 divide-y divide-line border-y border-line">{t.business.map((c) => <li key={c.id} className={row}><span className="text-fg">{c.name}</span><strong className="text-fg">{usd(c.total)}</strong></li>)}</ul>}
          {t.left.length > 0 && <p className="mt-4 text-[17px]">Left out, not business expenses: {t.left.map((c) => `${c.name.toLowerCase()} ${usd(c.total)}`).join(', ')}.</p>}
          {lines.length > 0 && (
            <details className="mt-6"><summary className={`${link} cursor-pointer`}>See every line, or move one</summary>
              <ul className="mt-2 divide-y divide-line border-y border-line">
                {lines.map((l) => (
                  <li key={l.id} className="grid items-center gap-x-8 gap-y-3 py-4 lg:grid-cols-[1fr_minmax(0,480px)]">
                    <div className="min-w-0"><p className="break-words text-[18px] font-semibold text-fg">{l.what}</p><p className="text-[17px]">{day(l.day)}, {l.amount > 0 ? `${usd(l.amount)} back` : usd(-l.amount)}, {l.account}</p></div>
                    <form key={l.category} action={moveLine} className="flex items-center gap-3"><input type="hidden" name="id" value={l.id} /><CategorySelect value={l.category} name={l.what} /><Button type="submit" variant="ghost">Move</Button></form>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </section>

        <section className="mt-14 max-w-[560px]">
          <h2 className="text-h2xs text-fg">Add a statement</h2>
          <p className="mb-5 mt-2 text-[18px]">Download the transactions from your bank as a CSV file and upload it here. The same lines are never counted twice.</p>
          <UploadStatement accounts={accounts.map((a) => a.account)} />
        </section>
      </Section>
    </>
  );
}
