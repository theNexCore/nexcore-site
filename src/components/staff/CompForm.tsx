'use client';

import { useActionState } from 'react';
import { saveComp } from '@/app/staff/comps/actions';
import { Button } from '@/components/Button';
import { Message } from './Forms';
import { field, label } from './styles';

export interface Comp { id: number; name: string; what: string; value: number; since: string; ended: string | null; note: string }

export function CompForm({ comp, today }: { comp?: Comp; today: string }) {
  const [state, action, busy] = useActionState(saveComp, undefined);
  return (
    <form key={comp ? undefined : state?.at} action={action} className="space-y-5">
      {comp && <input type="hidden" name="id" value={comp.id} />}
      <label className={label}>Who&rsquo;s it for?<input name="name" required maxLength={120} autoComplete="off" defaultValue={comp?.name} className={field} /></label>
      <label className={label}>What&rsquo;s comped?<input name="what" list="comp-what" required maxLength={120} autoComplete="off" defaultValue={comp?.what} className={field} /></label>
      <div className="grid gap-5 sm:grid-cols-2">
        <label className={label}>Worth a month<input name="value" inputMode="decimal" required maxLength={12} autoComplete="off" placeholder="$199" defaultValue={comp && String(comp.value / 100)} className={field} /></label>
        <label className={label}>Since<input name="since" type="date" required defaultValue={comp?.since ?? today} className={field} /></label>
      </div>
      <label className={label}>Why, or anything to remember <span className="font-normal text-body">(optional)</span><textarea name="note" rows={2} maxLength={500} defaultValue={comp?.note} className={field} /></label>
      <Message state={state} />
      <Button type="submit" variant={comp ? 'ghost' : 'red'} size={comp ? undefined : 'lg'} disabled={busy}>{busy ? 'Saving…' : comp ? 'Save changes' : 'Add it'}</Button>
    </form>
  );
}
