'use client';

import { useActionState } from 'react';
import { sendDoorPass } from '@/app/staff/members/actions';
import { Button } from '@/components/Button';

export function DoorPass({ id, again }: { id: number; again: boolean }) {
  const [state, act, busy] = useActionState(sendDoorPass, undefined);
  return (
    <form action={act} className="space-y-3">
      <input type="hidden" name="id" value={id} />
      <Button type="submit" variant={again ? 'ghost' : 'red'} disabled={busy}>{busy ? 'Sending…' : again ? 'Email it again' : 'Email their door pass'}</Button>
      {state && <p role={state.error ? 'alert' : 'status'} className="text-[18px] font-semibold text-fg">{state.error ?? state.ok}</p>}
    </form>
  );
}
