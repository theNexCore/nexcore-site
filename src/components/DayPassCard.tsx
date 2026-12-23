'use client';

import { useActionState, useEffect, useState } from 'react';
import { buyDayPass } from '@/app/coworking/office-day/actions';
import { Button } from './Button';
import { Message } from './staff/Forms';
import { field, label } from './staff/styles';
import { dayPass } from '@/data/memberships';
import { site } from '@/data/site';

/** Pick the day, say who you are, pay. No pop-ups: Square's page opens right here and brings them back. */
export function DayPassCard() {
  const [state, submit, busy] = useActionState(buyDayPass, undefined);
  // Today changes; the page is built ahead of time.
  const [days, setDays] = useState<{ min: string; max: string } | null>(null);
  useEffect(() => {
    const at = (n: number) => new Date(Date.now() + n * 86_400_000).toLocaleDateString('en-CA', { timeZone: 'America/Chicago' });
    setDays({ min: at(0), max: at(30) });
  }, []);
  return (
    <div className="grid gap-10 rounded-card border border-line bg-panel p-7 md:p-12 lg:grid-cols-[1fr_1.15fr] lg:gap-16">
      <div>
        <h2 className="text-h2xs text-fg">Get a day pass</h2>
        <p className="mt-4 text-[18px] leading-relaxed">{dayPass.blurb}</p>
        <p className="mt-5"><span className="font-sora text-[44px] font-semibold leading-none text-link">{dayPass.priceLabel}</span><span className="ml-2 text-[17px]">for the day</span></p>
        <dl className="mt-6 grid grid-cols-[auto_1fr] gap-x-5 gap-y-1 text-[17px]">{site.hours.filter((h) => h.days !== 'Members').map((h) => <div key={h.days} className="contents"><dt className="font-semibold text-fg">{h.days}</dt><dd>{h.time}</dd></div>)}</dl>
      </div>
      <form action={submit} className="grid gap-5 sm:grid-cols-2">
        <label className={`${label} sm:col-span-2`}>Which day?<input name="day" type="date" required min={days?.min} max={days?.max} className={field} /></label>
        <label className={`${label} sm:col-span-2`}>Your name<input name="name" required maxLength={120} autoComplete="name" className={field} /></label>
        <label className={label}>Email<input name="email" type="email" required maxLength={160} autoComplete="email" className={field} /></label>
        <label className={label}>Phone<input name="phone" type="tel" required maxLength={40} autoComplete="tel" className={field} /></label>
        <div className="space-y-4 sm:col-span-2"><Message state={state} /><Button type="submit" variant="red" size="lg" disabled={busy} className="w-full">{busy ? 'One moment…' : `Pay ${dayPass.priceLabel}`}</Button></div>
      </form>
    </div>
  );
}
