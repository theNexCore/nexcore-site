'use client';

import Image from 'next/image';
import { useActionState, useMemo, useState } from 'react';
import { useFormStatus } from 'react-dom';
import { Button } from '@/components/Button';
import { cn } from '@/lib/cn';
import { Message } from '@/components/staff/Forms';
import { field, label } from '@/components/staff/styles';

export interface PickRoom { id: string; name: string; capacity: string; photo: string; rate: number; counts: boolean }
export interface PickTaken { room: string; starts: number; ends: number }

const MIN = 60_000;
const clock = (t: number) => new Date(t).toLocaleTimeString('en-US', { timeZone: 'America/Chicago', hour: 'numeric', minute: '2-digit' });
const hhmm = (t: number) => new Date(t).toLocaleTimeString('en-GB', { timeZone: 'America/Chicago', hour: '2-digit', minute: '2-digit' });
const long = (m: number) => {
  const h = Math.floor(m / 60);
  const r = m % 60;
  return [h ? `${h} ${h === 1 ? 'hour' : 'hours'}` : '', r || !h ? `${r} minutes` : ''].filter(Boolean).join(' ');
};
/** The real moment a clock time falls on that day, including the two days the clocks change. */
function at(from: number, v: string): number | null {
  const m = /^(\d\d):(\d\d)/.exec(v);
  if (!m) return null;
  const guess = from + (Number(m[1]) * 60 + Number(m[2])) * MIN;
  return [0, 60, -60].map((d) => guess + d * MIN).find((t) => hhmm(t) === v.slice(0, 5)) ?? null;
}
const usd = (c: number) => (c / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: c % 100 ? 2 : 0 });

function Book({ cost, off }: { cost: string; off: boolean }) {
  const { pending } = useFormStatus();
  return <Button type="submit" variant="red" size="lg" disabled={pending || off} className="w-full sm:w-auto">{pending ? 'Booking…' : cost}</Button>;
}

