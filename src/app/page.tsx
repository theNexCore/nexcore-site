import Image from 'next/image';
import Link from 'next/link';
import { buildMetadata } from '@/lib/seo';
import { Section, Eyebrow } from '@/components/Section';
import { Container } from '@/components/Container';
import { ButtonLink } from '@/components/Button';
import { EnergyCore } from '@/components/EnergyCore';
import { GrowthBand } from '@/components/GrowthBand';
import { PathCard } from '@/components/PathCard';
import { Benefits } from '@/components/Benefits';
import { OfficeCard } from '@/components/OfficeCard';
import { dim } from '@/lib/img';
import { site } from '@/data/site';
import { offices } from '@/data/coworking';
import { headlineStat } from '@/data/impact';
import { moreMembers, partners } from '@/data/partners';
import { getMembers } from '@/lib/members-server';
import { getEvents } from '@/lib/events-server';
import { eventDateParts, type NexEvent } from '@/lib/events';

export const revalidate = 300;

export const metadata = buildMetadata({
  title: 'NexCore — The Starting Point For It All',
  description:
    'A South County ecosystem of space, people and services, powering what’s next. Memberships, private offices, meeting rooms, events and full business support in St. Louis.',
  path: '/',
});

/** Shown with photos; every other open office is listed under them. */
const FEATURED = ['corner-office', 'right-column-office', 'pool-office'];

/** Next few events, counting a weekly series once. */
function nextEvents(all: NexEvent[], n: number) {
  const seen = new Set<string>();
  return all
    .filter((e) => {
      const k = e.seriesId ?? e.slug;
      return seen.has(k) ? false : seen.add(k);
    })
    .slice(0, n);
}

