'use client';

import Image from 'next/image';
import { useActionState, useEffect, useRef, useState } from 'react';
import { Button } from '@/components/Button';
import { Message } from '@/components/staff/Forms';
import { cn } from '@/lib/cn';

export interface DayOffice { id: string; name: string; desc: string; photos: string[] }

/** Tap an office, then book it. The price is on the button. */
export function OfficeDayPicker({ offices, day, cents, pay = false, action, children }: {
  offices: DayOffice[]; day: string;
  /** Null when staff are booking. */
  cents: number | null; pay?: boolean;
  action: (s: { error: string; at: number } | undefined, f: FormData) => Promise<{ error: string; at: number } | undefined>;
  children?: React.ReactNode;
}) {
  const [state, submit, busy] = useActionState(action, undefined);
  const [office, setOffice] = useState('');
  const next = useRef<HTMLDivElement>(null);
  useEffect(() => { if (office) next.current?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'nearest' }); }, [office]);
  const pick = offices.find((o) => o.id === office);
  const price = cents === null ? '' : `$${cents / 100}`;
  return (
    <form action={submit} className="space-y-8">
      <input type="hidden" name="office" value={pick?.id ?? ''} />
      <input type="hidden" name="day" value={day} />
      <input type="hidden" name="charge" value={cents ?? ''} />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {offices.map((o) => (
          <button key={o.id} type="button" aria-pressed={o.id === office} onClick={() => setOffice(o.id)} className={cn('flex overflow-hidden rounded-card border-[3px] text-left sm:flex-col', o.id === office ? 'border-red' : 'border-line')}>
            {o.photos[0] && <Image src={o.photos[0]} alt="" width={600} height={400} sizes="(max-width: 639px) 40vw, 380px" className="w-[40%] shrink-0 object-cover sm:aspect-[3/2] sm:w-full" />}
            <span className="block min-w-0 p-4"><strong className="block text-[20px] leading-tight text-fg">{o.name}</strong><span className="mt-1.5 line-clamp-3 text-[16px]">{o.desc}</span></span>
          </button>
        ))}
      </div>
      <div ref={next} className="scroll-mb-8 space-y-6">
        {pick && children && <div className="grid gap-5 sm:grid-cols-2">{children}</div>}
        <Message state={state} />
        {pick && <Button type="submit" variant="red" size="lg" disabled={busy} className="w-full sm:w-auto">{busy ? 'Booking…' : cents === null ? `Book the ${pick.name}` : pay ? `Pay ${price} for the ${pick.name}` : `Book the ${pick.name} for ${price}`}</Button>}
      </div>
    </form>
  );
}