/** Pick a room, put in any start time and any length. The cost shows before anything is booked. */
export function RoomPicker({ rooms, taken, from, to, now, freeLeft, action, children, min = 5, pay = false, bill }: {
  /** How extra time gets paid, and whether it's automatic. */
  bill?: { auto: boolean; words: string };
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
  // Starts from now today, or 9:00 on another day.
  const [time, setTime] = useState(() => hhmm(now >= from && now < to ? Math.min(Math.ceil(now / (5 * MIN)) * 5 * MIN, to - 5 * MIN) : (at(from, '09:00') ?? from)));
  const [length, setLength] = useState(Math.max(min, 30));
  const r = rooms.find((x) => x.id === room)!;
  const mine = useMemo(() => taken.filter((t) => t.room === room), [taken, room]);

  const start = at(from, time);
  const len = length;
  const end = start === null ? 0 : start + len * MIN;
  const clash = start === null ? undefined : mine.find((x) => start < x.ends && end > x.starts);
  const problem = start === null ? 'Put in a start time.'
    : start % (5 * MIN) ? 'Use a time that ends in 0 or 5, like 10:05.'
      : start < now - 5 * MIN ? 'That time has passed.'
        : len < min ? (min === 60 ? 'One hour is the shortest you can book.' : 'Pick how long you need it.')
          : clash ? `${r.name} is taken from ${clock(clash.starts)} to ${clock(clash.ends)}.` : '';

  const usable = r.counts && freeLeft !== null ? Math.min(len, freeLeft) : 0;
  const charge = Math.round(((len - usable) / 60) * r.rate);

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
            <button key={x.id} type="button" aria-pressed={x.id === room} onClick={() => setRoom(x.id)} className={cn('flex flex-col overflow-hidden rounded-card border-[3px] text-left', x.id === room ? 'border-red' : 'border-line')}>
              <Image src={x.photo} alt="" width={600} height={400} sizes="(max-width: 1023px) 50vw, 280px" className="aspect-[3/2] w-full object-cover" />
              <span className="block p-3 sm:p-4"><strong className="block text-[18px] leading-tight text-fg">{x.name}</strong><span className="mt-1 block text-[16px]">{x.capacity}</span>{freeLeft !== null && <span className="mt-1 block text-[16px] font-semibold text-fg">{usd(x.rate)} an hour{x.counts && freeLeft > 0 ? ' after your free hours' : ''}</span>}</span>
            </button>
          ))}
        </div>
      </fieldset>
      <div>
        <h2 className="text-[24px] font-semibold text-fg">When do you need it?</h2>
        <p className="mt-2 text-[18px]">{mine.length ? <>{r.name} is taken {mine.map((x, i) => <span key={x.starts}>{i > 0 && (i === mine.length - 1 ? ' and ' : ', ')}<strong className="whitespace-nowrap text-fg">{x.starts <= from ? 'midnight' : clock(x.starts)} to {x.ends >= to ? 'midnight' : clock(x.ends)}</strong></span>)}. Any other time is open.</> : `${r.name} is open all day and night.`}</p>
        <div aria-hidden="true" className="mt-4">
          <div className="relative h-9 overflow-hidden rounded-lg border-2 border-navy bg-page">
            {mine.map((x) => <span key={x.starts} className="absolute inset-y-0 bg-[#8A93A6]" style={{ left: `${(Math.max(0, x.starts - from) / (to - from)) * 100}%`, width: `${((Math.min(to, x.ends) - Math.max(from, x.starts)) / (to - from)) * 100}%` }} />)}
            {start !== null && len > 0 && <span className={cn('absolute inset-y-0', problem ? 'bg-red/50' : 'bg-red')} style={{ left: `${((start - from) / (to - from)) * 100}%`, width: `max(5px, ${((Math.min(to, end) - start) / (to - from)) * 100}%)` }} />}
          </div>
          <div className="mt-1 flex justify-between text-[16px]"><span>12 AM</span><span>6 AM</span><span>Noon</span><span>6 PM</span><span>12 AM</span></div>
        </div>
        <div className="mt-6 grid gap-5 sm:grid-cols-2">
          <label className={label}>Start time<input type="time" step={300} required value={time} onChange={(e) => setTime(e.target.value)} className={field} /></label>
          <fieldset><legend className={label}>How long?</legend>
            <div className="mt-1.5 grid grid-cols-2 gap-3">
              <select aria-label="Hours" value={Math.floor(len / 60)} onChange={(e) => setLength(Math.min(720, Number(e.target.value) * 60 + (len % 60)))} className={cn(field, '!mt-0')}>{Array.from({ length: 13 }, (_, h) => h).filter((h) => h * 60 + 55 >= min).map((h) => <option key={h} value={h}>{h} {h === 1 ? 'hour' : 'hours'}</option>)}</select>
              <select aria-label="Minutes" value={len % 60} onChange={(e) => setLength(Math.min(720, len - (len % 60) + Number(e.target.value)))} className={cn(field, '!mt-0')}>{Array.from({ length: 12 }, (_, m) => m * 5).map((m) => <option key={m} value={m}>{m} minutes</option>)}</select>
            </div>
          </fieldset>
        </div>
      </div>
      <div className="space-y-6">
        <div className="grid gap-5 sm:grid-cols-2">
          <label className={label}>What&rsquo;s it for? <span className="font-normal text-body">(optional)</span><input name="title" maxLength={100} autoComplete="off" className={field} /></label>
          {children}
        </div>
        <p aria-live="polite" className="text-[20px] leading-snug text-fg">{problem ? <strong className="block border-l-[5px] border-red pl-4">{problem}</strong> : <><strong>{r.name}, {clock(start!)} to {clock(end)}.</strong>{' '}
          {freeLeft !== null && (charge === 0 ? `Uses ${long(usable)} of your free time.` : `${usable ? `${long(usable)} free, then ` : ''}${long(len - usable)} at ${usd(r.rate)} an hour. That’s ${usd(charge)}${pay ? '.' : `, ${bill?.words ?? 'added to your bill.'}`}`)}</>}
        </p>
        {bill?.auto && <input type="hidden" name="auto" value="1" />}
        <Message state={state} />
        <Book off={Boolean(problem)} cost={freeLeft === null || charge === 0 ? 'Book it' : pay ? `Pay ${usd(charge)}` : `Book it for ${usd(charge)}`} />
      </div>
    </form>
  );
}
