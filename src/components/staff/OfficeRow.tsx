'use client';

import { useActionState, useState } from 'react';
import { useFormStatus } from 'react-dom';
import { Button } from '@/components/Button';
import { saveOffice } from '@/app/staff/offices/actions';
import { Message } from './Forms';
import { field, label } from './styles';

function Save({ name }: { name: string }) {
  const { pending } = useFormStatus();
  return <Button type="submit" variant="ghost" disabled={pending}>{pending ? 'Saving…' : 'Save'}<span className="sr-only"> {name}</span></Button>;
}

export function OfficeRow({ id, name, available, price, tenant, kind }: { kind: 'rented' | 'comped' | 'occupied'; id: string; name: string; available: boolean; price: number; tenant: string }) {
  const [state, action] = useActionState(saveOffice, undefined);
  const [open, setOpen] = useState<string>(available ? 'yes' : kind);
  return (
    <form action={action} className="grid gap-x-6 gap-y-4 py-6 sm:grid-cols-2 lg:grid-cols-[1.2fr_190px_150px_1fr_auto] lg:items-end">
      <input type="hidden" name="id" value={id} />
      <p className="self-center text-[20px] font-semibold text-fg sm:col-span-2 lg:col-span-1">{name}</p>
      <label className={label}>Status<select name="available" value={open} onChange={(e) => setOpen(e.target.value)} className={field}><option value="yes">Available</option><option value="rented">Rented</option><option value="comped">Comped</option><option value="occupied">Occupied, not rented</option></select></label>
      <label className={label}>Price a month<input name="price" type="number" inputMode="numeric" min={1} max={20000} required defaultValue={price} className={field} /></label>
      {open === 'yes' ? <input type="hidden" name="tenant" value="" /> : <label className={label}>{open === 'rented' ? 'Rented by' : open === 'comped' ? 'Comped for' : 'Used by'}<input name="tenant" maxLength={120} defaultValue={tenant} autoComplete="off" className={field} /></label>}
      <div className="lg:col-start-5"><Save name={name} /></div>
      <div className="empty:hidden sm:col-span-2 lg:col-span-5"><Message state={state} /></div>
    </form>
  );
}
