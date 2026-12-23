'use client';

import { useActionState } from 'react';
import { dropPayer, setPayer } from '@/app/staff/customers/[id]/payer';
import { Button } from '@/components/Button';
import { LinkBox, Message } from './Forms';
import { field, label } from './styles';

export function PayerForm({ id, payer }: { id: number; payer: { name: string; email: string; ready: boolean } | null }) {
  const [state, action, busy] = useActionState(setPayer, undefined);
  return (
    <div>
      <h2 className="text-h2xs text-fg">Who pays the bill</h2>
      <p className="mt-3 text-[18px]">{payer ? <><strong className="break-words text-fg">{payer.name}, {payer.email}</strong>. {payer.ready ? 'They’ve signed in.' : 'They haven’t set a password yet.'}</> : 'The client does. If someone else pays, add them. They get their own login to see and pay bills, and nothing else.'}</p>
      <form action={action} className="mt-4 space-y-4">
        <input type="hidden" name="id" value={id} />
        {payer ? <><input type="hidden" name="name" value={payer.name} /><input type="hidden" name="email" value={payer.email} /></> : <>
          <label className={label}>Their name<input name="name" required maxLength={120} autoComplete="off" className={field} /></label>
          <label className={label}>Their email<input name="email" type="email" required maxLength={200} autoComplete="off" className={field} /></label></>}
        <Message state={state} />
        {state?.link && <LinkBox link={state.link} />}
        <Button type="submit" variant="ghost" disabled={busy}>{payer ? 'New password link' : 'Give them a login'}</Button>
      </form>
      {payer && <form action={dropPayer}><input type="hidden" name="id" value={id} /><button type="submit" className="mt-2 min-h-[48px] text-[17px] font-semibold text-fg underline underline-offset-4">They don&rsquo;t pay anymore</button></form>}
    </div>
  );
}
