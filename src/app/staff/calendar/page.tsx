import Link from 'next/link';
import { Button } from '@/components/Button';
import { safeDay, shiftDay } from '@/components/DayNav';
import { Section } from '@/components/Section';
import { AppointmentForm } from '@/components/staff/AppointmentForm';
import { Bar } from '@/components/staff/Bar';
import { field, label } from '@/components/staff/styles';
import { calendar } from '@/lib/appointments';
import { cn } from '@/lib/cn';
import { formatEventDate } from '@/lib/events';
import { requireStaff } from '@/lib/staff/auth';
import { sql } from '@/lib/staff/db';
import { today } from '@/lib/ticker';
import { cancelAppointment } from './actions';

export const metadata = { title: 'Calendar' };
const short = (d: string, o: Intl.DateTimeFormatOptions) => new Date(`${d}T00:00:00Z`).toLocaleDateString('en-US', { timeZone: 'UTC', ...o });

/** Everything booked at NexCore, a week at a time. This is the only calendar. */
export default async function Calendar({ searchParams }: { searchParams: Promise<{ day?: string; from?: string; added?: string }> }) {
  const me = await requireStaff();
  const q = await searchParams;
  const now = today();
  const fromId = typeof q.from === 'string' && /^\d{1,9}$/.test(q.from) ? Number(q.from) : 0;
  const [ask] = fromId ? await sql<{ id: number; name: string; email: string; phone: string; fields: Record<string, unknown> }>`SELECT id, name, email, phone, fields FROM submissions WHERE id = ${fromId} AND form = 'Tour request'` : [];
  const day = safeDay(q.day, safeDay(ask?.fields.preferredDay, now));
  const monday = shiftDay(day, -((new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7));
  const days = Array.from({ length: 7 }, (_, i) => shiftDay(monday, i));
  const [items, members] = await Promise.all([calendar(monday, shiftDay(monday, 7)), sql<{ id: number; name: string }>`SELECT id, name FROM member_accounts WHERE active ORDER BY lower(name)`]);
  const nav = 'inline-flex min-h-[52px] items-center rounded-pill border-2 border-navy px-6 text-[17px] font-semibold text-navy';
  const note = ask ? [ask.fields.preferredTime && `Asked for ${String(ask.fields.preferredTime).toLowerCase()}`, ask.fields.brings].filter(Boolean).join('. ').slice(0, 500) : '';
  return (
    <>
      <Bar me={me} />
      <Section>
        <h1 className="text-h2sm text-fg">Calendar</h1>
        <p className="mb-6 mt-2 text-[22px] font-semibold text-fg">Week of {formatEventDate(monday)}</p>
        {q.added && <p role="status" className="mb-6 border-l-[5px] border-navy pl-4 text-[18px] font-semibold text-fg">It&rsquo;s on the calendar.</p>}
        <div className="mb-3 flex flex-wrap gap-3"><Link href={`/staff/calendar?day=${shiftDay(monday, -7)}`} className={nav}>Week before</Link><Link href="/staff/calendar" className={nav}>This week</Link><Link href={`/staff/calendar?day=${shiftDay(monday, 7)}`} className={nav}>Next week</Link><Link href="#add" className={cn(nav, 'bg-navy !text-white')}>Add something</Link></div>
        <form className="flex items-end gap-3"><label className={label}>Go to a date<input key={day} type="date" name="day" defaultValue={day} className={field} /></label><Button type="submit" variant="ghost">Go</Button></form>
        <div className="mt-10 grid gap-x-4 gap-y-8 xl:grid-cols-7">
          {days.map((d) => {
            const list = items.filter((x) => x.day === d);
            return (
              <section key={d} aria-label={formatEventDate(d)} className="min-w-0">
                <h2 className={cn('border-b-[3px] pb-2 text-[20px] font-semibold text-fg', d === now ? 'border-red' : 'border-navy')}>{short(d, { weekday: 'short' })} <span className="font-normal">{short(d, { month: 'short', day: 'numeric' })}</span>{d === now && <span className="text-[#C8000C]"> Today</span>}</h2>
                {list.length === 0 && <p className="py-3 text-[17px]">Nothing</p>}
                <ul className="divide-y divide-line">
                  {list.map((x) => (
                    <li key={x.key} className="py-3">
                      <p className="text-[16px] font-semibold text-fg">{x.a}{x.b && ` to ${x.b}`}</p>
                      <p className="mt-1"><span className={cn('inline-block rounded-md px-2 py-0.5 text-[15px] font-semibold', x.what === 'Event Center' ? 'bg-red text-white' : x.type === 'appointment' ? 'bg-navy text-white' : 'bg-wash text-navy')}>{x.what}</span></p>
                      <p className="mt-1 break-words text-[17px] leading-snug text-fg">{x.href ? <Link href={x.href} className="underline underline-offset-4">{x.who}</Link> : x.who}</p>
                      {x.detail && <p className="break-words text-[16px] leading-snug">{x.detail}</p>}
                      {x.type === 'appointment' && <details><summary className="flex min-h-[44px] cursor-pointer items-center text-[16px] font-semibold text-fg underline underline-offset-4">Cancel</summary><form action={cancelAppointment}><input type="hidden" name="id" value={x.id} /><p className="mb-2 text-[16px]">They won&rsquo;t get an email, so let them know.</p><Button type="submit" variant="ghost">Yes, cancel it</Button></form></details>}
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
        <div id="add" className="mt-16 scroll-mt-40 border-t border-line pt-10">
          <h2 className="text-h2xs text-fg">{ask ? `Book ${ask.name}’s tour` : 'Add to the calendar'}</h2>
          <p className="mt-3 text-[18px]">For a conference room, the War Room, the Studio or an office, use <Link href={`/staff/rooms?day=${day}`} className="font-semibold text-link underline underline-offset-4">Rooms</Link>. It shows up here too.</p>
          <AppointmentForm key={`${day}-${ask?.id ?? 0}-${items.length}`} day={day} members={members} from={ask && { id: ask.id, name: ask.name, email: ask.email, phone: ask.phone, note }} />
        </div>
      </Section>
    </>
  );
}
