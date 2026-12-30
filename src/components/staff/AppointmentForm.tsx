'use client';

import { startTransition, useActionState, useState } from 'react';
import { addToCalendar } from '@/app/staff/calendar/actions';
import { Button } from '@/components/Button';
import { Message } from './Forms';
import { field, label } from './styles';

const MINUTES = { tour: 30, onboarding: 60, 'event-center': 120 } as const;
type Kind = keyof typeof MINUTES;
const later = (t: string, m: number) => {
  const n = Math.min(23 * 60 + 55, Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5)) + m);
  return `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`;
};

export function AppointmentForm({ day, members, from }: {
  day: string; members: { id: number; name: string }[];
  /** A tour request from the inbox. */
  from?: { id: number; name: string; email: string; phone: string; note: string };
}) {
  const [state, action, pending] = useActionState(addToCalendar, undefined);
  const [v, setV] = useState({ kind: (from ? 'tour' : 'event-center') as Kind, member: '', name: from?.name ?? '', email: from?.email ?? '', phone: from?.phone ?? '', note: from?.note ?? '', day, endDay: day, start: '10:00', end: from ? '10:30' : '12:00' });
  const [sure, setSure] = useState(false);
  const [tell, setTell] = useState(true);
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => { setSure(false); setV({ ...v, [k]: e.target.value }); };
  return (
    <form
      onSubmit={(e) => {
        // Sent by hand: React clears a form after its action, which would flip the menus back after an error.
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        startTransition(() => action(f));
      }}
      className="mt-6 max-w-[900px] space-y-6">
      {from && <input type="hidden" name="from" value={from.id} />}
      <div className="grid gap-5 sm:grid-cols-2">
        <label className={label}>What is it?<select name="kind" value={v.kind} onChange={(e) => { const kind = e.target.value as Kind; setV({ ...v, kind, end: later(v.start, MINUTES[kind]), endDay: v.day }); }} className={field}><option value="event-center">Event Center</option><option value="tour">Tour</option><option value="onboarding">Onboarding</option></select></label>
        <label className={label}>Who&rsquo;s it for?<select name="member" value={v.member} onChange={set('member')} className={field}><option value="">Not a member</option>{members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select></label>
        {v.member === '' && <>
          <label className={label}>Their name<input name="name" value={v.name} onChange={set('name')} maxLength={120} autoComplete="off" className={field} /></label>
          <label className={label}>Email<input name="email" type="email" value={v.email} onChange={set('email')} maxLength={200} autoComplete="off" className={field} /></label>
        </>}
        <label className={label}>Phone<input name="phone" type="tel" value={v.phone} onChange={set('phone')} maxLength={40} autoComplete="off" className={field} /></label>
        <label className={label}>Notes<input name="note" value={v.note} onChange={set('note')} maxLength={500} autoComplete="off" className={field} /></label>
        <label className={label}>Day<input name="day" type="date" required value={v.day} onChange={(e) => { setSure(false); setV({ ...v, day: e.target.value, endDay: e.target.value }); }} className={field} /></label>
        {v.kind === 'event-center' && <label className={label}>Last day<input name="endDay" type="date" required min={v.day} value={v.endDay} onChange={set('endDay')} className={field} /></label>}
        <label className={label}>Starts<input name="start" type="time" step={300} required value={v.start} onChange={(e) => { setSure(false); setV({ ...v, start: e.target.value, end: e.target.value ? later(e.target.value, MINUTES[v.kind]) : v.end }); }} className={field} /></label>
        <label className={label}>Ends<input name="end" type="time" step={300} required value={v.end} onChange={set('end')} className={field} /></label>
      </div>
      <label className="flex min-h-[48px] items-center gap-3 text-[17px] text-fg"><input name="tell" type="checkbox" checked={tell} onChange={(e) => setTell(e.target.checked)} className="h-6 w-6 accent-[#012269]" />Email them the day and time</label>
      <Message state={state} />
      {state?.ask && <label className="flex min-h-[48px] items-center gap-3 text-[17px] font-semibold text-fg"><input name="sure" type="checkbox" checked={sure} onChange={(e) => setSure(e.target.checked)} className="h-6 w-6 accent-[#012269]" />That event is in another room. Book it anyway.</label>}
      <Button type="submit" variant="red" size="lg" disabled={pending}>{pending ? 'One moment…' : 'Put it on the calendar'}</Button>
    </form>
  );
}
