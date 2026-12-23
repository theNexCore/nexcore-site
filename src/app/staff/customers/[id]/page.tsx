import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Section } from '@/components/Section';
import { Button } from '@/components/Button';
import { field, label } from '@/components/staff/styles';
import { setSeller } from './lines';
import { Bar } from '@/components/staff/Bar';
import { PayerForm } from '@/components/staff/PayerForm';
import { SetNumber } from '@/components/staff/MoneyForms';
import { ClientLines, type Line, type PickItem } from '@/components/staff/ClientLines';
import { today } from '@/lib/ticker';
import { recurring, usd } from '@/lib/money';
import { requireOwner } from '@/lib/staff/auth';
import { sql } from '@/lib/staff/db';

export default async function Customer({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireOwner();
  const { id } = await params;
  if (!/^\d{1,9}$/.test(id)) notFound();
  const n = Number(id);
  const [c] = await sql<{ id: number; number: number | null; name: string; company: string; email: string; phone: string; sold_by: number | null; partner: string }>`SELECT id, number, name, company, email, phone, sold_by, partner FROM customers WHERE id = ${n}`;
  if (!c) notFound();
  const [totals, payments, invoices, repeat, messages] = await Promise.all([
    sql<{ location: string; total: number }>`SELECT l.name AS location, sum(p.amount - p.refunded)::int AS total FROM square_payments p JOIN square_locations l ON l.id = p.location_id AND l.use JOIN square_customers sc ON sc.id = p.square_customer WHERE sc.customer_id = ${n} AND p.status = 'COMPLETED' GROUP BY 1 ORDER BY 1`,
    sql<{ id: string; when: string; net: number; what: string; method: string; location: string; receipt: string | null }>`SELECT p.id, to_char(p.at AT TIME ZONE 'America/Chicago', 'Mon FMDD, YYYY') AS when, p.amount - p.refunded AS net, p.what, p.method, l.name AS location, p.receipt FROM square_payments p JOIN square_locations l ON l.id = p.location_id AND l.use JOIN square_customers sc ON sc.id = p.square_customer WHERE sc.customer_id = ${n} AND p.status = 'COMPLETED' ORDER BY p.at DESC LIMIT 100`,
    sql<{ id: string; number: string; title: string; owed: number; due: string | null; location: string }>`SELECT i.id, i.number, i.title, i.total - i.paid AS owed, to_char(i.due, 'Mon FMDD, YYYY') AS due, l.name AS location FROM real_invoices i JOIN square_locations l ON l.id = i.location_id AND l.use JOIN square_customers sc ON sc.id = i.square_customer WHERE sc.customer_id = ${n} AND i.status IN ('UNPAID', 'PARTIALLY_PAID', 'SCHEDULED', 'PAYMENT_PENDING') AND i.paid < i.total ORDER BY i.due NULLS LAST`,
    recurring(),
    c.email ? sql<{ id: number; form: string; when: string }>`SELECT id, form, to_char(at AT TIME ZONE 'America/Chicago', 'Mon FMDD, YYYY') AS when FROM submissions WHERE email = ${c.email.toLowerCase()} ORDER BY at DESC LIMIT 20` : Promise.resolve([]),
  ]);
  const [payer] = await sql<{ name: string; email: string; ready: boolean }>`SELECT p.name, p.email, p.password_hash IS NOT NULL AS ready FROM payers p JOIN customers c ON c.payer_id = p.id WHERE c.id = ${n}`;
  const [lines, items, places, sellers] = await Promise.all([
    sql<Line & { times: number }>`SELECT id, what, value, every, says, comped, location_id, to_char(since, 'YYYY-MM-DD') AS since, to_char(ended, 'YYYY-MM-DD') AS ended, to_char(auto_from, 'YYYY-MM-DD') AS auto_from, comp_times(every, since, ended, since) AS times FROM comps WHERE customer_id = ${n} ORDER BY ended NULLS FIRST, id`,
    sql<PickItem>`SELECT id, name, price, every, says, location_id FROM items WHERE active ORDER BY lower(name)`,
    sql<{ id: string; name: string }>`SELECT id, name FROM square_locations WHERE use ORDER BY name`,
    sql<{ id: number; name: string }>`SELECT id, name FROM staff WHERE active OR id = ${c.sold_by} ORDER BY name`,
  ]);
  const comped = lines.filter((l) => l.comped).reduce((t, l) => t + l.value * l.times, 0);
  const mine = repeat.filter((r) => r.customer_id === n);
  const list = 'mt-4 divide-y divide-line border-y border-line';
  const row = 'flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 py-4 text-[18px]';
  return (
    <>
      <Bar me={me} />
      <Section>
        <Link href="/staff/customers" className="inline-flex min-h-[48px] items-center text-[17px] font-semibold text-link underline underline-offset-4">All clients</Link>
        <h1 className="mt-2 break-words text-h2sm text-fg">{c.name || 'No name'}</h1>
        <p className="mt-3 break-words text-[19px]">{[c.number && `C-${c.number}`, c.company, c.email, c.phone].filter(Boolean).join(', ')}</p>
        <ul className="mt-6 space-y-1 text-[20px] text-fg">
          {totals.map((t) => <li key={t.location}>{t.location}: <strong>{usd(t.total)}</strong></li>)}
          {totals.length > 1 && <li>Together: <strong>{usd(totals.reduce((a, t) => a + t.total, 0))}</strong></li>}
          {comped > 0 && <li>Comped so far: <strong>{usd(comped)}</strong></li>}
          {mine.length > 0 && <li>Each month: <strong>{usd(mine.reduce((a, r) => a + r.monthly, 0))}</strong></li>}
        </ul>
        <form action={setSeller} className="mt-8 flex max-w-[860px] flex-wrap items-end gap-4">
          <input type="hidden" name="id" value={c.id} />
          <label className={`${label} min-w-[240px] flex-1`}>Assigned to<select key={c.sold_by} name="seller" defaultValue={c.sold_by ?? ''} className={field}><option value="">Nobody yet</option>{sellers.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
          <label className={`${label} min-w-[240px] flex-1`}>Referral partner <span className="font-normal text-body">(if there is one)</span><input key={c.partner} name="partner" maxLength={160} autoComplete="off" defaultValue={c.partner} className={field} /></label>
          <Button type="submit" variant="ghost">Save</Button>
          <p className="w-full text-[17px]">{c.partner ? `${c.partner} gets 20% and the person assigned gets 10%, for life.` : 'The person assigned gets 30%, for life. With a referral partner, the partner gets 20% and they get 10%.'}</p>
        </form>
        <ClientLines client={n} lines={lines} items={items} places={places} today={today()} />
        <div className="mt-14 grid gap-14 xl:grid-cols-2 xl:gap-20">
          <div>
            <h2 className="text-h2xs text-fg">Payments</h2>
            <ul className={list}>
              {payments.map((p) => <li key={p.id} className={row}><div className="min-w-0 flex-1 basis-[220px]"><strong className="break-words text-fg">{p.what || 'Payment'}</strong><p>{p.location}, {p.when}</p></div><p className="text-right"><strong className="text-[20px] text-fg">{usd(p.net)}</strong>{p.receipt && <a href={p.receipt} target="_blank" rel="noopener noreferrer" className="flex min-h-[44px] items-center justify-end text-link underline underline-offset-4">Receipt<span className="sr-only"> for {p.when}, opens in a new tab</span></a>}</p></li>)}
              {payments.length === 0 && <li className="py-4 text-[18px]">None yet.</li>}
            </ul>
          </div>
          <div className="space-y-12">
            <PayerForm key={payer?.email ?? 'none'} id={n} payer={payer ?? null} />
            <div>
              <h2 className="text-h2xs text-fg">Owed</h2>
              <ul className={list}>{invoices.map((i) => <li key={i.id} className={row}><div className="min-w-0 flex-1 basis-[220px]"><strong className="break-words text-fg">{i.title || 'Invoice'}</strong><p>{[i.number && `#${i.number}`, i.location, i.due && `due ${i.due}`].filter(Boolean).join(', ')}</p></div><strong className="text-[20px] text-fg">{usd(i.owed)}</strong></li>)}{invoices.length === 0 && <li className="py-4 text-[18px]">Nothing.</li>}</ul>
            </div>
            {messages.length > 0 && <div><h2 className="text-h2xs text-fg">Sent through the website</h2><ul className={list}>{messages.map((m) => <li key={m.id} className={row}><strong className="text-fg">{m.form}</strong><span>{m.when}</span></li>)}</ul></div>}
            <div>
              <h2 className="mb-4 text-h2xs text-fg">Customer number</h2>
              <p className="mb-4 text-[18px]">Use their CRM number. If two records are the same person, give both the same number and they become one.</p>
              <SetNumber id={c.id} number={c.number} />
            </div>
          </div>
        </div>
      </Section>
    </>
  );
}
