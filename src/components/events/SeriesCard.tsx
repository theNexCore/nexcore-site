import Image from 'next/image';
import Link from 'next/link';
import type { EventSeriesInfo, NexEvent } from '@/lib/events';
import { eventDateParts } from '@/lib/events';

/**
 * One card standing in for every upcoming date of a collapsed series, so a
 * weekly event does not fill the list view. Sits in the grid at the position
 * of the series' next date.
 */
export function SeriesCard({
  series,
  next,
  count,
}: {
  series: EventSeriesInfo;
  /** The series' next upcoming occurrence. */
  next: NexEvent;
  /** Upcoming occurrences in the series. */
  count: number;
}) {
  const d = eventDateParts(next.startTS);

  return (
    <article className="group flex flex-col overflow-hidden rounded-card border border-line bg-page lift-hover">
      <Link href={`/events/${series.id}`} className="flex flex-1 flex-col">
        <div
          className="flex aspect-[16/9] items-center justify-center overflow-hidden"
          style={{ backgroundColor: series.logoBg }}
        >
          {series.logo ? (
            <Image
              src={series.logo}
              alt={series.name}
              width={1920}
              height={1080}
              sizes="(max-width: 768px) 100vw, 420px"
              className="h-full w-auto object-contain transition-transform duration-500 group-hover:scale-[1.03]"
            />
          ) : (
            <span className="font-sora text-[28px] font-semibold text-navy">{series.name}</span>
          )}
        </div>

        <div className="flex flex-1 flex-col p-6">
          <p className="text-[17px] font-semibold text-red">Next: {d.weekday}, {d.month} {d.day}</p>
          <h3 className="mt-1 text-[22px] leading-snug text-fg">{series.name}</h3>
          <p className="mt-2 text-[17px]">{next.timeRange && `${next.timeRange}. `}{count} coming up</p>
          <p className="mb-5 mt-3 line-clamp-3 text-[17px] leading-relaxed text-soft">{series.summary}</p>
          <span className="mt-auto inline-flex min-h-[48px] w-full items-center justify-center rounded-pill border-2 border-navy px-5 text-[17px] font-semibold text-navy group-hover:bg-navy group-hover:text-white">See all the dates</span>
        </div>
      </Link>
    </article>
  );
}
