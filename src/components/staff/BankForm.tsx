'use client';

import { useActionState } from 'react';
import { invitePartner, saveBalance } from '@/app/staff/bank/actions';
import { Button } from '@/components/Button';
import { LinkBox, Message } from './Forms';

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

export function PartnerInvite({ name = '', email = '', children }: { name?: string; email?: string; children: React.ReactNode }) {
  const [state, action, busy] = useActionState(invitePartner, undefined);
  return (
    <form action={action} className="flex max-w-[860px] flex-wrap items-end gap-5">
      {email ? <><input type="hidden" name="name" value={name} /><input type="hidden" name="email" value={email} /></> : (
        <><label className={`${label} min-w-[200px] flex-1`}>Their name<input name="name" required maxLength={120} autoComplete="off" className={field} /></label>
          <label className={`${label} min-w-[240px] flex-1`}>Their email<input name="email" type="email" required maxLength={200} autoComplete="off" className={field} /></label></>
      )}
      <Button type="submit" variant={email ? 'ghost' : 'red'} disabled={busy}>{children}</Button>
      {state && <div className="w-full space-y-3"><Message state={state} />{state.link && <LinkBox link={state.link} />}</div>}
    </form>
  );
}
