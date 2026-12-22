'use client';

import { useActionState } from 'react';
import { Button } from '@/components/Button';
import { addMember, memberLink } from '@/app/staff/members/actions';
import { LinkBox, Message } from './Forms';
import { field, label } from './styles';

export function AddMember({ plans, people }: { plans: [string, string][]; people: { name: string; company: string }[] }) {
  const [state, action, busy] = useActionState(addMember, undefined);
  return (
    <form action={action} className="space-y-5">
      <label className={label}>Name<input name="name" required maxLength={120} autoComplete="off" list="directory" className={field} /></label>
      <datalist id="directory">{people.map((p) => <option key={p.name + p.company} value={p.name}>{p.company}</option>)}</datalist>
      <label className={label}>Business<input name="company" maxLength={120} autoComplete="off" className={field} /></label>
      <label className={label}>Email<input name="email" type="email" required maxLength={200} autoComplete="off" className={field} /></label>
      <label className={label}>Membership<select name="plan" required defaultValue="" className={field}><option value="" disabled>Choose one</option>{plans.map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
      <Message state={state} />
      {state?.link && <LinkBox link={state.link} />}
      <Button type="submit" variant="red" size="lg" disabled={busy}>{busy ? 'One moment…' : 'Create their login'}</Button>
    </form>
  );
}

export function MemberLink({ id }: { id: number }) {
  const [state, action] = useActionState(memberLink, undefined);
  return <form action={action}><input type="hidden" name="id" value={id} /><button type="submit" className="min-h-[48px] text-left text-[17px] font-semibold text-link underline underline-offset-4">New password link</button><Message state={state} />{state?.link && <LinkBox link={state.link} />}</form>;
}
