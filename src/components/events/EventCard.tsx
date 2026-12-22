import Link from 'next/link';
import { EventArt } from './EventArt';
import type { NexEvent } from '@/lib/events';
import { eventDateParts } from '@/lib/events';
import { cn } from '@/lib/cn';

const locationLabel = (e: NexEvent) =>
  e.locationType === 'online' ? 'Online' : e.locationName || 'NexCore';

export function EventCard({ event, past = false }: { event: NexEvent; past?: boolean }) {
  const d = eventDateParts(event.startTS);

  return (
    <article
      className={cn(
        'group flex flex-col overflow-hidden rounded-card border bg-panel transition-colors',
        past ? 'border-line opacity-80 hover:opacity-100' : 'border-line hover:border-fg/50',
      )}
    >
      <Link href={`/events/${event.slug}`} className="flex flex-1 flex-col">
        <div className="aspect-[16/9] overflow-hidden bg-page">
          <EventArt
            src={event.img}
            title={event.title}
            sizes="(max-width: 768px) 100vw, 420px"
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
          />
        </div>

        <div className="flex flex-1 flex-col p-6">
          <div className="flex items-start gap-4">
            <div
              aria-hidden="true"
              className="shrink-0 rounded-lg border border-line bg-page px-3 py-2 text-center"
            >
              <span className="block font-inter text-[16px] font-semibold tracking-[0.1em] text-link">
                {d.month}
              </span>
              <span className="block font-sora text-[22px] font-semibold leading-none text-fg">
                {d.day}
              </span>
            </div>

            <div className="min-w-0 flex-1">
              {event.series && (
                <span className="mb-1.5 inline-block rounded-pill bg-fg/[0.06] px-2.5 py-0.5 font-inter text-[16px] font-semibold text-link">
                  {event.series}
                  {event.seriesOrder ? ` · ${event.seriesOrder}` : ''}
                </span>
              )}
              <h3 className="font-sora text-[17px] font-semibold leading-snug text-fg transition-colors group-hover:text-link">
                {event.title}
              </h3>
              <p className="mt-1.5 font-inter text-[16px] text-soft">
                <time dateTime={event.startTS}>
                  {d.weekday}, {d.month} {d.day}, {d.year}
                </time>
                {event.timeRange && ` · ${event.timeRange}`}
              </p>
            </div>
          </div>

          <p className="mt-4 flex-1 font-inter text-[16px] leading-relaxed text-soft">
            {event.summary}
          </p>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span className="rounded-pill border border-line px-2.5 py-1 font-inter text-[16px] text-soft">
              {locationLabel(event)}
            </span>
            <span
              className={cn(
                'rounded-pill px-2.5 py-1 font-inter text-[16px] font-medium',
                event.priceValue === 0 ? 'bg-fg/[0.06] text-link' : 'border border-line text-body',
              )}
            >
              {event.priceLabel}
            </span>
            {event.isOccurrence && (
              <span className="rounded-pill border border-line px-2.5 py-1 font-inter text-[16px] text-soft">
                Recurring
              </span>
            )}
          </div>
        </div>
      </Link>

      {/* Ticket link is a plain outbound anchor - no embeds, per project spec. */}
      {!past && event.register && (
        <div className="border-t border-line p-4">
          <Link
            href={`/events/${event.slug}#register`}
            className="inline-flex min-h-[48px] w-full items-center justify-center rounded-pill bg-red px-5 py-2.5 font-inter text-[16px] font-semibold text-white transition-colors hover:bg-[#C9060F]"
          >
            Register
          </Link>
        </div>
      )}
      {!past && !event.register && event.link && (
        <div className="border-t border-line p-4">
          <a
            href={event.link}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex w-full items-center justify-center rounded-pill bg-navy px-5 py-2.5 font-inter text-[16px] font-semibold text-white transition-colors hover:bg-navy-mid"
          >
            {event.linkLabel}
          </a>
        </div>
      )}
    </article>
  );
}
