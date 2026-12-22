import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { buildMetadata } from '@/lib/seo';
import { Section, Eyebrow } from '@/components/Section';
import { JsonLd } from '@/components/JsonLd';
import { EventArt } from '@/components/events/EventArt';
import { SeriesPage } from '@/components/events/SeriesPage';
import { MemberFace } from '@/components/members/MemberArt';
import { getMemberBySlug } from '@/lib/members-server';
import type { NexMember } from '@/lib/members';
import { ButtonLink } from '@/components/Button';
import { formatEventDate } from '@/lib/events';
import {
  getAllSeries,
  getEvents,
  getEventBySlug,
  getSeriesById,
  eventJsonLd,
} from '@/lib/events-server';
import { RegisterForm } from '@/components/events/RegisterForm';
import { spotsLeft } from '@/lib/registrations';
import { site, formattedAddress } from '@/data/site';

export const revalidate = 300;

/**
 * This route serves both single events and series pages (/events/<series-id>).
 * A series id wins; events-server warns if an event slug ever collides.
 */
export async function generateStaticParams() {
  const { all } = await getEvents();
  return [...(await getAllSeries()).map((s) => ({ slug: s.id })), ...all.map((e) => ({ slug: e.slug }))];
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;

  const series = await getSeriesById(slug);
  if (series) {
    return buildMetadata({
      title: `${series.name} — Events at NexCore`,
      description: series.summary,
      path: `/events/${series.id}`,
      image: series.logo ?? '/og/default.png',
    });
  }

  const event = await getEventBySlug(slug);
  if (!event) {
    return buildMetadata({ title: 'Event not found', description: '', path: '/events', noIndex: true });
  }

  return buildMetadata({
    title: event.title,
    description: event.summary,
    path: `/events/${event.slug}`,
    image: event.img ?? '/og/default.png',
    type: 'article',
  });
}

