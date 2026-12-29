'use client';

import { useActionState, useState } from 'react';
import { setEaseIn } from '@/app/staff/members/actions';
import { Button } from '@/components/Button';
import { Message } from './Forms';
import { field, label } from './styles';

export interface EaseLine { id: number; what: string; value: number; since: string; steps: { day: string; value: number }[] }

const usd = (c: number) => `$${(c / 100).toLocaleString('en-US', { minimumFractionDigits: c % 100 ? 2 : 0 })}`;
const nice = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

/** Ease-in pricing: start lower, go up every few months until full price. Or type the steps. */
export function EaseIn({ id, lines }: { id: number; lines: EaseLine[] }) {
  const [state, action, busy] = useActionState(setEaseIn, undefined);
  const [pick, setPick] = useState(lines.length > 1 ? 0 : (lines[0]?.id ?? 0));
  const total = lines.reduce((t, x) => t + x.value, 0);
  const [own, setOwn] = useState(false);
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
          <label className={label}>One step per line: date and price<textarea name="steps" rows={5} required placeholder={'2027-01-01 400\n2027-03-01 500\n2027-05-01 645'} className={field} /></label>
        )}
        <button type="button" onClick={() => setOwn(!own)} className="min-h-[48px] text-[17px] font-semibold text-link underline underline-offset-4">{own ? 'Use start price and steps instead' : 'Type each step myself'}</button>
        <Message state={state} />
        <div className="flex flex-wrap gap-4">
          <Button type="submit" variant="red" size="lg" disabled={busy}>{busy ? 'One moment…' : 'Save ease-in pricing'}</Button>
          {l?.steps.length ? <button type="submit" name="clear" value="yes" formNoValidate className="min-h-[48px] text-[17px] font-semibold text-fg underline underline-offset-4">Back to full price</button> : null}
        </div>
      </form>
    </div>
  );
}
