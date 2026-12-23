'use client';

import { useActionState } from 'react';
import { saveBalance } from '@/app/staff/bank/actions';
import { Button } from '@/components/Button';
import { Message } from './Forms';
import { field, label } from './styles';

export function BankForm({ today }: { today: string }) {
  const [state, action, busy] = useActionState(saveBalance, undefined);
  return (
    <form action={action} className="flex max-w-[860px] flex-wrap items-end gap-5">
      <label className={`${label} min-w-[200px] flex-1`}>Money in the bank<input name="amount" inputMode="decimal" required placeholder="$0.00" autoComplete="off" className={field} /></label>
      <label className={`${label} min-w-[200px] flex-1`}>As of<input name="day" type="date" required defaultValue={today} max={today} className={field} /></label>
      <Button type="submit" variant="red" disabled={busy}>Save</Button>
      <div className="w-full"><Message state={state} /></div>
    </form>
  );
}
