'use client';

import { useActionState } from 'react';
import { saveComp } from '@/app/staff/comps/actions';
import { Button } from '@/components/Button';
import { Message } from './Forms';
import { field, label } from './styles';

export interface Comp { id: number; name: string; what: string; value: number; since: string; ended: string | null; note: string; series: string | null; every: 'once' | 'month' | 'year'; says: string }
export interface Bill { series: string; label: string }

export function CompForm({ comp, today, bills }: { comp?: Comp; today: string; bills: Bill[] }) {
  const [state, action, busy] = useActionState(saveComp, undefined);
  return (
    <form key={comp ? undefined : state?.at} action={action} className="space-y-5">
      {comp && <input type="hidden" name="id" value={comp.id} />}
      <label className={label}>Who&rsquo;s it for?<input name="name" required maxLength={120} autoComplete="off" defaultValue={comp?.name} className={field} /></label>
      <label className={label}>What&rsquo;s comped?<input name="what" list="comp-what" required maxLength={120} autoComplete="off" defaultValue={comp?.what} className={field} /></label>
      <div className="grid gap-5 sm:grid-cols-2">
        <label className={label}>Worth<input name="value" inputMode="decimal" required maxLength={12} autoComplete="off" placeholder="$199" defaultValue={comp && String(comp.value / 100)} className={field} /></label>
        <label className={label}>Since<input name="since" type="date" required defaultValue={comp?.since ?? today} className={field} /></label>
      </div>
      <label className={label}>How often?<select name="every" defaultValue={comp?.every ?? 'month'} className={field}><option value="month">Every month</option><option value="year">Every year</option><option value="once">One time</option></select></label>
      <label className={label}>Printed under it on the invoice <span className="font-normal text-body">(optional)</span><input name="says" maxLength={160} autoComplete="off" placeholder="Service provided by NexCore" defaultValue={comp?.says} className={field} /></label>
      <label className={label}>Why, or anything to remember <span className="font-normal text-body">(optional)</span><textarea name="note" rows={2} maxLength={500} defaultValue={comp?.note} className={field} /></label>
      {bills.length > 0 && <label className={label}>Square bill it covers <span className="font-normal text-body">(optional)</span><select name="series" defaultValue={comp?.series ?? ''} className={field}><option value="">None</option>{bills.map((b) => <option key={b.series} value={b.series}>{b.label}</option>)}</select><span className="mt-1.5 block text-[16px] font-normal text-body">That bill stops counting as owed or as revenue here. It still has to be canceled in Square.</span></label>}
      <Message state={state} />
      <Button type="submit" variant={comp ? 'ghost' : 'red'} size={comp ? undefined : 'lg'} disabled={busy}>{busy ? 'Saving…' : comp ? 'Save changes' : 'Add it'}</Button>
    </form>
  );
}
