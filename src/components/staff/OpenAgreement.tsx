'use client';

import { useActionState } from 'react';
import { openAgreement } from '@/app/staff/agreement/actions';
import { Button } from '@/components/Button';
import { Message } from './Forms';
import { field, label } from './styles';

export function OpenAgreement({ id, cents, comped, office, offices = '', again }: { id: number; cents: number | null; comped: boolean; office: boolean; offices?: string; again: boolean }) {
  const [state, action, busy] = useActionState(openAgreement, undefined);
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="id" value={id} />
      <label className={label}>What they pay a month, everything together<input name="price" inputMode="decimal" defaultValue={cents ? String(cents / 100) : ''} className={field} /></label>
      <label className="flex min-h-[48px] items-center gap-3 text-[18px] text-fg"><input name="comped" type="checkbox" defaultChecked={comped} className="h-6 w-6 shrink-0 accent-[#012269]" />Comped</label>
      {office && <label className={label}>Which office<input name="office" maxLength={80} defaultValue={offices} className={field} /></label>}
      <Message state={state} />
      <Button type="submit" variant="red" size="lg" disabled={busy}>{again ? 'Sign a new one on this tablet' : 'Sign it on this tablet'}</Button>
    </form>
  );
}
