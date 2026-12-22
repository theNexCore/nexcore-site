'use client';

import { useActionState } from 'react';
import { Button } from '@/components/Button';
import { saveMembership } from '@/app/staff/memberships/actions';
import { Message } from './Forms';
import { field, label } from './styles';

export function MembershipForm({ id, name, price, access, includes, hours, rate }: { id: string; name: string; price: number | null; access: boolean; includes: string[]; hours: number; rate: boolean }) {
  const [state, action, busy] = useActionState(saveMembership, undefined);
  const check = 'flex min-h-[52px] items-center gap-3 text-[18px] text-fg';
  return (
    <form action={action} className="grid gap-x-10 gap-y-5 pb-10 pt-4 lg:grid-cols-[320px_1fr]">
      <input type="hidden" name="plan" value={id} />
      <div className="space-y-5">
        <label className={label}>Price a month<input name="price" inputMode="decimal" defaultValue={price === null ? '' : price / 100} placeholder="No set price" className={field} /></label>
        <label className={label}>Free room hours a month<input name="hours" type="number" min={0} max={200} step={0.5} required defaultValue={hours} className={field} />{id === 'addon' && <span className="mt-1 block font-normal">Add-ons share their main member&rsquo;s hours.</span>}</label>
        <label className={check}><input name="access" type="checkbox" defaultChecked={access} className="h-6 w-6 accent-[#012269]" />24/7 building access</label>
        <label className={check}><input name="rate" type="checkbox" defaultChecked={rate} className="h-6 w-6 accent-[#012269]" />Member prices on extra time</label>
      </div>
      <div className="space-y-5">
        <label className={label}>What they get, one on each line<textarea name="includes" rows={Math.max(6, includes.length + 1)} defaultValue={includes.join('\n')} className={`${field} py-3 leading-relaxed`} /></label>
        <Message state={state} />
        <Button type="submit" variant="ghost" disabled={busy}>Save<span className="sr-only"> {name}</span></Button>
      </div>
    </form>
  );
}
