'use client';

import { useState } from 'react';
import { field, label } from '@/components/staff/styles';

const link = 'min-h-[48px] text-[17px] font-semibold text-fg underline underline-offset-4';

/** Every other business they run. As many lines as they need, up to ten. */
export function Companies({ now, onChange }: { now: { name: string; what: string; site: string }[]; onChange: () => void }) {
  const [rows, setRows] = useState(() => now.map((c, i) => ({ ...c, key: i })));
  return (
    <fieldset>
      <legend className="text-h2xs text-fg">Your other companies</legend>
      <p className="mt-2 text-[18px]">Run more than one? Add them all. We&rsquo;ll list each one with you in the member directory.</p>
      {/* Says the list was here even when it's empty, so the last one can be taken off. */}
      <input type="hidden" name="co-name" value="" /><input type="hidden" name="co-what" value="" /><input type="hidden" name="co-site" value="" />
      <ul className="mt-5 space-y-8">
        {rows.map((c, i) => (
          <li key={c.key} className="border-l-[5px] border-navy pl-5">
            <div className="grid gap-5 lg:grid-cols-2">
              <label className={label}>Company name<input name="co-name" maxLength={120} autoComplete="off" defaultValue={c.name} className={field} /></label>
              <label className={label}>Website<input name="co-site" inputMode="url" autoCapitalize="none" maxLength={300} autoComplete="off" defaultValue={c.site} className={field} /></label>
              <label className={`${label} lg:col-span-2`}>What does it do?<input name="co-what" maxLength={300} autoComplete="off" defaultValue={c.what} className={field} /></label>
            </div>
            <button type="button" onClick={() => { setRows(rows.filter((x) => x.key !== c.key)); onChange(); }} className={link}>Take it off<span className="sr-only">, company {i + 1}</span></button>
          </li>
        ))}
      </ul>
      {rows.length < 9 && <button type="button" onClick={() => setRows([...rows, { name: '', what: '', site: '', key: Math.max(-1, ...rows.map((r) => r.key)) + 1 }])} className="mt-5 inline-flex min-h-[52px] items-center rounded-pill border-2 border-navy px-7 text-[17px] font-semibold text-navy">{rows.length ? 'Add another company' : 'Add a company'}</button>}
    </fieldset>
  );
}
