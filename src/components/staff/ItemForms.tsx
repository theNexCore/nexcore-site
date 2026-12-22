'use client';

import { useActionState } from 'react';
import { bringItems, saveItem } from '@/app/staff/items/actions';
import { Button } from '@/components/Button';
import { Message } from './Forms';
import { field, label } from './styles';

export interface Item { id: number; name: string; about: string; price: number; every: 'once' | 'month' | 'year'; location_id: string | null; location: string | null; qty: number | null; active: boolean; says: string; offer: boolean }

export function ItemForm({ item, places }: { item?: Item; places: { id: string; name: string }[] }) {
  const [state, action, busy] = useActionState(saveItem, undefined);
  const optional = <span className="font-normal text-body">(optional)</span>;
  return (
    <form key={item ? undefined : state?.at} action={action} className="space-y-5">
      {item && <input type="hidden" name="id" value={item.id} />}
      <label className={label}>What is it?<input name="name" required maxLength={160} autoComplete="off" defaultValue={item?.name} className={field} /></label>
      <div className="grid gap-5 sm:grid-cols-2">
        <label className={label}>Price<input name="price" inputMode="decimal" required maxLength={12} autoComplete="off" placeholder="$25" defaultValue={item && String(item.price / 100)} className={field} /></label>
        <label className={label}>How often?<select name="every" defaultValue={item?.every ?? 'once'} className={field}><option value="once">One time</option><option value="month">Every month</option><option value="year">Every year</option></select></label>
      </div>
      <label className={label}>Where does the money go?<select name="location" required defaultValue={item?.location_id ?? ''} className={field}><option value="" disabled>Choose one</option>{places.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
      <label className={label}>How many do you have? {optional}<input name="qty" inputMode="numeric" maxLength={6} autoComplete="off" defaultValue={item?.qty ?? ''} className={field} /><span className="mt-1.5 block text-[16px] font-normal text-body">Leave it empty if you can&rsquo;t run out.</span></label>
      <label className={label}>Printed under it on the invoice {optional}<input name="says" maxLength={160} autoComplete="off" placeholder="Service provided by NexCore" defaultValue={item?.says} className={field} /></label>
      <label className={label}>Details {optional}<textarea name="about" rows={2} maxLength={1000} defaultValue={item?.about} className={field} /></label>
      <label className="flex min-h-[48px] items-center gap-3 text-[17px] text-fg"><input name="offer" type="checkbox" defaultChecked={item?.offer} className="h-6 w-6 shrink-0 accent-[#012269]" />Members can ask for this in their login</label>
      <Message state={state} />
      <Button type="submit" variant={item ? 'ghost' : 'red'} size={item ? undefined : 'lg'} disabled={busy}>{busy ? 'Saving…' : item ? 'Save changes' : 'Add it'}</Button>
    </form>
  );
}

export function BringItems() {
  const [state, action, busy] = useActionState(bringItems, undefined);
  return <form action={action} className="space-y-3"><Button type="submit" variant="ghost" disabled={busy}>{busy ? 'Looking…' : 'Bring in items from Square'}</Button><Message state={state} /></form>;
}
