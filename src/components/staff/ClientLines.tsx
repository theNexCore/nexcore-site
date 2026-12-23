'use client';

import Link from 'next/link';
import { useActionState, useState } from 'react';
import { endLine, saveLine } from '@/app/staff/customers/[id]/lines';
import { Button } from '@/components/Button';
import { AutoBill } from './AutoBill';
import { Message } from './Forms';
import { field, label } from './styles';

type Every = 'once' | 'month' | 'year';
export interface Line { id: number; what: string; value: number; every: Every; says: string; comped: boolean; location_id: string | null; since: string; ended: string | null; auto_from: string | null; sold_by: number | null }
export interface Seller { id: number; name: string }
export interface PickItem { id: number; name: string; price: number; every: Every; says: string; location_id: string | null }
const PER = { once: 'one time', month: 'a month', year: 'a year' } as const;
const usd = (c: number) => (c / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD' });
const date = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString('en-US', { timeZone: 'UTC', month: 'long', day: 'numeric', year: 'numeric' });

function LineForm({ client, line, items, places, sellers, today }: { client: number; sellers: Seller[]; line?: Line; items: PickItem[]; places: { id: string; name: string }[]; today: string }) {
  const [state, action, busy] = useActionState(saveLine, undefined);
  const [v, set] = useState({ what: line?.what ?? '', value: line ? String(line.value / 100) : '', every: line?.every ?? ('month' as Every), says: line?.says ?? '', location: line?.location_id ?? '' });
  return (
    <form action={action} className="max-w-[760px] space-y-5">
      <input type="hidden" name="client" value={client} />
      {line && <input type="hidden" name="id" value={line.id} />}
      {!line && items.length > 0 && <label className={label}>Pick from your items<select defaultValue="" onChange={(e) => { const i = items.find((x) => String(x.id) === e.target.value); if (i) set({ what: i.name, value: i.price ? String(i.price / 100) : '', every: i.every, says: i.says, location: i.location_id ?? v.location }); }} className={field}><option value="">Or type one below</option>{items.map((i) => <option key={i.id} value={i.id}>{i.name}{i.price ? `, ${usd(i.price)} ${PER[i.every]}` : ''}</option>)}</select></label>}
      <label className={label}>Service<input name="what" required maxLength={160} autoComplete="off" value={v.what} onChange={(e) => set({ ...v, what: e.target.value })} className={field} /></label>
      <div className="grid gap-5 sm:grid-cols-2">
        <label className={label}>Price<input name="value" inputMode="decimal" maxLength={12} autoComplete="off" value={v.value} onChange={(e) => set({ ...v, value: e.target.value })} className={field} /></label>
        <label className={label}>How often?<select name="every" value={v.every} onChange={(e) => set({ ...v, every: e.target.value as Every })} className={field}><option value="month">Every month</option><option value="year">Every year</option><option value="once">One time</option></select></label>
        <label className={label}>From which business?<select name="location" required value={v.location} onChange={(e) => set({ ...v, location: e.target.value })} className={field}><option value="" disabled>Choose one</option>{places.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
        <label className={label}>Since<input name="since" type="date" required defaultValue={line?.since ?? today} className={field} /></label>
      </div>
      <label className={label}>Printed under it on the invoice <span className="font-normal text-body">(optional)</span><input name="says" maxLength={160} autoComplete="off" placeholder="Service provided by NexCore" value={v.says} onChange={(e) => set({ ...v, says: e.target.value })} className={field} /></label>
      <label className={label}>Who sold it?<select name="seller" defaultValue={line?.sold_by ?? ''} className={field}><option value="">Same as the client</option>{sellers.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
      <fieldset><legend className="text-[17px] font-semibold text-fg">Do they pay for it?</legend><div className="mt-1 flex flex-wrap gap-x-10">{([['no', 'Bill them'], ['yes', 'Comp it']] as const).map(([k, t]) => <label key={k} className="flex min-h-[48px] items-center gap-3 text-[18px] text-fg"><input type="radio" name="comped" value={k} defaultChecked={(line?.comped ?? false) === (k === 'yes')} className="h-6 w-6 accent-[#012269]" />{t}</label>)}</div></fieldset>
      <Message state={state} />
      <Button type="submit" variant={line ? 'ghost' : 'red'} disabled={busy}>{busy ? 'Saving…' : line ? 'Save changes' : 'Add it'}</Button>
    </form>
  );
}

/** Everything a client has with us. It all goes on one invoice, billed or comped. */
export function ClientLines({ client, lines, items, places, sellers, today }: { client: number; sellers: Seller[]; lines: (Line & { times: number })[]; items: PickItem[]; places: { id: string; name: string }[]; today: string }) {
  const link = 'flex min-h-[48px] cursor-pointer items-center text-[17px] font-semibold text-fg underline underline-offset-4';
  const name = (id: string | null) => places.find((p) => p.id === id)?.name;
  return (
    <section className="mt-12">
      <div className="flex flex-wrap items-center justify-between gap-4"><h2 className="text-h2xs text-fg">Their services</h2>{lines.some((l) => !l.ended) && <Link href={`/staff/customers/${client}/invoice`} className="inline-flex min-h-[52px] items-center rounded-pill bg-navy px-7 text-[17px] font-semibold text-white">See their invoice</Link>}</div>
      <ul className="mt-4 divide-y divide-line border-y border-line empty:hidden">
        {lines.map((l) => (
          <li key={l.id} className="py-5">
            <div className="flex flex-wrap items-baseline justify-between gap-x-6"><p className="min-w-0 break-words text-[20px] font-semibold text-fg">{l.what}</p><p className="text-[20px] text-fg">{l.value ? `${usd(l.value)} ${PER[l.every]}` : <span className="text-[#C8000C]">Price needed</span>}</p></div>
            <p className="text-[17px]"><strong className="text-fg">{l.comped ? `Comped${l.value ? `, ${usd(l.value * l.times)} so far` : ''}` : l.auto_from && !l.ended ? `On auto bill, first due ${date(l.auto_from)}` : 'Billed'}</strong>. {l.says || (name(l.location_id) ? `Service provided by ${name(l.location_id)}` : "")}{(l.location_id || l.says) && ". "}{l.ended ? `${date(l.since)} to ${date(l.ended)}` : `Since ${date(l.since)}`}.{l.sold_by && ` Sold by ${sellers.find((x) => x.id === l.sold_by)?.name ?? 'someone no longer here'}.`}</p>
            <div className="flex flex-wrap items-start gap-x-7">
              <details className="max-w-full open:w-full"><summary className={link}>Change it</summary><div className="py-4"><LineForm client={client} line={l} items={items} places={places} sellers={sellers} today={today} /></div></details>
              {!l.comped && !l.ended && <details key={String(l.auto_from)} className="max-w-full open:w-full"><summary className={link}>Auto bill: {l.auto_from ? 'on' : 'off'}</summary><div className="py-4"><AutoBill id={l.id} from={l.auto_from} today={today} /></div></details>}
              {l.comped && <Link href={`/staff/comps/${l.id}`} className={link}>Comped record</Link>}
              <form action={endLine}><input type="hidden" name="id" value={l.id} /><input type="hidden" name="end" value={String(!l.ended)} /><button type="submit" className={link}>{l.ended ? 'Start it again' : 'End it'}</button></form>
            </div>
          </li>
        ))}
      </ul>
      <details key={lines.length} className="mt-4"><summary className={link}>Add a service</summary><div className="py-4"><LineForm client={client} items={items} places={places} sellers={sellers} today={today} /></div></details>
    </section>
  );
}
