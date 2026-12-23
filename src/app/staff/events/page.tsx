import { Section } from '@/components/Section';
import { ButtonLink } from '@/components/Button';
import Link from 'next/link';
import { Bar } from '@/components/staff/Bar';
import { BringIn } from '@/components/staff/EventForms';
import { events as fileEvents, type EventRecord } from '@/data/events';
import { eventbriteIdOf, eventbriteReady, upcomingOnEventbrite, type EventbriteListing } from '@/lib/eventbrite';
import { formatEventDate } from '@/lib/events';
import { getEvents, loadRecords } from '@/lib/events-server';
import { requireStaff } from '@/lib/staff/auth';
import { sql } from '@/lib/staff/db';

export default async function StaffEvents() {
  const me = await requireStaff();
  const [{ upcoming }, records, rows, counts] = await Promise.all([
    getEvents(),
    loadRecords(),
    sql<{ slug: string; data: EventRecord; status: string }>`SELECT slug, data, status FROM staff_events`,
    sql<{ event_slug: string; n: number }>`SELECT event_slug, sum(1 + guests)::int AS n FROM registrations GROUP BY 1`,
  ]);
  const n = new Map(counts.map((c) => [c.event_slug, c.n]));
  const live = records
    .map((r) => ({ r, dates: upcoming.filter((e) => e.slug === r.slug || (r.repeat && e.slug.replace(/-\d{4}-\d\d-\d\d$/, '') === r.slug)) }))
    .filter((x) => x.dates.length)
    .sort((a, b) => a.dates[0]!.startTS.localeCompare(b.dates[0]!.startTS));
  const inDb = new Set(rows.map((r) => r.slug));
  const off = [
    ...rows.filter((r) => r.status !== 'published').map((r) => ({ slug: r.slug, title: r.data.title, draft: r.status === 'draft' })),
    ...fileEvents.filter((e) => e.hidden && !inDb.has(e.slug)).map((e) => ({ slug: e.slug, title: e.title, draft: false })),
  ];

  let eb: EventbriteListing[] = [];
  let ebError = false;
  if (eventbriteReady()) {
    try {
      const have = new Set([...records, ...rows.map((r) => r.data)].map(eventbriteIdOf));
      eb = (await upcomingOnEventbrite()).filter((e) => !have.has(e.id));
    } catch (e) {
      console.error('[eventbrite]', e instanceof Error ? e.message : e);
      ebError = true;
    }
  }
  const row = 'flex flex-wrap items-center justify-between gap-x-6 gap-y-1 py-4';
  const go = 'inline-flex min-h-[48px] items-center text-[17px] font-semibold text-link underline underline-offset-4';
  return (
    <>
      <Bar me={me} />
      <Section>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h1 className="text-h2sm text-fg">Events</h1>
          <ButtonLink href="/staff/events/new" variant="red" size="lg">Create an event</ButtonLink>
        </div>
        <h2 className="mt-12 text-h2xs text-fg">On the website</h2>
        <ul className="mt-4 divide-y divide-line border-y border-line">
          {live.map(({ r, dates }) => (
            <li key={r.slug} className={row}>
              <div className="min-w-0 flex-1 basis-[260px]">
                <p className="break-words text-[20px] font-semibold text-fg">{r.title}</p>
                <p className="text-[17px]">
                  {r.repeat && 'Next: '}{formatEventDate(dates[0]!.startTS)}, {dates[0]!.timeRange}
                </p>
                {(r.register || n.has(dates[0]!.slug)) && <p className="text-[17px] font-semibold text-fg">{n.get(dates[0]!.slug) ?? 0} registered{r.capacity ? ` of ${r.capacity}` : ''}</p>}
              </div>
              <Link href={`/staff/events/${r.slug}`} className={go}>Open<span className="sr-only"> {r.title}</span></Link>
            </li>
          ))}
        </ul>
        {off.length > 0 && (
          <>
            <h2 className="mt-12 text-h2xs text-fg">Not on the website</h2>
            <ul className="mt-4 divide-y divide-line border-y border-line">
              {off.map((o) => (
                <li key={o.slug} className={row}>
                  <p className="min-w-0 flex-1 basis-[260px] break-words text-[18px] text-fg"><strong>{o.title}</strong> {o.draft ? '(draft)' : '(taken off)'}</p>
                  <Link href={`/staff/events/${o.slug}`} className={go}>Open<span className="sr-only"> {o.title}</span></Link>
                </li>
              ))}
            </ul>
          </>
        )}
        <h2 className="mt-12 text-h2xs text-fg">On Eventbrite, not here yet</h2>
        {!eventbriteReady() ? <p className="mt-3 text-[18px]">Eventbrite events show here on the live site.</p>
          : ebError ? <p className="mt-3 text-[18px]">Eventbrite didn&rsquo;t answer. Reload the page to try again.</p>
          : eb.length === 0 ? <p className="mt-3 text-[18px]">Nothing. Every upcoming Eventbrite event is already here.</p>
          : (
            <ul className="mt-4 divide-y divide-line border-y border-line">
              {eb.map((e) => (
                <li key={e.id} className={row}>
                  <div className="min-w-0 flex-1 basis-[260px]"><p className="break-words text-[20px] font-semibold text-fg">{e.title}</p><p className="text-[17px]">{formatEventDate(e.start)}</p></div>
                  <BringIn id={e.id} />
                </li>
              ))}
            </ul>
          )}
      </Section>
    </>
  );
}
