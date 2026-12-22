import Link from 'next/link';
import { Section } from '@/components/Section';
import { Bar } from '@/components/staff/Bar';
import { CompForm, type Bill, type Comp } from '@/components/staff/CompForm';
import { offices } from '@/data/coworking';
import { usd } from '@/lib/money';
import { requireOwner } from '@/lib/staff/auth';
import { sql } from '@/lib/staff/db';
import { today } from '@/lib/ticker';
import { endComp } from './actions';

const date = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString('en-US', { timeZone: 'UTC', month: 'long', day: 'numeric', year: 'numeric' });

export default async function Comps() {
  const me = await requireOwner();
  const bills = (await sql<Bill>`SELECT DISTINCT ON (i.series) i.series, concat_ws(', ', coalesce(c.name, 'No customer'), i.title, l.name) AS label FROM square_invoices i JOIN square_locations l ON l.id = i.location_id AND l.use LEFT JOIN square_customers sc ON sc.id = i.square_customer LEFT JOIN customers c ON c.id = sc.customer_id WHERE i.series IS NOT NULL AND i.status <> 'DRAFT' ORDER BY i.series, i.created_at DESC`).sort((a, b) => a.label.localeCompare(b.label));
  const rows = await sql<Comp & { open: number; owed: number; months: number }>`SELECT series, comp_times(every, since, ended, since) AS months, every, says, comped, location_id,
      (SELECT count(*)::int FROM square_invoices i WHERE i.series = comps.series AND i.status IN ('UNPAID', 'PARTIALLY_PAID', 'SCHEDULED') AND i.paid < i.total) AS open,
      (SELECT coalesce(sum(i.total - i.paid), 0)::int FROM square_invoices i WHERE i.series = comps.series AND i.status IN ('UNPAID', 'PARTIALLY_PAID', 'SCHEDULED') AND i.paid < i.total) AS owed,
      id, name, what, value, to_char(since, 'YYYY-MM-DD') AS since, to_char(ended, 'YYYY-MM-DD') AS ended, note FROM comps WHERE comped ORDER BY lower(name), id`;
  const now = rows.filter((r) => !r.ended);
  const past = rows.filter((r) => r.ended);
  const who = [...new Set(now.map((r) => r.name))];
  const total = now.reduce((t, r) => t + (r.every === 'month' ? r.value : r.every === 'year' ? Math.round(r.value / 12) : 0), 0);
  const given = rows.reduce((t, r) => t + r.value * r.months, 0);
  const n = (r: Comp & { months: number }) => (r.every === 'once' ? 'One time' : `${r.months} ${r.every}${r.months === 1 ? '' : 's'}`);
  const per = { once: 'one time', month: 'a month', year: 'a year' } as const;
  const link = 'min-h-[48px] text-[17px] font-semibold text-fg underline underline-offset-4';
  const toggle = (r: Comp) => <form action={endComp}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="end" value={String(!r.ended)} /><button type="submit" className={link}>{r.ended ? 'Start it again' : 'End it'}</button></form>;
  return (
    <>
      <Bar me={me} />
      <Section>
        <Link href="/staff/money" className="inline-flex min-h-[48px] items-center text-[17px] font-semibold text-link underline underline-offset-4">Money</Link>
        <h1 className="mt-2 text-h2sm text-fg">Comped</h1>
        <p className="mt-3 text-[20px] text-fg"><strong>{usd(given)}</strong> given away so far, and <strong>{usd(total)}</strong> more each month. None of it counts as revenue.</p>
        <div className="mt-10 grid gap-14 lg:grid-cols-[1fr_minmax(0,420px)] lg:gap-20">
          <div>
            {who.length === 0 && <p className="text-[19px]">Nobody yet.</p>}
            {who.map((name) => {
              const mine = now.filter((r) => r.name === name);
              return (
                <section key={name} className="mb-12">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-6 border-b-2 border-navy pb-2"><h2 className="break-words text-h2xs text-fg">{name}</h2><p className="text-[20px] font-semibold text-fg">{usd(mine.reduce((t, r) => t + r.value * r.months, 0))} so far</p></div>
                  <ul className="divide-y divide-line">
                    {mine.map((r) => (
                      <li key={r.id} className="py-5">
                        <div className="flex flex-wrap items-baseline justify-between gap-x-6"><p className="break-words text-[20px] font-semibold text-fg">{r.what}</p><p className="text-[20px] text-fg">{r.value ? `${usd(r.value)} ${per[r.every]}` : <span className="text-[#C8000C]">Price needed</span>}</p></div>
                        <p className="text-[17px]">Since {date(r.since)}. {n(r)}, <strong className="text-fg">{usd(r.value * r.months)}</strong> so far.</p>
                        {r.open > 0 && <p className="mt-1 text-[17px] font-semibold text-[#C8000C]">Square still has {r.open} open {r.open === 1 ? 'bill' : 'bills'} for this, {usd(r.owed)}. Cancel {r.open === 1 ? 'it' : 'them'} in Square.</p>}
                        {r.note && <p className="mt-1 whitespace-pre-wrap break-words text-[17px]">{r.note}</p>}
                        <div className="mt-1 flex flex-wrap items-start gap-x-7"><Link href={`/staff/comps/${r.id}`} className={`${link} flex items-center`}>Comped invoice</Link><details className="group max-w-full open:w-full"><summary className={`${link} flex cursor-pointer items-center`}>Change it</summary><div className="py-4"><CompForm comp={r} today={today()} bills={bills} /></div></details>{toggle(r)}</div>
                      </li>
                    ))}
                  </ul>
                </section>
              );
            })}
            {past.length > 0 && <><h2 className="mt-14 text-h2xs text-fg">Ended</h2><ul className="mt-4 divide-y divide-line border-y border-line">{past.map((r) => <li key={r.id} className="py-4"><p className="break-words text-[19px] font-semibold text-fg">{r.name}: {r.what}, {usd(r.value * r.months)} in {n(r)}</p><p className="text-[17px]">{date(r.since)} to {date(r.ended!)}</p>{toggle(r)}</li>)}</ul></>}
          </div>
          <div><h2 className="mb-6 text-h2xs text-fg">Comp something</h2><CompForm today={today()} bills={bills} /></div>
        </div>
        <datalist id="comp-what"><option value="NexCore Membership" /><option value="Founding Membership" /><option value="Virtual Membership" />{offices.map((o) => <option key={o.id} value={o.name} />)}</datalist>
      </Section>
    </>
  );
}
