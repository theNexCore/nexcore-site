import Link from 'next/link';
import { Section } from '@/components/Section';
import { PaidForm } from '@/components/staff/AccountingForms';
import { Bar } from '@/components/staff/Bar';
import { commissions, people, START } from '@/lib/commission';
import { monthName, usd } from '@/lib/money';
import { requireOwner } from '@/lib/staff/auth';
import { sql } from '@/lib/staff/db';
import { today } from '@/lib/ticker';
import { undoPaid } from './actions';

/** What each person is owed and what they've been paid. Nothing is paid out from here. */
export default async function Commissions() {
  const me = await requireOwner();
  const [{ parts, loose }, history] = await Promise.all([
    commissions(),
    sql<{ id: number; name: string; kind: string; amount: number; day: string; how: string }>`SELECT id, name, kind, amount, to_char(paid_on, 'FMMonth FMDD, YYYY') AS day, how FROM commission_payouts WHERE undone_at IS NULL ORDER BY paid_on DESC, id DESC LIMIT 60`,
  ]);
  const list = people(parts);
  const owed = list.reduce((t, p) => t + Math.max(0, p.owed), 0);
  const link = 'inline-flex min-h-[48px] items-center text-[17px] font-semibold text-link underline underline-offset-4';
  const row = 'flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 py-4 text-[18px]';
  return (
    <>
      <Bar me={me} />
      <Section>
        <Link href="/staff/money" className={link}>Money</Link>
        <h1 className="mt-2 text-h2sm text-fg">Commissions to pay: {usd(owed)}</h1>
        <p className="mt-3 max-w-[70ch] text-[18px]">The person assigned gets 30% of what a client pays, for life. If a referral partner sent them, the partner gets 20% and the person assigned gets 10%. This counts money collected since {monthName(START)}, less refunds, before Square&rsquo;s fees.</p>
        {list.map((p) => {
          const due = p.lines.filter((l) => l.owed !== 0);
          return (
            <section key={p.kind + p.name} className="mt-12">
              <div className="flex flex-wrap items-baseline justify-between gap-x-6"><h2 className="text-h2xs text-fg">{p.name}</h2><strong className="text-[26px] text-fg">{p.owed > 0 ? `${usd(p.owed)} to pay` : p.owed < 0 ? `${usd(-p.owed)} paid too much` : 'All paid'}</strong></div>
              <p className="text-[17px]">{p.kind === 'staff' ? 'Staff' : 'Referral partner'}. Earned {usd(p.earned)}, paid {usd(p.paid)}.</p>
              {p.owed < 0 && <p className="mt-2 text-[17px]">A client got a refund after this was paid. It comes off what they earn next.</p>}
              {due.length > 0 && <ul className="mt-4 divide-y divide-line border-y border-line">{due.map((l) => <li key={`${l.client}-${l.month}-${l.pct}`} className={row}><div className="min-w-0 flex-1 basis-[240px]"><Link href={`/staff/customers/${l.client}`} className="font-semibold text-link underline underline-offset-4">{l.clientName}</Link><p>{l.when}, {l.pct}% of {usd(l.net)}</p></div><strong className="text-fg">{usd(l.owed)}</strong></li>)}</ul>}
              {p.owed > 0 && <PaidForm key={p.owed} kind={p.kind} name={p.name} amount={p.owed} label={usd(p.owed)} today={today()} />}
            </section>
          );
        })}
        {loose.length > 0 && (
          <section className="mt-14">
            <h2 className="text-h2xs text-fg">Nobody assigned yet</h2>
            <p className="mt-2 text-[18px]">Open one to pick who it&rsquo;s assigned to.</p>
            <ul className="mt-4 divide-y divide-line border-y border-line">{loose.map((r) => <li key={r.id} className={row}><Link href={`/staff/customers/${r.id}`} className="font-semibold text-link underline underline-offset-4">{r.name}</Link><span>{usd(r.got)} collected</span></li>)}</ul>
          </section>
        )}
        {history.length > 0 && (
          <section className="mt-14">
            <h2 className="text-h2xs text-fg">Paid</h2>
            <ul className="mt-4 divide-y divide-line border-y border-line">{history.map((h) => <li key={h.id} className={`${row} !items-center`}><div className="min-w-0 flex-1 basis-[240px]"><strong className="text-fg">{h.name}</strong><p>{h.day}{h.how && `, ${h.how}`}</p></div><strong className="text-fg">{usd(h.amount)}</strong><form action={undoPaid}><input type="hidden" name="id" value={h.id} /><button type="submit" className="min-h-[48px] text-[17px] font-semibold text-fg underline underline-offset-4">Undo</button></form></li>)}</ul>
          </section>
        )}
        {!list.length && !loose.length && <p className="mt-10 text-[18px]">Nothing has been collected yet.</p>}
      </Section>
    </>
  );
}
