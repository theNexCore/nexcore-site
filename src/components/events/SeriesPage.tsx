import Image from 'next/image';
import Link from 'next/link';
import { Section, Eyebrow } from '@/components/Section';
import { EventCard } from './EventCard';
import type { EventSeriesInfo, NexEvent } from '@/lib/events';

/**
 * /events/<series-id>: every date of one series, in the normal grid. Recurring
 * events arrive already expanded into their upcoming occurrences.
 */
export function SeriesPage({ series, events }: { series: EventSeriesInfo; events: NexEvent[] }) {
  const upcoming = events.filter((e) => !e.isPast);
  const past = events.filter((e) => e.isPast).reverse();

  return (
    <>
      <Section>
        <Link href="/events#calendar" className="font-inter text-[16px] text-link hover:text-fg">
          ← All events
        </Link>

        <div className="mt-8 flex flex-col gap-8">
          {series.logo && (
            <div
              className="max-w-3xl overflow-hidden rounded-card"
              style={{ backgroundColor: series.logoBg }}
            >
              <Image
                src={series.logo}
                alt={series.name}
                width={1920}
                height={1080}
                priority
                sizes="(max-width: 768px) 100vw, 768px"
                className="h-auto w-full"
              />
            </div>
          )}
          <div className="max-w-2xl">
            <Eyebrow>EVENT SERIES</Eyebrow>
            <h1 className="text-balance font-sora text-h2sm font-semibold text-fg">
              {series.name}
            </h1>
            <p className="mt-5 font-inter text-[17px] leading-relaxed text-body">
              {series.summary}
            </p>
          </div>
        </div>
      </Section>

      <Section tone="lift">
        <Eyebrow>UPCOMING DATES</Eyebrow>
        {upcoming.length === 0 ? (
          <p className="mt-6 rounded-card border border-line bg-page p-8 text-center font-inter text-[16px] text-soft">
            No upcoming {series.name} dates are scheduled right now. Check back soon.
          </p>
        ) : (
          <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {upcoming.slice(0, 8).map((e) => (
              <EventCard key={e.slug} event={e} />
            ))}
          </div>
        )}
        {upcoming.length > 8 && (
          <details className="mt-8">
            <summary className="flex min-h-[64px] cursor-pointer items-center rounded-card border border-line bg-page px-6 py-4 font-sora text-[20px] font-semibold text-fg hover:bg-wash">More dates ({upcoming.length - 8})</summary>
            <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {upcoming.slice(8).map((e) => (
                <EventCard key={e.slug} event={e} />
              ))}
            </div>
          </details>
        )}

        {past.length > 0 && (
          <details className="mt-8">
            <summary className="flex min-h-[64px] cursor-pointer items-center rounded-card border border-line bg-page px-6 py-4 font-sora text-[20px] font-semibold text-fg hover:bg-wash">Past dates ({past.length})</summary>
            <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {past.map((e) => (
                <EventCard key={e.slug} event={e} past />
              ))}
            </div>
          </details>
        )}
      </Section>
    </>
  );
}
