'use client';

import { useActionState } from 'react';
import { useFormStatus } from 'react-dom';
import { Button } from '@/components/Button';
import { getLatest, setNumber, uploadStatement } from '@/app/staff/money/actions';
import { Message } from './Forms';
import { field, label } from './styles';

function Go({ children, busy }: { children: React.ReactNode; busy: string }) {
  const { pending } = useFormStatus();
  return <Button type="submit" variant="ghost" disabled={pending}>{pending ? busy : children}</Button>;
}

export function GetLatest() {
  const [state, action] = useActionState(getLatest, undefined);
  return <form action={action} className="space-y-3"><Go busy="Checking Square…">Get the latest from Square</Go><Message state={state} /></form>;
}

export function UploadStatement({ accounts }: { accounts: string[] }) {
  const [state, action] = useActionState(uploadStatement, undefined);
  return (
    <form action={action} className="space-y-4">
      <label className={label}>Which account?<input name="account" required maxLength={60} list="bank-accounts" placeholder="Square Checking" className={field} /></label>
      <datalist id="bank-accounts">{accounts.map((a) => <option key={a} value={a} />)}</datalist>
      <label className={label}>Transactions file (CSV)<input name="file" type="file" required accept=".csv,text/csv" className={field} /></label>
      <Message state={state} />
      <Go busy="Reading it…">Upload</Go>
    </form>
  );
}

export function SetNumber({ id, number }: { id: number; number: number | null }) {
  const [state, action] = useActionState(setNumber, undefined);
  return (
    <form action={action} className="max-w-[360px] space-y-3">
      <input type="hidden" name="id" value={id} />
      <label className={label}>Customer number<input name="number" required defaultValue={number ? `C-${number}` : ''} placeholder="C-1709" className={field} /></label>
      <Message state={state} />
      <Go busy="Saving…">Save</Go>
    </form>
  );
}
