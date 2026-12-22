'use client';

import { useActionState, useState } from 'react';
import { Button } from '@/components/Button';
import { addMember, memberLink, setPlan } from '@/app/staff/members/actions';
import { LinkBox, Message } from './Forms';
import { field, label } from './styles';

export interface Main { id: number; name: string }

function PlanFields({ plans, mains, plan, under }: { plans: [string, string][]; mains: Main[]; plan?: string; under?: number | null }) {
  const [p, setP] = useState(plan ?? '');
  return (
    <>
      <label className={label}>Membership<select name="plan" required value={p} onChange={(e) => setP(e.target.value)} className={field}>{!plan && <option value="" disabled>Choose one</option>}{plans.map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
      {p === 'addon' && <label className={label}>Under which member?<select name="under" required defaultValue={under ?? ''} className={field}><option value="" disabled>Choose one</option>{mains.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select></label>}
    </>
  );
}

export function SetPlan({ id, ...rest }: { id: number; plans: [string, string][]; mains: Main[]; plan: string; under: number | null }) {
  const [state, action, busy] = useActionState(setPlan, undefined);
  return <form action={action} className="max-w-[460px] space-y-4"><input type="hidden" name="id" value={id} /><PlanFields {...rest} /><Message state={state} /><Button type="submit" variant="ghost" disabled={busy}>Save membership</Button></form>;
}

export function AddMember({ plans, people, mains }: { mains: Main[]; plans: [string, string][]; people: { name: string; company: string }[] }) {
  const [state, action, busy] = useActionState(addMember, undefined);
  return (
    <form action={action} className="space-y-5">
      <label className={label}>Name<input name="name" required maxLength={120} autoComplete="off" list="directory" className={field} /></label>
      <datalist id="directory">{people.map((p) => <option key={p.name + p.company} value={p.name}>{p.company}</option>)}</datalist>
      <label className={label}>Business<input name="company" maxLength={120} autoComplete="off" className={field} /></label>
      <label className={label}>Email<input name="email" type="email" required maxLength={200} autoComplete="off" className={field} /></label>
      <PlanFields plans={plans} mains={mains} />
      <Message state={state} />
      {state?.link && <LinkBox link={state.link} />}
      <Button type="submit" variant="red" size="lg" disabled={busy}>{busy ? 'One moment…' : 'Start onboarding'}</Button>
    </form>
  );
}

export function MemberLink({ id }: { id: number }) {
  const [state, action] = useActionState(memberLink, undefined);
  return <form action={action}><input type="hidden" name="id" value={id} /><button type="submit" className="min-h-[48px] text-left text-[17px] font-semibold text-link underline underline-offset-4">New password link</button><Message state={state} />{state?.link && <LinkBox link={state.link} />}</form>;
}
