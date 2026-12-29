'use client';

import { useActionState, useState } from 'react';
import { Button } from '@/components/Button';
import { addMember, addTeammate, memberLink, putOnInvoice, saveAi, saveCredit, saveDoorCode, saveRoomNames, setPlan } from '@/app/staff/members/actions';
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
      {state?.id && <a href={`/staff/members/${state.id}`} className="inline-flex min-h-[56px] items-center rounded-full bg-navy px-7 text-[19px] font-semibold text-white">Walk them through it now →</a>}
      {state?.link && <LinkBox link={state.link} />}
      <Button type="submit" variant="red" size="lg" disabled={busy}>{busy ? 'One moment…' : 'Start onboarding'}</Button>
    </form>
  );
}

export function MemberLink({ id }: { id: number }) {
  const [state, action] = useActionState(memberLink, undefined);
  return <form action={action}><input type="hidden" name="id" value={id} /><button type="submit" className="min-h-[48px] text-left text-[17px] font-semibold text-link underline underline-offset-4">New password link</button><Message state={state} />{state?.link && <LinkBox link={state.link} />}</form>;
}

export function PutOnInvoice({ id, plan, price, day, more, staff }: { id: number; plan: string; price: number | null; day: string; more: boolean; staff: boolean }) {
  const [state, action, busy] = useActionState(putOnInvoice, undefined);
  return (
    <form action={action} className="max-w-[460px] space-y-4">
      <input type="hidden" name="id" value={id} />
      <p className="text-[18px]">{more ? `Is their ${plan} one of those? If not, add it.` : `Their ${plan} isn’t on an invoice yet.`} This doesn&rsquo;t charge anyone.</p>
      <div className="grid grid-cols-2 gap-4">
        <label className={label}>Price a month<input name="price" inputMode="decimal" required defaultValue={price === null ? '' : price / 100} className={field} /></label>
        <label className={label}>Billed or comped?<select name="comped" defaultValue={staff ? 'yes' : 'no'} className={field}><option value="no">Billed</option><option value="yes">Comped</option></select></label>
      </div>
      <label className={label}>Since<input name="since" type="date" required defaultValue={day} className={field} /></label>
      <Message state={state} />
      <Button type="submit" variant="ghost" disabled={busy}>Add their membership</Button>
    </form>
  );
}

export function Credit({ id, by, partner, seller, people, sellers }: { id: number; by: string; partner: boolean; seller: number | null; people: string[]; sellers: { id: number; name: string }[] }) {
  const [state, action, busy] = useActionState(saveCredit, undefined);
  return (
    <form action={action} className="max-w-[460px] space-y-4">
      <input type="hidden" name="id" value={id} />
      <label className={label}>Who referred them?<input name="referred" maxLength={160} autoComplete="off" list="referrers" defaultValue={by} className={field} /></label>
      <datalist id="referrers">{people.map((p) => <option key={p} value={p} />)}</datalist>
      <label className="flex min-h-[48px] items-center gap-3 text-[18px] text-fg"><input type="checkbox" name="partner" defaultChecked={partner} className="h-6 w-6 shrink-0 accent-[#012269]" />They&rsquo;re a referral partner and get 20% for life</label>
      <label className={label}>Assigned to<select key={seller} name="seller" defaultValue={seller ?? ''} className={field}><option value="">Nobody yet</option>{sellers.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
      <Message state={state} />
      <Button type="submit" variant="ghost" disabled={busy}>Save</Button>
    </form>
  );
}

/** Someone else from the same business: their own login, onboarding and membership. */
export function AddTeammate({ id, plans, plan, company }: { id: number; plans: [string, string][]; plan: string; company: string }) {
  const [state, action, busy] = useActionState(addTeammate, undefined);
  return (
    <form action={action} className="max-w-[460px] space-y-4">
      <input type="hidden" name="id" value={id} />
      <label className={label}>Name<input name="name" required maxLength={120} autoComplete="off" className={field} /></label>
      <label className={label}>Email<input name="email" type="email" required maxLength={200} autoComplete="off" className={field} /></label>
      <label className={label}>Membership<select name="plan" defaultValue={plan} className={field}>{plans.map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
      {company && <p className="text-[17px]">They’ll be under {company}.</p>}
      <Message state={state} />
      {state?.id && <a href={`/staff/members/${state.id}`} className="inline-flex min-h-[56px] items-center rounded-full bg-navy px-7 text-[19px] font-semibold text-white">Walk them through it now →</a>}
      {state?.link && <LinkBox link={state.link} />}
      <Button type="submit" variant="red" size="lg" disabled={busy}>{busy ? 'One moment…' : 'Add and start their onboarding'}</Button>
    </form>
  );
}

export function DoorCode({ id, code }: { id: number; code: string }) {
  const [state, action, busy] = useActionState(saveDoorCode, undefined);
  return (
    <form action={action} className="mb-8 max-w-[460px] space-y-4 rounded-card border-2 border-navy p-5">
      <input type="hidden" name="id" value={id} />
      <label className={label}>Office door code, 4 to 8 digits (same on each of their offices)<input name="code" inputMode="numeric" pattern="[0-9]{4,8}" maxLength={8} autoComplete="off" defaultValue={code} className={field} /></label>
      <Message state={state} />
      <Button type="submit" variant="ghost" disabled={busy}>Save code</Button>
    </form>
  );
}

export function RoomNames({ id, offices }: { id: number; offices: { id: string; name: string; room: string }[] }) {
  const [state, action, busy] = useActionState(saveRoomNames, undefined);
  return (
    <form action={action} className="mb-8 max-w-[460px] space-y-4 rounded-card border-2 border-navy p-5">
      <input type="hidden" name="id" value={id} />
      <p className="text-[18px] font-semibold text-fg">Google Home name for each office</p>
      <p className="text-[17px]">What they say to run the lights and music, like “turn off the lights in Browning”.</p>
      {offices.map((o) => <label key={o.id} className={label}>{o.name}<input name={`room_${o.id}`} maxLength={40} autoComplete="off" defaultValue={o.room} className={field} /></label>)}
      <Message state={state} />
      <Button type="submit" variant="ghost" disabled={busy}>Save names</Button>
    </form>
  );
}

export function AiAssistant({ id, wanted, email }: { id: number; wanted: boolean | null; email: string }) {
  const [state, action, busy] = useActionState(saveAi, undefined);
  return (
    <form action={action} className="max-w-[460px] space-y-4">
      <input type="hidden" name="id" value={id} />
      <label className={label}>Do they want an AI assistant?<select name="wanted" defaultValue={wanted === null ? '' : wanted ? 'yes' : 'no'} className={field}><option value="">Not asked yet</option><option value="yes">Yes</option><option value="no">No</option></select></label>
      <label className={label}>Their assistant’s email<input name="email" type="email" maxLength={200} autoComplete="off" defaultValue={email} className={field} /></label>
      <p className="text-[17px]">They see this email in their back office, so they know where to send requests.</p>
      <Message state={state} />
      <Button type="submit" variant="ghost" disabled={busy}>Save</Button>
    </form>
  );
}
