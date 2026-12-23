'use client';

import { useActionState, useEffect, useState } from 'react';
import { partnerJoin, partnerLogin } from '@/app/partner/actions';
import { Button } from '@/components/Button';
import { Message } from '@/components/staff/Forms';
import { field, label } from '@/components/staff/styles';

const Go = ({ busy, children }: { busy: boolean; children: React.ReactNode }) => <Button type="submit" variant="red" size="lg" disabled={busy} className="w-full">{busy ? 'One moment…' : children}</Button>;

export function PartnerLogin() {
  const [state, action, busy] = useActionState(partnerLogin, undefined);
  return (
    <form action={action} className="space-y-5">
      <label className={label}>Email<input name="email" type="email" autoComplete="username" required className={field} /></label>
      <label className={label}>Password<input name="password" type="password" autoComplete="current-password" required className={field} /></label>
      <Message state={state} /><Go busy={busy}>Sign in</Go>
    </form>
  );
}

export function PartnerJoin() {
  const [state, action, busy] = useActionState(partnerJoin, undefined);
  const [token, setToken] = useState<string | null>(null);
  useEffect(() => setToken(window.location.hash.slice(1)), []);
  if (token === '') return <p className="text-[19px]">Open the full link you were sent. Part of it is missing.</p>;
  return (
    <form action={action} className="space-y-5">
      <input type="hidden" name="token" value={token ?? ''} />
      <label className={label}>New password<input name="password" type="password" autoComplete="new-password" minLength={10} required className={field} /><span className="mt-1.5 block text-[16px] font-normal text-body">At least 10 characters.</span></label>
      <label className={label}>Type it again<input name="confirm" type="password" autoComplete="new-password" minLength={10} required className={field} /></label>
      <Message state={state} /><Go busy={busy}>Save and sign in</Go>
    </form>
  );
}
