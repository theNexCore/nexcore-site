'use client';

import { useActionState, useState } from 'react';
import { giveOffice } from '@/app/staff/members/actions';
import { Button } from '@/components/Button';
import { Message } from './Forms';
import { field, label } from './styles';

/** Tick every office they're taking; each gets its own monthly price. */
export function GiveOffice({ id, offices, day }: { id: number; offices: { id: string; name: string; price: number; open: boolean }[]; day: string }) {
  const [state, action, busy] = useActionState(giveOffice, undefined);
  const [picked, setPicked] = useState<string[]>([]);
  const toggle = (oid: string) => setPicked((p) => (p.includes(oid) ? p.filter((x) => x !== oid) : [...p, oid]));
  return (
    <form action={action} className="max-w-[460px] space-y-4">
      <input type="hidden" name="id" value={id} />
      <fieldset className="space-y-2">
        <legend className="mb-2 text-[18px] font-semibold text-fg">Offices (tick all they’re taking)</legend>
        {offices.map((o) => {
          const on = picked.includes(o.id);
          return (
            <div key={o.id} className={`rounded-xl border-2 px-4 py-2 ${on ? 'border-navy' : 'border-line'}`}>
              <label className="flex min-h-[48px] items-center gap-3 text-[18px] text-fg">
                <input type="checkbox" name="office" value={o.id} checked={on} onChange={() => toggle(o.id)} className="h-6 w-6 shrink-0 accent-[#012269]" />
                <span>{o.name}, ${o.price}{o.open ? '' : ' (shown as taken)'}</span>
              </label>
              {on && <label className={label}>A month for this one<input name={`price_${o.id}`} inputMode="decimal" required defaultValue={String(o.price)} className={field} /></label>}
            </div>
          );
        })}
      </fieldset>
      <label className={label}>Starts<input name="since" type="date" required defaultValue={day} className={field} /></label>
      <label className="flex min-h-[48px] items-center gap-3 text-[18px] text-fg"><input name="comped" type="checkbox" className="h-6 w-6 shrink-0 accent-[#012269]" />Comped</label>
      <Message state={state} />
      <Button type="submit" variant="red" size="lg" disabled={busy || picked.length === 0}>{busy ? 'One moment…' : picked.length > 1 ? `Give them these ${picked.length} offices` : 'Give them this office'}</Button>
    </form>
  );
}
