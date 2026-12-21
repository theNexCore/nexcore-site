'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import type { EventSeriesInfo, NexEvent } from '@/lib/events';
import { EventCard } from './EventCard';
import { SeriesCard } from './SeriesCard';
import { cn } from '@/lib/cn';

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** Parse "YYYY-MM-DD" as a local date (avoids UTC off-by-one). */
function localDate(ymd: string) {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(y, m - 1, d);
}

type ListItem =
  | { kind: 'event'; event: NexEvent }
  | { kind: 'series'; series: EventSeriesInfo; next: NexEvent; count: number };

/**
 * Collapse every series marked `collapse` into one card, placed where its
 * next date would have been. Everything else stays one card per event.
 */
function toListItems(events: NexEvent[], series: EventSeriesInfo[]): ListItem[] {
  const collapsible = new Map(series.filter((s) => s.collapse).map((s) => [s.id, s]));
  const counts = new Map<string, number>();
  for (const e of events) {
    if (e.seriesId && collapsible.has(e.seriesId)) {
      counts.set(e.seriesId, (counts.get(e.seriesId) ?? 0) + 1);
    }
  }

  const items: ListItem[] = [];
  const placed = new Set<string>();
  for (const e of events) {
    const s = e.seriesId ? collapsible.get(e.seriesId) : undefined;
    if (!s) {
      items.push({ kind: 'event', event: e });
    } else if (!placed.has(s.id)) {
      placed.add(s.id);
      items.push({ kind: 'series', series: s, next: e, count: counts.get(s.id) ?? 1 });
    }
  }
  return items;
}

/**
 * Native calendar + list view. No third-party calendar library, no embeds.
 *
 * The calendar shows every date. The list collapses series marked `collapse`
 * (see eventSeries in @/data/events) into a single card each.
 */