export default async function EventPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { seriesMap } = await getEvents();

  const series = await getSeriesById(slug);
  if (series) return <SeriesPage series={series} events={seriesMap[series.id] ?? []} />;

  const event = await getEventBySlug(slug);
  if (!event) notFound();

  const hosts = (await Promise.all(event.hosts.map(getMemberBySlug))).filter(
    (m): m is NexMember => m !== null,
  );

  const siblings = event.seriesId
    ? (seriesMap[event.seriesId] ?? []).filter((e) => e.slug !== event.slug)
    : [];

  const spots = event.register && !event.isPast ? await spotsLeft(event) : null;

  // Descriptions are plain text with newlines.
  const paragraphs = event.desc.split(/\n{1,}/).map((p) => p.trim()).filter(Boolean);

  const locationLine =
    event.locationType === 'online'
      ? 'Online'
      : [event.locationName, event.locationAddress || formattedAddress].filter(Boolean).join(' · ');

  return (
    <>
      <JsonLd data={eventJsonLd(event, hosts)} />

      <Section>
        <Link href="/events" className="font-inter text-[16px] text-link hover:text-fg">
          ← All events
        </Link>

        <div className="mt-8 grid gap-12 lg:grid-cols-[1fr_360px]">
          <article>
            {event.series && (
              <span className="mb-4 inline-block rounded-pill bg-fg/[0.06] px-3 py-1 font-inter text-[16px] font-semibold text-link">
                {event.series}
                {event.seriesOrder ? ` · Part ${event.seriesOrder}` : ''}
              </span>
            )}

            {event.isPast && (
              <p className="mb-4 inline-block rounded-pill border border-line px-3 py-1 font-inter text-[16px] text-soft">
                This event has passed
              </p>
            )}

            <h1 className="text-balance font-sora text-h2sm font-semibold text-fg">
              {event.title}
            </h1>

            <p className="mt-5 font-inter text-[17px] leading-relaxed text-body">
              {event.summary}
            </p>

            <div className="mt-9 overflow-hidden rounded-card border border-line">
              <EventArt
                src={event.img}
                title={event.title}
                width={1200}
                height={675}
                priority
                sizes="(max-width: 1024px) 100vw, 760px"
                className="aspect-[16/9] h-auto w-full object-cover"
              />
            </div>

            {event.register && !event.isPast && (
              <section id="register" className="mt-10 scroll-mt-28 rounded-card border-2 border-navy bg-page p-6 sm:p-8">
                <h2 className="font-sora text-[28px] font-semibold leading-tight text-fg">Register</h2>
                {spots !== null && spots > 0 && spots <= 20 && <p className="mt-2 text-[18px] font-semibold text-fg">{spots} {spots === 1 ? 'spot' : 'spots'} left.</p>}
                <RegisterForm
                  slug={event.slug}
                  title={event.title}
                  when={`${formatEventDate(event.startTS)}, ${event.timeRange}`}
                  full={spots !== null && spots <= 0 ? `This date is full. Call us at ${site.phones[0].number} and we’ll see what we can do.` : undefined}
                />
              </section>
            )}

            {paragraphs.length > 0 && (
              <div className="prose-nex mt-10">
                {paragraphs.map((p, i) => (
                  <p key={i}>{p}</p>
                ))}
              </div>
            )}

            {event.gallery.length > 0 && (
              <section className="mt-14">
                <h2 className="font-sora text-h3 font-semibold text-fg">Photos</h2>
                <div className="mt-6 grid gap-4 sm:grid-cols-2">
                  {event.gallery.map((src, i) => (
                    <div key={src} className="overflow-hidden rounded-card border border-line">
                      <Image
                        src={src}
                        alt={`${event.title} — photo ${i + 1}`}
                        width={800}
                        height={600}
                        sizes="(max-width: 640px) 100vw, 420px"
                        className="h-auto w-full object-cover"
                      />
                    </div>
                  ))}
                </div>
              </section>
            )}

            {siblings.length > 0 && (
              <section className="mt-14">
                <h2 className="font-sora text-h3 font-semibold text-fg">
                  More in <span className="o">{event.series}</span>
                </h2>
                <ul className="mt-6 divide-y divide-line border-y border-line">
                  {siblings.map((s) => (
                    <li key={s.slug}>
                      <Link
                        href={`/events/${s.slug}`}
                        className="group flex items-baseline justify-between gap-4 py-4"
                      >
                        <span className="font-sora text-[16px] font-medium text-fg group-hover:text-link">
                          {s.seriesOrder ? `${s.seriesOrder}. ` : ''}
                          {s.title}
                        </span>
                        <time className="shrink-0 font-inter text-[16px] text-soft">
                          {formatEventDate(s.startTS, { weekday: undefined })}
                        </time>
                      </Link>
                    </li>
                  ))}
                </ul>
                <Link
                  href={`/events/${event.seriesId}`}
                  className="mt-5 inline-block font-inter text-[16px] text-link hover:text-fg"
                >
                  See all {event.series} events →
                </Link>
              </section>
            )}
          </article>

          {/* Details rail */}
          <aside className="lg:sticky lg:top-[100px] lg:self-start">
            <div className="rounded-card border border-line bg-panel p-7">
              <Eyebrow>DETAILS</Eyebrow>

              <dl className="space-y-5">
                <div>
                  <dt className="font-inter text-[16px] font-semibold tracking-[0.08em] text-soft">
                    Date
                  </dt>
                  <dd className="mt-1 font-inter text-[16px] text-body">
                    <time dateTime={event.startTS}>{formatEventDate(event.startTS)}</time>
                  </dd>
                </div>

                {event.timeLabel && (
                  <div>
                    <dt className="font-inter text-[16px] font-semibold tracking-[0.08em] text-soft">
                      Time
                    </dt>
                    <dd className="mt-1 font-inter text-[16px] text-body">{event.timeLabel}</dd>
                  </div>
                )}

                <div>
                  <dt className="font-inter text-[16px] font-semibold tracking-[0.08em] text-soft">
                    Location
                  </dt>
                  <dd className="mt-1 font-inter text-[16px] leading-relaxed text-body">
                    {locationLine}
                  </dd>
                  {event.locationType !== 'online' && (
                    <a
                      href={site.directionsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-2 inline-block font-inter text-[16px] text-link hover:text-fg"
                    >
                      Get directions →
                    </a>
                  )}
                </div>

                <div>
                  <dt className="font-inter text-[16px] font-semibold tracking-[0.08em] text-soft">
                    Admission
                  </dt>
                  <dd className="mt-1 font-inter text-[16px] text-body">{event.priceLabel}</dd>
                </div>

                {hosts.length > 0 && (
                  <div>
                    <dt className="font-inter text-[16px] font-semibold tracking-[0.08em] text-soft">
                      Led by
                    </dt>
                    {hosts.map((m) => (
                      <dd key={m.slug} className="mt-3">
                        <Link href={`/members/${m.slug}`} className="group flex items-center gap-3">
                          <MemberFace
                            src={m.photo}
                            logo={m.logo}
                            business={m.business}
                            person={m.contactName}
                            sizes="56px"
                            className="h-12 w-12 shrink-0"
                          />
                          <span className="min-w-0">
                            <span className="block font-inter text-[16px] font-semibold text-body transition-colors group-hover:text-link">
                              {m.contactName || m.business}
                            </span>
                            {m.contactName && (
                              <span className="block font-inter text-[16px] text-soft">
                                {m.title ? `${m.title}, ${m.business}` : m.business}
                              </span>
                            )}
                          </span>
                        </Link>
                      </dd>
                    ))}
                  </div>
                )}
              </dl>

              {/* Outbound ticket links only - no iframe embeds. */}
              {!event.isPast && event.register && (
                <ButtonLink href="#register" variant="red" className="mt-7 w-full">
                  Register
                </ButtonLink>
              )}
              {!event.isPast && (event.link || event.link2) && (
                <div className={event.register ? 'mt-3 space-y-3' : 'mt-7 space-y-3'}>
                  {event.link && (
                    <ButtonLink href={event.link} external variant={event.register ? 'ghost' : 'primary'} className="w-full">
                      {event.linkLabel}
                    </ButtonLink>
                  )}
                  {event.link2 && (
                    <ButtonLink href={event.link2} external variant="ghost" className="w-full">
                      {event.link2Label ?? 'More tickets'}
                    </ButtonLink>
                  )}
                  {!event.register && (
                    <p className="font-inter text-[16px] leading-relaxed text-soft">
                      Registration opens in a new tab.
                    </p>
                  )}
                </div>
              )}

              {event.isPast && (
                <ButtonLink href="/events" variant="ghost" className="mt-7 w-full">
                  See upcoming events
                </ButtonLink>
              )}
            </div>
          </aside>
        </div>
      </Section>
    </>
  );
}
