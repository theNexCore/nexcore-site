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
        'group flex flex-col overflow-hidden rounded-card border border-line bg-page lift-hover',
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
          <p className="text-[17px] font-semibold text-red">
            <time dateTime={event.startTS}>{d.weekday}, {d.month} {d.day}{past && `, ${d.year}`}</time>
          </p>
          <h3 className="mt-1 text-[22px] leading-snug text-fg">{event.title}</h3>
          <p className="mt-2 text-[17px]">{event.timeRange && `${event.timeRange}. `}{locationLabel(event)}{event.priceValue === 0 && '. Free'}</p>
          <p className="mt-3 line-clamp-3 text-[17px] leading-relaxed text-soft">{event.summary}</p>
        </div>
      </Link>

      {/* Ticket link is a plain outbound anchor - no embeds, per project spec. */}
      {!past && event.register && (
        <div className="px-6 pb-6">
          <Link
            href={`/events/${event.slug}#register`}
            className="inline-flex min-h-[48px] w-full items-center justify-center rounded-pill bg-red px-5 py-2.5 font-inter text-[16px] font-semibold text-white transition-colors hover:bg-[#C9060F]"
          >
            Register
          </Link>
        </div>
      )}
      {!past && !event.register && event.link && (
        <div className="px-6 pb-6">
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