export function EventsView({
  upcoming,
  past,
  series = [],
  pastOccurrences = [],
  initialView = 'list',
}: {
  upcoming: NexEvent[];
  past: NexEvent[];
  series?: EventSeriesInfo[];
  /** Finished dates of recurring events: they fill the grid, but get no card. */
  pastOccurrences?: NexEvent[];
  /** /events opens on the list; /events/calendar opens on the calendar. */
  initialView?: 'list' | 'calendar';
}) {
  const [view, setView] = useState<'list' | 'calendar'>(initialView);
  const listItems = useMemo(() => toListItems(upcoming, series), [upcoming, series]);

  // Anchor the calendar on the first upcoming event, else today.
  const initial = upcoming[0] ? localDate(upcoming[0].date) : new Date();
  const [cursor, setCursor] = useState({ y: initial.getFullYear(), m: initial.getMonth() });

  // The grid carries past events too, dimmed, so earlier months are not blank.
  const byDate = useMemo(() => {
    const map = new Map<string, NexEvent[]>();
    for (const e of [...past, ...pastOccurrences, ...upcoming]) {
      const list = map.get(e.date) ?? [];
      list.push(e);
      map.set(e.date, list);
    }
    return map;
  }, [upcoming, past, pastOccurrences]);

  const grid = useMemo(() => {
    const first = new Date(cursor.y, cursor.m, 1);
    const startPad = first.getDay();
    const daysInMonth = new Date(cursor.y, cursor.m + 1, 0).getDate();
    const cells: (string | null)[] = [];
    for (let i = 0; i < startPad; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) {
      const ymd = `${cursor.y}-${String(cursor.m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push(ymd);
    }
    while (cells.length % 7 !== 0) cells.push(null);
    return cells;
  }, [cursor]);

  const step = (delta: number) => {
    setCursor((c) => {
      const d = new Date(c.y, c.m + delta, 1);
      return { y: d.getFullYear(), m: d.getMonth() };
    });
  };

  // Phones: the month's first upcoming day opens on its own.
  const [day, setDay] = useState<string | null>(null);
  const shownDay =
    day && grid.includes(day)
      ? day
      : (grid.find((d) => d && (byDate.get(d) ?? []).some((e) => !e.isPast)) ?? null);
  const dayLabel = (ymd: string) =>
    localDate(ymd).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });

  const todayYmd = (() => {
    const n = new Date();
    return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`;
  })();

  return (
    <>
      {/* View toggle */}
      <div
        role="group"
        aria-label="Event view"
        className="mb-10 inline-flex rounded-pill border border-line p-1"
      >
        {(['list', 'calendar'] as const).map((v) => (
          <button
            key={v}
            type="button"
            onClick={() => setView(v)}
            aria-pressed={view === v}
            className={cn(
              'min-h-[48px] rounded-pill px-6 py-2 font-inter text-[16px] font-semibold transition-colors',
              view === v ? 'bg-navy text-white' : 'text-body hover:text-fg',
            )}
          >
            {v === 'list' ? 'List' : 'Calendar'}
          </button>
        ))}
      </div>

      {view === 'calendar' ? (
        <div>
          <div className="mb-5 flex items-center justify-between">
            <h2 className="font-sora text-[26px] font-semibold text-fg">
              {MONTHS[cursor.m]} {cursor.y}
            </h2>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => step(-1)}
                aria-label="Previous month"
                className="inline-flex h-12 w-12 items-center justify-center rounded-full border border-line text-[20px] text-fg hover:bg-wash"
              >
                ←
              </button>
              <button
                type="button"
                onClick={() => step(1)}
                aria-label="Next month"
                className="inline-flex h-12 w-12 items-center justify-center rounded-full border border-line text-[20px] text-fg hover:bg-wash"
              >
                →
              </button>
            </div>
          </div>

          <div className="overflow-hidden rounded-card border border-line">
            <div className="grid grid-cols-7 bg-panel">
              {DOW.map((d) => (
                <div key={d} className="py-3 text-center text-[16px] font-semibold text-soft">
                  <span className="md:hidden">{d.slice(0, 1)}</span>
                  <span className="hidden md:inline">{d}</span>
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-px border-t border-line bg-line">
              {grid.map((ymd, i) => {
                const events = ymd ? (byDate.get(ymd) ?? []) : [];
                const on = ymd !== null && ymd === shownDay;
                const live = events.some((e) => !e.isPast);
                return (
                  <div key={i} className="min-h-[56px] bg-page md:min-h-[128px] md:p-2">
                    {ymd && (
                      <>
                        {/* Phone: the whole day is one tap target. */}
                        <button
                          type="button"
                          onClick={() => setDay(ymd)}
                          aria-pressed={on}
                          aria-label={`${dayLabel(ymd)}, ${events.length} ${events.length === 1 ? 'event' : 'events'}`}
                          className={cn(
                            'flex h-[56px] w-full flex-col items-center justify-center text-[18px] md:hidden',
                            on ? 'bg-navy font-semibold text-white' : live ? 'font-semibold text-fg' : 'text-soft',
                          )}
                        >
                          {Number(ymd.slice(-2))}
                          <span
                            aria-hidden="true"
                            className={cn('mt-1 h-2 w-2 rounded-full', live ? 'bg-red' : events.length ? 'bg-line' : 'bg-transparent')}
                          />
                        </button>
                        <div className="hidden md:block">
                          <span
                            className={cn(
                              'inline-flex h-8 w-8 items-center justify-center rounded-full text-[16px]',
                              ymd === todayYmd ? 'bg-navy font-semibold text-white' : live ? 'font-semibold text-fg' : 'text-soft',
                            )}
                          >
                            {Number(ymd.slice(-2))}
                          </span>
                          <ul className="mt-1 space-y-1">
                            {events.map((e) => (
                              <li key={e.slug}>
                                <Link
                                  href={`/events/${e.slug}`}
                                  className={cn(
                                    'block rounded px-2 py-1.5 text-[14px] leading-tight',
                                    e.isPast ? 'bg-panel text-soft' : 'bg-wash font-medium text-fg hover:bg-line',
                                  )}
                                >
                                  {e.title}
                                </Link>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-6 md:hidden" aria-live="polite">
            {shownDay && (
              <>
                <h3 className="text-[21px] text-fg">{dayLabel(shownDay)}</h3>
                {(byDate.get(shownDay) ?? []).length === 0 ? (
                  <p className="mt-2 text-[17px]">Nothing scheduled this day.</p>
                ) : (
                  <ul className="mt-3 space-y-3">
                    {(byDate.get(shownDay) ?? []).map((e) => (
                      <li key={e.slug}>
                        <Link href={`/events/${e.slug}`} className="block rounded-card border border-line p-5">
                          <span className="block font-sora text-[20px] font-semibold leading-snug text-fg">{e.title}</span>
                          <span className="mt-1 block text-[17px]">{e.timeRange} Central</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
          </div>
        </div>
      ) : (
        <>
          {upcoming.length === 0 ? (
            <p className="rounded-card border border-line bg-panel p-8 text-center font-inter text-[16px] text-soft">
              No upcoming events are scheduled right now. Check back soon.
            </p>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {listItems.map((item) =>
                item.kind === 'series' ? (
                  <SeriesCard
                    key={`series-${item.series.id}`}
                    series={item.series}
                    next={item.next}
                    count={item.count}
                  />
                ) : (
                  <EventCard key={item.event.slug} event={item.event} />
                ),
              )}
            </div>
          )}
        </>
      )}

      {past.length > 0 && (
        <section className="mt-14">
          <details>
            <summary className="flex min-h-[64px] cursor-pointer items-center rounded-card border border-line bg-page px-6 py-4 font-sora text-[20px] font-semibold text-fg hover:bg-wash">Past events ({past.length})</summary>
            <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {past.map((e) => (
                <EventCard key={e.slug} event={e} past />
              ))}
            </div>
          </details>
        </section>
      )}
    </>
  );
}
