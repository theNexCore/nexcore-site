'use client';

import { useActionState, useState } from 'react';
import { setEaseIn } from '@/app/staff/members/actions';
import { Button } from '@/components/Button';
import { Message } from './Forms';
import { field, label } from './styles';

export interface EaseLine { id: number; what: string; value: number; since: string; steps: { day: string; value: number }[] }

const usd = (c: number) => `$${(c / 100).toLocaleString('en-US', { minimumFractionDigits: c % 100 ? 2 : 0 })}`;
const monthsFrom = (day: string, n: number) => { const [y, m] = day.split('-').map(Number); return Array.from({ length: n }, (_, i) => { const d = new Date(Date.UTC(y!, m! - 1 + i, 1)); return d.toISOString().slice(0, 7); }); };
const monthName = (mo: string) => new Date(`${mo}-15T12:00:00Z`).toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const nice = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

/** Ease-in pricing: start lower, go up every few months until full price. Or type the steps. */
export function EaseIn({ id, lines }: { id: number; lines: EaseLine[] }) {
  const [state, action, busy] = useActionState(setEaseIn, undefined);
  const [pick, setPick] = useState(lines.length > 1 ? 0 : (lines[0]?.id ?? 0));
  const total = lines.reduce((t, x) => t + x.value, 0);
  const [own, setOwn] = useState(false);
  // What's already scheduled for a month (the total when it's all lines together), to start the month-by-month boxes.
  const priceIn = (mo: string) => {
    const picked = pick === 0 ? lines : lines.filter((x) => x.id === pick);
    if (!picked.some((x) => x.steps.some((st) => st.day.slice(0, 7) === mo))) return '';
    const c = picked.reduce((t, x) => t + ([...x.steps].reverse().find((st) => st.day.slice(0, 7) <= mo)?.value ?? x.value), 0);
    return String(c / 100);
  };
  const l = pick === 0 ? { since: lines.map((x) => x.since).sort()[0], steps: lines.flatMap((x) => x.steps) } : lines.find((x) => x.id === pick);
  return (
    <div className="space-y-4">
      {lines.length > 1 && lines.every((x) => x.steps.length) && (
        <div>
          <p className="text-[18px] font-semibold text-fg">All together</p>
          <ul className="mt-1 divide-y divide-line border-y border-line">{[...new Set(lines.flatMap((x) => x.steps.map((s) => s.day)))].sort().map((d) => { const v = lines.reduce((t, x) => t + ([...x.steps].reverse().find((s) => s.day <= d)?.value ?? x.value), 0); return <li key={d} className="flex justify-between py-2 text-[18px]"><span>From {nice(d)}</span><strong className="text-fg">{usd(v)}{v >= total ? ' (full price)' : ''}</strong></li>; })}</ul>
        </div>
      )}
      {lines.filter((x) => x.steps.length && !(lines.length > 1 && lines.every((y) => y.steps.length))).map((x) => (
        <div key={x.id}>
          <p className="text-[18px] font-semibold text-fg">{x.what}</p>
          <ul className="mt-1 divide-y divide-line border-y border-line">{x.steps.map((s) => <li key={s.day} className="flex justify-between py-2 text-[18px]"><span>From {nice(s.day)}</span><strong className="text-fg">{usd(s.value)}{s.value >= x.value ? ' (full price)' : ''}</strong></li>)}</ul>
        </div>
      ))}
      <form action={action} className="max-w-[460px] space-y-4">
        <input type="hidden" name="id" value={id} />
        <label className={label}>Which line<select name="line" value={pick} onChange={(e) => setPick(Number(e.target.value))} className={field}>{lines.length > 1 && <option value={0}>All of them together, full price {usd(total)}</option>}{lines.map((x) => <option key={x.id} value={x.id}>{x.what}, full price {usd(x.value)}</option>)}</select></label>
        {!own ? (
          <>
            <label className={label}>Start at (a month)<input name="start" inputMode="decimal" required className={field} /></label>
            <label className={label}>Then go up by<input name="up" inputMode="decimal" required className={field} /></label>
            <label className={label}>Every how many months<input name="every" type="number" min={1} max={12} defaultValue={2} required className={field} /></label>
            <label className={label}>Starting<input name="from" type="date" key={pick} defaultValue={l?.since} required className={field} /></label>
          </>
        ) : (
          <div key={pick}>
            <p className="mb-3 text-[17px]">Put what they pay each month. Leave a month blank and it stays the same as the month before. After the last month you fill in, it goes to full price{pick === 0 ? ` (${usd(total)})` : ''}.</p>
            <div className="grid grid-cols-[1fr_140px] items-center gap-x-4 gap-y-2">
              {monthsFrom(l?.since ?? new Date().toISOString().slice(0, 10), 24).map((mo) => (
                <label key={mo} className="contents"><span className="text-[18px] text-fg">{monthName(mo)}</span><input name={`m_${mo}`} inputMode="decimal" defaultValue={priceIn(mo)} placeholder="same" className={`${field} py-2`} /></label>
              ))}
            </div>
          </div>
        )}
        <button type="button" onClick={() => setOwn(!own)} className="min-h-[48px] text-[17px] font-semibold text-link underline underline-offset-4">{own ? 'Use start price and steps instead' : 'Set it month by month'}</button>
        <Message state={state} />
        <div className="flex flex-wrap gap-4">
          <Button type="submit" variant="red" size="lg" disabled={busy}>{busy ? 'One moment…' : 'Save ease-in pricing'}</Button>
          {l?.steps.length ? <button type="submit" name="clear" value="yes" formNoValidate className="min-h-[48px] text-[17px] font-semibold text-fg underline underline-offset-4">Back to full price</button> : null}
        </div>
      </form>
    </div>
  );
}
