'use client';

import { useActionState, useState } from 'react';
import { giveOffice } from '@/app/staff/members/actions';
import { Button } from '@/components/Button';
import { Message } from './Forms';
import { field, label } from './styles';

export function GiveOffice({ id, offices, day }: { id: number; offices: { id: string; name: string; price: number; open: boolean }[]; day: string }) {
  const [state, action, busy] = useActionState(giveOffice, undefined);
  const [pick, setPick] = useState('');
  const chosen = offices.find((o) => o.id === pick);
  return (
    <form action={action} className="max-w-[460px] space-y-4">
      <input type="hidden" name="id" value={id} />
      <label className={label}>Office<select name="office" required value={pick} onChange={(e) => setPick(e.target.value)} className={field}><option value="" disabled>Choose one</option>{offices.map((o) => <option key={o.id} value={o.id}>{o.name}, ${o.price}{o.open ? '' : ' (shown as taken)'}</option>)}</select></label>
      <label className={label}>What they pay a month for it<input key={pick} name="price" inputMode="decimal" required defaultValue={chosen ? String(chosen.price) : ''} className={field} /></label>
      <label className={label}>Starts<input name="since" type="date" required defaultValue={day} className={field} /></label>
      <label className="flex min-h-[48px] items-center gap-3 text-[18px] text-fg"><input name="comped" type="checkbox" className="h-6 w-6 shrink-0 accent-[#012269]" />Comped</label>
      <Message state={state} />
      <Button type="submit" variant="red" size="lg" disabled={busy}>{busy ? 'One moment…' : 'Give them this office'}</Button>
    </form>
  );
}
