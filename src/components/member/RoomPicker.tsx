'use client';

import Image from 'next/image';
import { useActionState, useEffect, useMemo, useRef, useState } from 'react';
import { useFormStatus } from 'react-dom';
import { Button } from '@/components/Button';
import { cn } from '@/lib/cn';
import { Message } from '@/components/staff/Forms';
import { field, label } from '@/components/staff/styles';

export interface PickRoom { id: string; name: string; capacity: string; photo: string; rate: number; counts: boolean }
export interface PickTaken { room: string; starts: number; ends: number }

const HALF = 30 * 60_000;
const clock = (t: number) => new Date(t).toLocaleTimeString('en-US', { timeZone: 'America/Chicago', hour: 'numeric', minute: '2-digit' });
const hourOf = (t: number) => Number(new Date(t).toLocaleString('en-US', { timeZone: 'America/Chicago', hour: 'numeric', hourCycle: 'h23' }));
const long = (m: number) => (m < 60 ? '30 minutes' : `${m / 60} ${m === 60 ? 'hour' : 'hours'}`);
const usd = (c: number) => (c / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: c % 100 ? 2 : 0 });

function Book({ cost }: { cost: string }) {
  const { pending } = useFormStatus();
  return <Button type="submit" variant="red" size="lg" disabled={pending} className="w-full sm:w-auto">{pending ? 'Booking…' : cost}</Button>;
}

/** Pick a room, tap a start time, pick how long. The cost shows before anything is booked. */
export function RoomPicker({ rooms, taken, from, to, now, freeLeft, action, children, min = 30, pay = false }: {
  rooms: PickRoom[]; taken: PickTaken[]; from: number; to: number; now: number;
  /** Free minutes left that month; null hides money and hours (staff booking for a guest). */
  freeLeft: number | null;
  action: (s: { error: string; at: number } | undefined, f: FormData) => Promise<{ error: string; at: number } | undefined>;
  children?: React.ReactNode;
  /** Shortest booking, in minutes. */
  min?: number;
  /** What the button says when there's money due now. */
  pay?: boolean;
}) {
  const [state, submit] = useActionState(action, undefined);
  const [room, setRoom] = useState(rooms[0]!.id);
  const [start, setStart] = useState<number | null>(null);
  const [minutes, setMinutes] = useState(60);
  const [all, setAll] = useState(false);
  const next = useRef<HTMLDivElement>(null);
  const r = rooms.find((x) => x.id === room)!;
  const mine = useMemo(() => taken.filter((t) => t.room === room), [taken, room]);

  const free = (t: number) => t + HALF > now && !mine.some((x) => t < x.ends && t + Math.max(HALF, min * 60_000) > x.starts);
  const times: number[] = [];
  for (let t = from; t < to; t += HALF) if (all || (hourOf(t) >= 7 && hourOf(t) < 21)) times.push(t);

  // Up to the next booking, or 12 hours.
  const wall = start === null ? 0 : Math.min(start + 12 * 60 * 60_000, ...mine.filter((x) => x.starts > start).map((x) => x.starts));
  const lengths: number[] = [];
  if (start !== null) for (let m = min; start + m * 60_000 <= wall; m += 30) lengths.push(m);
  const len = lengths.includes(minutes) ? minutes : lengths[lengths.length - 1] ?? min;

  const usable = r.counts && freeLeft !== null ? Math.min(len, freeLeft) : 0;
  const charge = Math.round(((len - usable) / 60) * r.rate);

  // The time may be gone after someone else books it.
  useEffect(() => { if (start !== null && !free(start)) setStart(null); });
  useEffect(() => { if (start !== null) next.current?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'nearest' }); }, [start]);

  return (
    <form action={submit} className="space-y-10">
      <input type="hidden" name="room" value={room} />
      <input type="hidden" name="starts" value={start ?? ''} />
      <input type="hidden" name="minutes" value={len} />
      <input type="hidden" name="charge" value={charge} />
      <fieldset>
        <legend className="text-[24px] font-semibold text-fg">Which room?</legend>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
          {rooms.map((x) => (
            <button key={x.id} type="button" aria-pressed={x.id === room} onClick={() => { setRoom(x.id); setStart(null); }} className={cn('flex flex-col overflow-hidden rounded-card border-[3px] text-left', x.id === room ? 'border-red' : 'border-line')}>
              <Image src={x.photo} alt="" width={600} height={400} sizes="(max-width: 1023px) 50vw, 280px" className="aspect-[3/2] w-full object-cover" />
              <span className="block p-3 sm:p-4"><strong className="block text-[18px] leading-tight text-fg">{x.name}</strong><span className="mt-1 block text-[16px]">{x.capacity}</span>{freeLeft !== null && <span className="mt-1 block text-[16px] font-semibold text-fg">{usd(x.rate)} an hour{x.counts && freeLeft > 0 ? ' after your free hours' : ''}</span>}</span>
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className="text-[24px] font-semibold text-fg">When does it start?</legend>
        <div className="mt-4 grid grid-cols-3 gap-2.5 sm:grid-cols-5 lg:grid-cols-7">
          {times.map((t) => {
            const ok = free(t);
            return <button key={t} type="button" disabled={!ok} aria-pressed={t === start} onClick={() => setStart(t)} className={cn('min-h-[52px] rounded-lg border-2 text-[17px] font-semibold', t === start ? 'border-red bg-red text-white' : ok ? 'border-navy text-navy' : 'border-transparent bg-wash text-[#5B6472] line-through')}>{clock(t)}</button>;
          })}
        </div>
        <button type="button" onClick={() => setAll(!all)} className="mt-3 min-h-[48px] text-[17px] font-semibold text-link underline underline-offset-4">{all ? 'Just 7 AM to 9 PM' : 'Show early and late times'}</button>
      </fieldset>
      <div ref={next} className="scroll-mb-8 space-y-6">
        {start !== null && (
          <>
            <div className="grid gap-5 sm:grid-cols-2">
              <label className={label}>How long?<select value={len} onChange={(e) => setMinutes(Number(e.target.value))} className={field}>{lengths.map((m) => <option key={m} value={m}>{long(m)}, until {clock(start + m * 60_000)}</option>)}</select></label>
              <label className={label}>What&rsquo;s it for? <span className="font-normal text-body">(optional)</span><input name="title" maxLength={100} autoComplete="off" className={field} /></label>
              {children}
            </div>
            <p className="text-[20px] leading-snug text-fg"><strong>{r.name}, {clock(start)} to {clock(start + len * 60_000)}.</strong>{' '}
              {freeLeft !== null && (charge === 0 ? `Uses ${long(usable)} of your free time.` : `${usable ? `${long(usable)} free, then ` : ''}${long(len - usable)} at ${usd(r.rate)} an hour. That’s ${usd(charge)}${pay ? '.' : ', added to your bill.'}`)}
            </p>
          </>
        )}
        <Message state={state} />
        {start !== null && <Book cost={freeLeft === null || charge === 0 ? 'Book it' : pay ? `Pay ${usd(charge)}` : `Book it for ${usd(charge)}`} />}
      </div>
    </form>
  );
}
