'use client';

import { useActionState } from 'react';
import { setAuto } from '@/app/staff/billing/actions';
import { Button } from '@/components/Button';
import { Message } from './Forms';
import { field, label } from './styles';

export function AutoBill({ id, from, today }: { id: number; from: string | null; today: string }) {
  const [state, action, busy] = useActionState(setAuto, undefined);
  return (
    <form action={action} className="max-w-[520px] space-y-4">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="on" value={from ? 'no' : 'yes'} />
      {!from && <>
        <label className={label}>Next due date<input name="from" type="date" required min={today} className={field} /></label>
        <label className="flex min-h-[52px] items-start gap-3 text-[18px] text-fg"><input name="agreed" type="checkbox" required className="mt-1 h-6 w-6 shrink-0 accent-[#012269]" />They agreed to be charged automatically for this</label>
      </>}
      <Message state={state} />
      <Button type="submit" variant="ghost" disabled={busy}>{from ? 'Take it off auto bill' : 'Put it on auto bill'}</Button>
    </form>
  );
}