export default async function HomePage() {
  const { upcoming } = await getEvents();
  const { members } = await getMembers();
  const open = offices.filter((o) => o.available);

  return (
    <>
      <section className="overflow-hidden bg-gradient-to-b from-wash via-page to-page">
        <Container className="grid items-center gap-x-10 gap-y-5 pb-10 pt-5 lg:min-h-[calc(100svh-76px)] lg:max-h-[860px] lg:grid-cols-[1.08fr_1fr] lg:py-10">
          <EnergyCore className="w-[min(58vw,250px)] lg:order-2 lg:w-[min(100%,520px)]" />
          <div className="text-center lg:text-left">
            <h1 className="text-balance font-sora text-hero font-semibold text-fg">
              The <span className="text-red">Starting Point</span> For It All
            </h1>
            <p className="mx-auto mt-4 max-w-[31em] text-[18px] leading-relaxed lg:mx-0 lg:mt-6 lg:text-[21px]">
              A South County ecosystem of space, people and services, powering what&rsquo;s next.
            </p>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center lg:mt-9 lg:justify-start">
              <ButtonLink href="/visit" variant="red" size="lg">
                Come Visit NexCore
              </ButtonLink>
              <ButtonLink href="#looking-for" variant="ghost" size="lg">
                What are you looking for?
              </ButtonLink>
            </div>
          </div>
        </Container>
      </section>

      <Section tone="navy" className="!py-12 md:!py-16">
        <h2 className="max-w-3xl text-balance text-h2xs text-fg">
          No matter where you are, we&rsquo;re there every step of the way.
        </h2>
        <GrowthBand className="mt-9" />
      </Section>

      <Section id="looking-for">
        <h2 className="text-h2sm text-fg">What are you looking for?</h2>
        <div className="mt-8 grid gap-7 md:grid-cols-3">
          <PathCard
            href="/coworking"
            img="/img/8.png"
            title="A place to work"
            body="Memberships, private offices, meeting rooms, a studio and an Event Center."
            cta="See the space"
          />
          <PathCard
            href="/services"
            img="/img/nexcore-membership.png"
            title="Help with my business"
            body="Websites, AI and automation, phones, paperwork and the support to launch or grow."
            cta="See what we do"
          />
          <PathCard
            href="/family"
            img="/img/zen-lobby-nexcore2.png"
            title="People to build with"
            body="Our members, our partner companies and the events that bring them together."
            cta="Meet the family"
          />
        </div>
      </Section>

      <section className="bg-panel">
        <Container className="grid items-center gap-8 py-14 md:py-section lg:grid-cols-[auto_1fr] lg:gap-16">
          <p className="font-sora text-[clamp(104px,30vw,230px)] font-semibold leading-[0.86] tracking-[-0.05em] text-red">
            {headlineStat.value}
          </p>
          <div>
            <h2 className="text-h2sm text-fg">and counting.</h2>
            <p className="mt-4 max-w-xl text-[20px] leading-relaxed">
              That&rsquo;s how many new businesses, partnerships, collaborations, projects and community
              initiatives have started here.
            </p>
            <p className="mt-3 text-[16px] text-soft">As of {headlineStat.asOf}</p>
            <ButtonLink href="/impact" size="lg" className="mt-7 w-full sm:w-auto">
              See the impact
            </ButtonLink>
          </div>
        </Container>
      </section>

      <Section>
        <div className="grid items-center gap-9 lg:grid-cols-2 lg:gap-16">
          <Image
            src="/img/img-5365-jpg.jpg"
            alt="The front of the NexCore building in Plaza 21"
            {...dim('/img/img-5365-jpg.jpg')}
            sizes="(max-width: 1024px) 100vw, 580px"
            className="aspect-[4/5] max-h-[560px] w-full rounded-card object-cover object-[50%_20%]"
          />
          <div>
            <h2 className="text-balance text-h2sm text-fg">It begins the moment you walk in.</h2>
            <p className="mt-5 text-[19px] leading-relaxed">
              You don&rsquo;t just enter a building. You step into an ecosystem built to help you build
              what&rsquo;s next.
            </p>
            <address className="mt-6 text-[18px] not-italic leading-relaxed">
              {site.address.street}, {site.address.city}, {site.address.region} {site.address.postalCode}
              {site.hours.map((h) => (
                <span key={h.days} className="block text-soft">
                  {h.days}, {h.time}
                </span>
              ))}
            </address>
            <div className="mt-7 flex flex-col gap-3 sm:flex-row">
              <ButtonLink href="/visit" variant="red" size="lg">
                Request a tour
              </ButtonLink>
              <ButtonLink href={site.directionsUrl} external variant="ghost" size="lg">
                Get directions
              </ButtonLink>
            </div>
          </div>
        </div>
      </Section>

      <Section tone="lift">
        <h2 className="text-h2sm text-fg">What every member gets</h2>
        <p className="mt-4 max-w-2xl text-[19px] leading-relaxed">
          Membership is the baseline. Everyone here has one, whether they come in once a month or rent an
          office.
        </p>
        <div className="mt-10">
          <Benefits />
        </div>
        <ButtonLink href="/coworking/memberships" size="lg" className="mt-8 w-full sm:w-auto">
          See memberships and passes
        </ButtonLink>
      </Section>

      <Section>
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <h2 className="text-h2sm text-fg">{open.length} offices open right now</h2>
            <p className="mt-3 text-[19px]">
              From ${Math.min(...open.map((o) => o.price))} to ${Math.max(...open.map((o) => o.price))} a
              month.
            </p>
          </div>
          <ButtonLink href="/coworking/offices" variant="ghost" size="lg">
            See every office
          </ButtonLink>
        </div>
        <div className="mt-8 grid gap-7 md:grid-cols-2 nav:grid-cols-3">
          {FEATURED.map((id) => {
            const o = open.find((x) => x.id === id);
            return o ? <OfficeCard key={o.id} office={o} /> : null;
          })}
        </div>
        <h3 className="mt-10 text-[23px] text-fg">Also open</h3>
        <ul className="mt-3 grid border-t border-line md:grid-cols-2 md:gap-x-12">
          {open
            .filter((o) => !FEATURED.includes(o.id))
            .map((o) => (
              <li key={o.id} className="border-b border-line">
                <Link
                  href={`/coworking/offices/${o.id}`}
                  className="flex min-h-[64px] items-center justify-between gap-4 py-3 text-fg hover:text-link"
                >
                  <span>
                    <span className="block font-sora text-[19px] font-semibold">{o.name}</span>
                    <span className="block text-[16px] text-soft">{o.capacity}</span>
                  </span>
                  <span className="shrink-0 text-[18px] font-semibold">${o.price.toLocaleString('en-US')} a month</span>
                </Link>
              </li>
            ))}
        </ul>
      </Section>

      <Section tone="lift">
        <h2 className="text-h2sm text-fg">Coming up</h2>
        <ul className="mt-7 divide-y divide-line overflow-hidden rounded-card border border-line bg-page">
          {nextEvents(upcoming, 3).map((e) => {
            const d = eventDateParts(e.startTS);
            return (
              <li key={e.slug}>
                <Link href={`/events/${e.slug}`} className="flex items-center gap-5 p-5 hover:bg-wash sm:p-6">
                  <span className="w-[64px] shrink-0 text-center">
                    <span className="block text-[16px] font-semibold text-red">{d.month}</span>
                    <span className="block font-sora text-[34px] font-semibold leading-none text-fg">{d.day}</span>
                  </span>
                  <span>
                    <span className="block font-sora text-[20px] font-semibold leading-snug text-fg">
                      {e.series ?? e.title}
                    </span>
                    <span className="mt-1 block text-[16px] text-soft">
                      {d.weekday}, {e.timeRange} Central
                      {e.locationType === 'online' ? ' · Online' : ''}
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
        <ButtonLink href="/events" size="lg" className="mt-7 w-full sm:w-auto">
          See all events
        </ButtonLink>
      </Section>

      <Section>
        <h2 className="text-h2sm text-fg">The NexCore Family</h2>
        <p className="mt-4 max-w-2xl text-[19px] leading-relaxed">
          First and foremost, it&rsquo;s our members. Then the partner companies building right alongside
          them.
        </p>
        <ul className="mt-8 flex flex-wrap gap-3">
          {[...new Set([...members.map((m) => m.business), ...moreMembers, ...partners.map((p) => p.name)])].map((n) => (
            <li key={n} className="rounded-pill border border-line bg-panel px-5 py-3 text-[17px] font-semibold text-fg">
              {n}
            </li>
          ))}
        </ul>
        <ButtonLink href="/family" variant="ghost" size="lg" className="mt-8 w-full sm:w-auto">
          Meet the family
        </ButtonLink>
      </Section>

      <Section tone="navy">
        <div className="grid items-center gap-10 lg:grid-cols-[1.15fr_1fr] lg:gap-16">
          <div>
            <Eyebrow>Why NexCore exists</Eyebrow>
            <h2 className="text-balance text-h2sm text-fg">Every great idea begins with possibility.</h2>
            <p className="mt-5 text-[19px] leading-relaxed">
              But possibility doesn&rsquo;t become reality on its own. It needs people. It needs
              collaboration. It needs encouragement.
            </p>
            <ul className="mt-6 space-y-2 text-[19px] leading-relaxed text-fg">
              <li>We&rsquo;ve watched ideas become businesses.</li>
              <li>We&rsquo;ve watched strangers become partners.</li>
              <li>We&rsquo;ve watched encouragement become confidence.</li>
              <li>We&rsquo;ve watched confidence become momentum.</li>
              <li>We&rsquo;ve watched momentum become impact.</li>
            </ul>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <ButtonLink href="/about/why-it-exists" size="lg">
                Read the whole story
              </ButtonLink>
              <ButtonLink href="/about/founder-letter" variant="ghost" size="lg">
                Read Jim&rsquo;s letter
              </ButtonLink>
            </div>
          </div>
          <Image
            src="/img/our-first-ribbon-cutting-ceremony.jpg"
            alt="The ribbon cutting at NexCore in South County, July 23, 2026"
            {...dim('/img/our-first-ribbon-cutting-ceremony.jpg')}
            sizes="(max-width: 1024px) 100vw, 540px"
            className="aspect-[4/3] w-full rounded-card object-cover"
          />
        </div>
      </Section>
    </>
  );
}
