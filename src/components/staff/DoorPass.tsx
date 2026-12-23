'use client';

import { useActionState } from 'react';
import { sendDoorPass } from '@/app/staff/members/actions';
import { Button } from '@/components/Button';

/** Adds them to Verkada if they aren't there, puts them in the ticked groups and sends the pass. */
export function DoorPass({ id, again, groups, picked }: { id: number; again: boolean; groups: { id: string; name: string }[]; picked: string[] }) {
  const [state, act, busy] = useActionState(sendDoorPass, undefined);
  return (
    <form action={act} className="space-y-3">
      <input type="hidden" name="id" value={id} />
      <fieldset><legend className="text-[17px] font-semibold text-fg">{again ? 'Add more doors' : 'Which doors?'}</legend>{groups.map((g) => <label key={g.id} className="flex min-h-[48px] items-center gap-3 text-[18px] text-fg"><input type="checkbox" name="group" value={g.id} defaultChecked={!again && picked.includes(g.id)} className="h-6 w-6 accent-[#012269]" />{g.name}</label>)}</fieldset>
      <Button type="submit" variant={again ? 'ghost' : 'red'} disabled={busy}>{busy ? 'One moment…' : again ? 'Send the pass again' : 'Let them in'}</Button>
      {state && <p role={state.error ? 'alert' : 'status'} className="text-[18px] font-semibold text-fg">{state.error ?? state.ok}</p>}
    </form>
  );
}
