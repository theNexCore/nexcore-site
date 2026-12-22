import Link from 'next/link';
import { Section } from '@/components/Section';
import { Button } from '@/components/Button';
import { Bar } from '@/components/staff/Bar';
import { GetLatest, UploadStatement } from '@/components/staff/MoneyForms';
import { Where } from '@/components/staff/Where';
import { dueByMonth, memberCount, monthName, monthNow, recurring, usd } from '@/lib/money';
import { squareAccounts } from '@/lib/square';
import { requireOwner } from '@/lib/staff/auth';
import { sql } from '@/lib/staff/db';
import { countBill, useLocation as setLocation } from './actions';

export const maxDuration = 300;

export default async function Money({ searchParams }: { searchParams: Promise<{ show?: string; at?: string }> }) {
  const me = await requireOwner();
  const q = await searchParams;
  const mrr = q.show === 'mrr';
  const places = await sql<{ id: string; name: string }>`SELECT id, name FROM square_locations WHERE use ORDER BY name`;
  const here = places.find((l) => l.id === q.at);
  const at = here?.id ?? '';
  const month = monthNow();
  const connected = squareAccounts().length > 0;
  const [locations, months, unpaid, recent, every, bank, accounts, deposits] = await Promise.all([
    sql<{ id: string; name: string; business: string; use: boolean; account: number; synced: string | null }>`SELECT id, name, business, use, account, to_char(synced_at AT TIME ZONE 'America/Chicago', 'Mon FMDD, FMHH12:MI AM') AS synced FROM square_locations ORDER BY use DESC, name`,
    sql<{ m: string; location: string; total: number }>`
      SELECT to_char(p.at AT TIME ZONE 'America/Chicago', 'YYYY-MM') AS m, l.name AS location, sum(p.amount - p.refunded)::int AS total
      FROM square_payments p JOIN square_locations l ON l.id = p.location_id AND l.use AND (${at} = '' OR l.id = ${at}) WHERE p.status = 'COMPLETED' GROUP BY 1, 2 ORDER BY 1 DESC, 2`,
    sql<{ id: string; number: string; title: string; owed: number; due: string | null; late: boolean; name: string | null; customer_id: number | null; location: string; link: string | null }>`
      SELECT i.id, i.number, i.title, i.total - i.paid AS owed, to_char(i.due, 'Mon FMDD') AS due, i.due < (now() AT TIME ZONE 'America/Chicago')::date AS late, c.name, c.id AS customer_id, l.name AS location, i.link
      FROM real_invoices i JOIN square_locations l ON l.id = i.location_id AND l.use AND (${at} = '' OR l.id = ${at}) LEFT JOIN square_customers sc ON sc.id = i.square_customer LEFT JOIN customers c ON c.id = sc.customer_id
      WHERE i.status IN ('UNPAID', 'PARTIALLY_PAID', 'SCHEDULED', 'PAYMENT_PENDING') AND i.paid < i.total ORDER BY i.due NULLS LAST`,
    sql<{ id: string; when: string; net: number; what: string; method: string; email: string; name: string | null; customer_id: number | null; location: string }>`
      SELECT p.id, to_char(p.at AT TIME ZONE 'America/Chicago', 'Mon FMDD, FMHH12:MI AM') AS when, p.amount - p.refunded AS net, p.what, p.method, p.email, c.name, c.id AS customer_id, l.name AS location
      FROM square_payments p JOIN square_locations l ON l.id = p.location_id AND l.use AND (${at} = '' OR l.id = ${at}) LEFT JOIN square_customers sc ON sc.id = p.square_customer LEFT JOIN customers c ON c.id = sc.customer_id
      WHERE p.status = 'COMPLETED' ORDER BY p.at DESC LIMIT 25`,
    recurring(),
    sql<{ m: string; came: number; went: number }>`SELECT to_char(day, 'YYYY-MM') AS m, coalesce(sum(amount) FILTER (WHERE amount > 0), 0)::int AS came, coalesce(sum(amount) FILTER (WHERE amount < 0), 0)::int AS went FROM bank_lines GROUP BY 1 ORDER BY 1 DESC LIMIT 12`,
    sql<{ account: string }>`SELECT DISTINCT account FROM bank_lines ORDER BY 1`,
    sql<{ id: string; amount: number; status: string; arrives: string | null; location: string }>`SELECT d.id, d.amount, d.status, to_char(d.arrives, 'Mon FMDD') AS arrives, l.name AS location FROM square_deposits d JOIN square_locations l ON l.id = d.location_id AND l.use AND (${at} = '' OR l.id = ${at}) ORDER BY d.at DESC LIMIT 8`,
  ]);
  const inView = every.filter((x) => !here || x.location === here.name);
  const repeat = inView.filter((x) => x.auto);
  const left = inView.filter((x) => !x.auto);
  const ahead = dueByMonth(inView, month, 7);
  const names = (here ? [here] : places).map((l) => l.name);
  const byMonth = new Map<string, Map<string, number>>();
  for (const r of months) byMonth.set(r.m, (byMonth.get(r.m) ?? new Map()).set(r.location, r.total));
  const thisMonth = [...(byMonth.get(month)?.values() ?? [])].reduce((a, b) => a + b, 0);
  const total = repeat.reduce((t, r) => t + r.monthly, 0);
  const paying = new Set(repeat.map((r) => r.customer_id ?? r.series)).size;
  const owed = unpaid.reduce((t, r) => t + r.owed, 0);
  const late = unpaid.filter((u) => u.late).reduce((t, r) => t + r.owed, 0);
  const h2 = 'text-h2xs text-fg';
  const list = 'mt-4 divide-y divide-line border-y border-line';
  const row = 'flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 py-4 text-[18px]';
  const who = (id: number | null, name: string) => (id ? <Link href={`/staff/customers/${id}`} className="font-semibold text-link underline underline-offset-4">{name}</Link> : <strong className="text-fg">{name}</strong>);
  return (
    <>
      <Bar me={me} />
      <Section>
        <h1 className="text-h2sm text-fg">{here ? `Money: ${here.name}` : 'Money'}</h1>
        <Where base="/staff/money" at={at} places={places} keep={mrr ? { show: 'mrr' } : {}} />
        {!connected && <p role="status" className="mt-5 border-l-[5px] border-red pl-4 text-[19px] font-semibold text-fg">Square isn&rsquo;t connected yet, so the numbers below are empty.</p>}
        <dl className="mt-8 grid gap-x-10 gap-y-8 border-y border-line py-8 sm:grid-cols-2 lg:grid-cols-4">
          {([['Collected this month', usd(thisMonth), monthName(month)], ['Monthly recurring revenue', usd(total), `${paying} on auto bill`], ['Past due', usd(late), `${usd(owed - late)} more is billed but not due yet`], ['Members', String(memberCount()), here ? 'In the directory, not split by location' : 'In the member directory']] as const).map(([k, v, note]) => (
            <div key={k}><dt className="text-[17px]">{k}</dt><dd className="mt-1 font-sora text-[36px] font-semibold leading-tight tracking-[-0.02em] text-fg">{v}</dd><dd className="mt-1 text-[17px]">{note}</dd></div>
          ))}
        </dl>
        <nav aria-label="Show" className="mt-8 flex flex-wrap gap-3">
          {([[at ? `/staff/money?at=${at}` : '/staff/money', 'Overview', !mrr], [`/staff/money?show=mrr${at ? `&at=${at}` : ''}`, 'MRR', mrr], [at ? `/staff/customers?at=${at}` : '/staff/customers', 'Revenue by client', false], ['/staff/comps', 'Comped', false]] as const).map(([href, t, on]) => (
            <Link key={t} href={href} aria-current={on ? 'page' : undefined} className={`inline-flex min-h-[52px] items-center rounded-pill border-2 border-navy px-7 text-[18px] font-semibold ${on ? 'bg-navy text-white' : 'text-navy'}`}>{t}</Link>
          ))}
        </nav>

        {mrr ? (
          <div className="mt-12">
            <h2 className={h2}>What you can count on each month</h2>
            <p className="mt-3 max-w-[70ch] text-[18px]">The repeating bills you&rsquo;ve marked as auto bill, at their latest amount. Quarterly and yearly bills are spread across the months. To start, the ones Square already collects by itself are marked.</p>
            <ul className="mt-6 space-y-1 text-[19px] text-fg">
              {names.length > 1 && names.map((n) => <li key={n}>{n}: <strong>{usd(repeat.filter((r) => r.location === n).reduce((t, r) => t + r.monthly, 0))}</strong></li>)}
              {left.length > 0 && <li>Not on auto bill: <strong>{usd(left.reduce((t, r) => t + r.monthly, 0))}</strong> more a month, not counted</li>}
              <li>Over a year: <strong>{usd(total * 12)}</strong></li>
            </ul>
            <h3 className="mt-12 text-[22px] font-semibold text-fg">What&rsquo;s due each month</h3>
            <p className="mt-2 max-w-[70ch] text-[18px]">By due date, no matter when they pay. A yearly bill shows in the month it&rsquo;s due.</p>
            <div className="mt-4 overflow-x-auto" tabIndex={0} role="region" aria-label="What’s due each month">
              <table className="w-full min-w-[460px] max-w-[760px] text-[18px]">
                <thead><tr className="border-b-2 border-navy text-fg"><th scope="col" className="py-3 text-left">Month</th><th scope="col" className="py-3 pl-4 text-right">Auto bill</th><th scope="col" className="py-3 pl-4 text-right">Paid by hand</th><th scope="col" className="py-3 pl-4 text-right">Total</th></tr></thead>
                <tbody>{ahead.map((x) => <tr key={x.month} className="border-b border-line"><th scope="row" className="py-3 text-left font-normal">{monthName(x.month)}</th><td className="py-3 pl-4 text-right font-semibold tabular-nums text-fg">{usd(x.auto)}</td><td className="py-3 pl-4 text-right tabular-nums">{usd(x.other)}</td><td className="py-3 pl-4 text-right tabular-nums">{usd(x.auto + x.other)}</td></tr>)}</tbody>
              </table>
            </div>
            <h3 className="mt-12 text-[22px] font-semibold text-fg">On auto bill</h3>
            <ul className={list}>
              {repeat.map((r) => (
                <li key={r.series} className={row}>
                  <div className="min-w-0 flex-1 basis-[260px]">{who(r.customer_id, r.name)}<p className="break-words">{[r.title, r.location].filter(Boolean).join(', ')}</p><p>{r.series.startsWith('ours:') ? 'On our own auto bill' : r.online ? 'Pays automatically by card, signed up online' : r.autopay === 'card' ? 'Pays automatically by card' : r.autopay === 'bank' ? 'Pays automatically from their bank' : r.autopay === 'none' ? 'Pays each bill by hand' : ''}</p>{r.late > 0 && <p className="font-semibold text-[#C8000C]">{r.late} {r.late === 1 ? 'bill' : 'bills'} past due, {usd(r.lateTotal)}</p>}</div>
                  <div className="text-right"><strong className="text-[20px] text-fg">{usd(r.monthly)}</strong>{r.every !== 'month' && <span className="block">{usd(r.amount)} every {r.every}</span>}{!r.series.startsWith('ours:') && <form action={countBill}><input type="hidden" name="series" value={r.series} /><button type="submit" className="min-h-[48px] text-[17px] font-semibold text-link underline underline-offset-4">Take off auto bill<span className="sr-only">: {r.name}, {r.title}</span></button></form>}</div>
                </li>
              ))}
              {repeat.length === 0 && <li className="py-4 text-[18px]">None marked as auto bill.</li>}
            </ul>
            {left.length > 0 && <>
              <h3 className="mt-12 text-[22px] font-semibold text-fg">Not on auto bill, so not counted</h3>
              <ul className={list}>{left.map((r) => <li key={r.series} className={row}><div className="min-w-0 flex-1 basis-[260px]">{who(r.customer_id, r.name)}<p className="break-words">{[r.title, r.location].filter(Boolean).join(', ')}</p></div><div className="text-right"><strong className="text-[20px] text-fg">{usd(r.monthly)}</strong><form action={countBill}><input type="hidden" name="series" value={r.series} /><input type="hidden" name="auto" value="yes" /><button type="submit" className="min-h-[48px] text-[17px] font-semibold text-link underline underline-offset-4">Mark as auto bill<span className="sr-only">: {r.name}, {r.title}</span></button></form></div></li>)}</ul>
            </>}
          </div>
        ) : (
          <div className="mt-12 grid gap-14 xl:grid-cols-2 xl:gap-20">
            <div className="min-w-0 space-y-14">
              <div>
                <h2 className={h2}>Collected by month</h2>
                <div className="mt-4 overflow-x-auto" tabIndex={0} role="region" aria-label="Collected by month">
                  <table className="w-full min-w-[420px] text-[18px]">
                    <thead><tr className="border-b-2 border-navy text-fg"><th scope="col" className="py-3 text-left">Month</th>{names.map((n) => <th key={n} scope="col" className="py-3 pl-4 text-right">{n}</th>)}{names.length > 1 && <th scope="col" className="py-3 pl-4 text-right">Total</th>}</tr></thead>
                    <tbody>{[...byMonth].slice(0, 13).map(([m, v]) => <tr key={m} className="border-b border-line"><th scope="row" className="py-3 text-left font-normal">{monthName(m)}</th>{names.map((n) => <td key={n} className="py-3 pl-4 text-right tabular-nums">{usd(v.get(n) ?? 0)}</td>)}{names.length > 1 && <td className="py-3 pl-4 text-right font-semibold tabular-nums text-fg">{usd([...v.values()].reduce((a, b) => a + b, 0))}</td>}</tr>)}</tbody>
                  </table>
                </div>
              </div>
              <div>
                {([['Past due', unpaid.filter((u) => u.late)], ['Coming up', unpaid.filter((u) => !u.late)]] as const).map(([title, bills]) => <div key={title} className="mb-12"><h2 className={h2}>{title}</h2>
                <ul className={list}>
                  {bills.map((u) => <li key={u.id} className={row}><div className="min-w-0 flex-1 basis-[240px]">{who(u.customer_id, u.name ?? 'No customer')}<p className="break-words">{[u.title, u.number && `#${u.number}`, u.location].filter(Boolean).join(', ')}</p></div><p className="text-right"><strong className="text-[20px] text-fg">{usd(u.owed)}</strong>{u.due && <span className={`block ${u.late ? 'font-semibold text-fg' : ''}`}>{u.late ? 'Past due since' : 'Due'} {u.due}</span>}</p></li>)}
                  {bills.length === 0 && <li className="py-4 text-[18px]">None.</li>}
                </ul></div>)}
              </div>
            </div>
            <div className="min-w-0">
              <h2 className={h2}>Latest payments</h2>
              <ul className={list}>
                {recent.map((p) => <li key={p.id} className={row}><div className="min-w-0 flex-1 basis-[240px]">{who(p.customer_id, p.name || p.email || 'No name')}<p className="break-words">{[p.what, p.location].filter(Boolean).join(', ')}</p></div><p className="text-right"><strong className="text-[20px] text-fg">{usd(p.net)}</strong><span className="block">{p.when}</span><span className="block">{p.method}</span></p></li>)}
                {recent.length === 0 && <li className="py-4 text-[18px]">None yet.</li>}
              </ul>
            </div>
          </div>
        )}

        <div className="mt-16 grid gap-14 border-t border-line pt-12 lg:grid-cols-2 lg:gap-20">
          <div>
            <h2 className={h2}>Bank accounts</h2>
            {bank.length > 0 && (
              <ul className={list}>{bank.map((b) => <li key={b.m} className={row}><span>{monthName(b.m)}</span><span className="text-right">In <strong className="text-fg">{usd(b.came)}</strong>, out <strong className="text-fg">{usd(-b.went)}</strong></span></li>)}</ul>
            )}
            {deposits.length > 0 && <><h3 className="mt-8 text-[20px] font-semibold text-fg">What Square paid into your accounts</h3><p className="mt-2 text-[18px]">The latest eight, after Square&rsquo;s fees. These are deposits, not what&rsquo;s in the bank.</p><ul className={list}>{deposits.map((d) => <li key={d.id} className={row}><span>{d.location}{d.arrives && `, ${d.arrives}`}</span><strong className="text-fg">{usd(d.amount)}</strong></li>)}</ul></>}
            <p className="mb-5 mt-6 text-[18px]">Upload your transactions as a CSV file. The same lines are never counted twice.</p>
            <UploadStatement accounts={accounts.map((a) => a.account)} />
          </div>
          <div>
            <h2 className={h2}>Square</h2>
            {connected && <div className="mt-5"><GetLatest /></div>}
            {!connected && <p className="mt-4 text-[18px]">Not connected yet.</p>}
            {locations.length > 0 && (
              <ul className={list}>
                {locations.map((l) => (
                  <li key={l.id} className="flex items-center justify-between gap-5 py-4 text-[18px]">
                    <p className="min-w-0"><strong className="text-fg">{l.name}</strong>{l.business && l.business !== l.name && ` (${l.business})`}<span className="block">{l.use ? (l.synced ? `Checked ${l.synced}` : 'Not checked yet') : 'Ignored'}</span></p>
                    <form action={setLocation}><input type="hidden" name="id" value={l.id} /><input type="hidden" name="use" value={String(!l.use)} /><Button type="submit" variant="ghost">{l.use ? 'Ignore' : 'Include'}<span className="sr-only"> {l.name}</span></Button></form>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </Section>
    </>
  );
}
