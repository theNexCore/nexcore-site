'use client';

import { useActionState } from 'react';
import { markPaid } from '@/app/staff/sales/actions';
import { Button } from '@/components/Button';
import { categories } from '@/data/expense-categories';
import { Message } from './Forms';
import { field, label } from './styles';

export function PaidForm({ kind, name, amount, label: words, today }: { kind: string; name: string; amount: number; label: string; today: string }) {
  const [state, action, busy] = useActionState(markPaid, undefined);
  return (
    <form action={action} className="mt-5 flex max-w-[860px] flex-wrap items-end gap-5">
      <input type="hidden" name="kind" value={kind} /><input type="hidden" name="name" value={name} /><input type="hidden" name="amount" value={amount} />
      <label className={`${label} min-w-[200px] flex-1`}>Day you paid<input name="day" type="date" required defaultValue={today} max={today} className={field} /></label>
      <label className={`${label} min-w-[200px] flex-1`}>How<input name="how" maxLength={120} placeholder="Check 1042, Zelle" autoComplete="off" className={field} /></label>
      <Button type="submit" variant="red" disabled={busy}>Mark {words} paid</Button>
      <div className="w-full"><Message state={state} /></div>
    </form>
  );
}

export function CategorySelect({ value, name }: { value: string; name: string }) {
  return (
    <select name="category" defaultValue={value} aria-label={`Category for ${name}`} className={`${field} !mt-0`}>
      <option value="">Pick one</option>
      <optgroup label="Business expense">{categories.filter((c) => !c.out).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</optgroup>
      <optgroup label="Doesn&rsquo;t count as an expense">{categories.filter((c) => c.out).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</optgroup>
    </select>
  );
}
