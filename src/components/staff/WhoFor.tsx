'use client';

import { useState } from 'react';
import { field, label } from './styles';

export function WhoFor({ members }: { members: { id: number; name: string }[] }) {
  const [who, setWho] = useState('');
  return (
    <>
      <label className={label}>Who&rsquo;s it for?<select name="member" value={who} onChange={(e) => setWho(e.target.value)} className={field}><option value="">Not a member</option>{members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select></label>
      {who === '' && <label className={label}>Their name<input name="guest" maxLength={120} autoComplete="off" className={field} /></label>}
      <label className="flex min-h-[48px] items-center gap-3 text-[17px] text-fg sm:col-span-2"><input name="free" type="checkbox" className="h-6 w-6 accent-[#012269]" />No charge, and don&rsquo;t use their free hours</label>
    </>
  );
}
