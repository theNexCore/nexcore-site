'use client';

import { useActionState, useEffect, useState } from 'react';
import { useFormStatus } from 'react-dom';
import { Button } from '@/components/Button';
import { memberJoin, memberLogin } from '@/app/member/actions';
import { Message } from '@/components/staff/Forms';
import { field, label } from '@/components/staff/styles';

function Go({ children }: { children: React.ReactNode }) {
  const { pending } = useFormStatus();
  return <Button type="submit" variant="red" size="lg" disabled={pending} className="w-full">{pending ? 'One moment…' : children}</Button>;
}

export function MemberLogin() {
  const [state, action] = useActionState(memberLogin, undefined);
  return (
    <form action={action} className="space-y-5">
      <label className={label}>Email<input name="email" type="email" autoComplete="username" required className={field} /></label>
      <label className={label}>Password<input name="password" type="password" autoComplete="current-password" required className={field} /></label>
      <Message state={state} />
      <Go>Sign in</Go>
    </form>
  );
}

export function MemberJoin() {
  const [state, action] = useActionState(memberJoin, undefined);
  const [token, setToken] = useState<string | null>(null);
  useEffect(() => setToken(window.location.hash.slice(1)), []);
  if (token === '') return <p className="text-[19px]">Open the full link you were sent. Part of it is missing.</p>;
  return (
    <form action={action} className="space-y-5">
      <input type="hidden" name="token" value={token ?? ''} />
      <label className={label}>New password<input name="password" type="password" autoComplete="new-password" minLength={10} required className={field} /><span className="mt-1.5 block text-[16px] font-normal text-body">At least 10 characters.</span></label>
      <label className={label}>Type it again<input name="confirm" type="password" autoComplete="new-password" minLength={10} required className={field} /></label>
      <Message state={state} />
      <Go>Save and sign in</Go>
    </form>
  );
}
