import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Section } from '@/components/Section';
import { ButtonLink } from '@/components/Button';
import { Bar } from '@/components/staff/Bar';
import { AddGuest, EventForm, PullAttendees, TakeOff } from '@/components/staff/EventForms';
import { eventbriteIdOf, eventbriteReady } from '@/lib/eventbrite';
import { formatEventDate } from '@/lib/events';
import { getEvents, nowLocal } from '@/lib/events-server';
import type { Registration } from '@/lib/registrations';
import { requireStaff } from '@/lib/staff/auth';
import { sql } from '@/lib/staff/db';
import { findEvent, removeRegistration, setCheckedIn } from '../actions';

const SAVED: Record<string, string> = {
  published: 'It’s on the website.',
  draft: 'Saved as a draft. It isn’t on the website yet.',
  eventbrite: 'Here it is from Eventbrite. Look it over, then put it on the website.',
};
const FROM: Record<string, string> = { website: 'Our website', eventbrite: 'Eventbrite', door: 'Front door', staff: 'Added by staff' };

export default async function StaffEvent({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ saved?: string; date?: string }> }) {
  const me = await requireStaff();
  const { slug } = await params;
  const { saved, date } = await searchParams;
  const found = await findEvent(slug);
  if (!found) notFound();
  const { record, status } = found;
  const { upcoming } = await getEvents();
  // A repeating event has a guest list for each date.
  const dates = record.repeat ? upcoming.filter((e) => e.slug.replace(/-\d{4}-\d\d-\d\d$/, '') === slug) : [];
  const listSlug = record.repeat ? (dates.find((d) => d.date === date) ?? dates[0])?.slug : slug;
  const listDate = record.repeat ? dates.find((d) => d.slug === listSlug)?.startTS : record.start;
  const people = listSlug
    ? await sql<Registration>`SELECT id, name, email, phone, company, guests, source, checked_in_at IS NOT NULL AS checked_in FROM registrations WHERE event_slug = ${listSlug} ORDER BY lower(name), id`
    : [];
  const total = people.reduce((t, p) => t + 1 + p.guests, 0);
  const here = people.filter((p) => p.checked_in).reduce((t, p) => t + 1 + p.guests, 0);
  return (
    <>
      <Bar me={me} />
      <Section>
        <Link href="/staff/events" className="inline-flex min-h-[48px] items-center text-[17px] font-semibold text-link underline underline-offset-4">All events</Link>
        <h1 className="mt-2 break-words text-h2sm text-fg">{record.title}</h1>
        {saved && SAVED[saved] && <p role="status" className="mt-4 border-l-[5px] border-navy pl-4 text-[19px] font-semibold text-fg">{SAVED[saved]}</p>}
        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
          {status === 'published' && listSlug && record.end > '' && (record.repeat || record.end >= nowLocal()) && <ButtonLink href={`/events/${listSlug}`} variant="ghost">See it on the website</ButtonLink>}
          <ButtonLink href={`/staff/events/new?copy=${slug}`} variant="ghost">Copy to a new event</ButtonLink>
        </div>

        <div className="mt-12 grid gap-16 xl:grid-cols-[1fr_1fr]">
          <div>
            <h2 className="text-h2xs text-fg">Guest list</h2>
            {listDate && <p className="mt-2 text-[19px]">{formatEventDate(listDate)}</p>}
            {dates.length > 1 && (
              <form className="mt-4 flex flex-wrap items-end gap-3">
                <label className="block text-[17px] font-semibold text-fg">
                  Another date
                  <select name="date" defaultValue={dates.find((d) => d.slug === listSlug)?.date} className="mt-1.5 block min-h-[52px] rounded-lg border-2 border-[#8A97B8] bg-white px-4 text-[18px] text-navy">
                    {dates.map((d) => <option key={d.slug} value={d.date}>{formatEventDate(d.startTS, { weekday: undefined })}</option>)}
                  </select>
                </label>
                <button type="submit" className="min-h-[52px] rounded-pill border-2 border-navy px-6 text-[17px] font-semibold text-navy">Show</button>
              </form>
            )}
            <p className="mt-6 text-[20px] text-fg"><strong>{total}</strong> registered, <strong>{here}</strong> here{record.capacity ? `. Room for ${record.capacity}.` : '.'}</p>
            {people.length > 0 && (
              <ul className="mt-4 divide-y divide-line border-y border-line">
                {people.map((p) => (
                  <li key={p.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-4">
                    <div className="min-w-0 flex-1 basis-[220px]">
                      <p className="break-words text-[19px] font-semibold text-fg">{p.name}{p.guests > 0 && ` + ${p.guests}`}</p>
                      <p className="break-words text-[17px]">{[p.company, p.email, p.phone].filter(Boolean).join(', ') || 'No details'}</p>
                      <p className="text-[16px]">{FROM[p.source]}</p>
                    </div>
                    <div className="flex items-center gap-5">
                      <form action={setCheckedIn}>
                        <input type="hidden" name="id" value={p.id} />
                        <input type="hidden" name="on" value={String(!p.checked_in)} />
                        <button type="submit" aria-pressed={p.checked_in} className={`min-h-[48px] rounded-pill px-5 text-[17px] font-semibold ${p.checked_in ? 'border-2 border-navy text-navy' : 'bg-navy text-white'}`}>{p.checked_in ? 'Here. Undo' : 'Check in'}</button>
                      </form>
                      {p.source !== 'eventbrite' && !p.checked_in && (
                        <form action={removeRegistration}>
                          <input type="hidden" name="id" value={p.id} />
                          <button type="submit" className="min-h-[48px] text-[16px] text-fg underline underline-offset-4">Remove<span className="sr-only"> {p.name}</span></button>
                        </form>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
            {eventbriteReady() && !record.repeat && eventbriteIdOf(record) && <div className="mt-6"><PullAttendees slug={slug} /></div>}
            {listSlug && status === 'published' && (
              <>
                <h3 className="mb-4 mt-10 text-[22px] font-semibold text-fg">Add someone</h3>
                <AddGuest slug={listSlug} />
              </>
            )}
          </div>
          <div>
            <h2 className="mb-6 text-h2xs text-fg">Event details</h2>
            <EventForm record={record} slug={slug} status={status} img={record.img} />
            {status === 'published' && <div className="mt-10 border-t border-line pt-6"><TakeOff slug={slug} /></div>}
          </div>
        </div>
      </Section>
    </>
  );
}
