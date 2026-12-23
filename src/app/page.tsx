import Image from 'next/image';
import Link from 'next/link';
import { buildMetadata } from '@/lib/seo';
import { Section, Eyebrow } from '@/components/Section';
import { Container } from '@/components/Container';
import { ButtonLink } from '@/components/Button';
import { CountUp } from '@/components/CountUp';
import { NameMarquee } from '@/components/NameMarquee';
import { EnergyCore } from '@/components/EnergyCore';
import { GrowthBand } from '@/components/GrowthBand';
import { PathCard } from '@/components/PathCard';
import { Benefits } from '@/components/Benefits';
import { OfficeCard } from '@/components/OfficeCard';
import { dim } from '@/lib/img';
import { getOffices } from '@/lib/offices';
import { getTicker } from '@/lib/ticker';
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
  const ticker = await getTicker();
  const offices = await getOffices();
  const open = offices.filter((o) => o.available);

  return (
    <>
      {/* White behind the Core so its own navy shows; navy behind the words. */}
      <section className="relative overflow-hidden bg-white">
        <div
          aria-hidden="true"
          className="on-navy vivid absolute inset-y-0 left-0 hidden w-[51%] [clip-path:polygon(0_0,100%_0,87%_100%,0_100%)] lg:block"
        />
        <EnergyCore className="hidden lg:!absolute lg:left-[73.8%] lg:top-[calc(50%-3px)] lg:z-10 lg:block lg:w-[min(49.4vw,729px)] lg:-translate-x-1/2 lg:-translate-y-1/2" />
        <div className="relative mx-auto grid w-full max-w-wide items-center lg:min-h-[max(min(calc(100svh-122px),780px),calc(min(49.4vw,729px)*0.954+28px))] lg:grid-cols-2 lg:px-8">
          {/* Centered in the white half of the screen, not in the text grid, so it can be this large. */}
          <div className="px-3 pb-12 pt-7 lg:order-2 lg:p-0">
            <EnergyCore className="w-[min(86.5vw,370px)] lg:hidden" />
          </div>
          {/* On a computer the words sit in the middle of the navy, not on the page grid. */}
          <div className="on-navy bg-[#012269] px-5 pb-12 pt-11 text-center [clip-path:polygon(0_26px,100%_0,100%_100%,0_100%)] lg:relative lg:left-[calc(max(32px,(47.5vw-520px)/2)-(100vw-min(100vw,1240px))/2-32px)] lg:bg-transparent lg:p-0 lg:text-left lg:[clip-path:none]">
            <p className="mb-3 text-[18px] font-semibold text-fg lg:mb-5 lg:text-[21px]">Anchored in South County</p>
            <h1 className="text-balance font-sora text-hero font-semibold text-fg">The Starting Point For It All</h1>
            <p className="mx-auto mt-5 max-w-[26em] text-[19px] leading-relaxed text-fg lg:mx-0 lg:mt-7 lg:max-w-[23em] lg:text-[22px]">
              Every business deserves the opportunity to thrive. That&rsquo;s why we built NexCore.
            </p>
            <p className="mt-2 text-[19px] font-semibold text-fg lg:mt-3 lg:text-[22px]">
              It&rsquo;s{' '}
              <Link
                href="/about/why-it-exists"
                className="inline-flex min-h-[44px] items-center underline decoration-red decoration-[3px] underline-offset-[7px] transition-colors hover:decoration-white"
              >
                why we exist
              </Link>
              .
            </p>
            <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:justify-center lg:mt-9 lg:flex-col lg:items-start xl:flex-row xl:justify-start">
              <ButtonLink href="/visit" variant="red" size="lg">
                Come Visit NexCore
              </ButtonLink>
              <ButtonLink href="#looking-for" variant="ghost" size="lg">
                What are you looking for?
              </ButtonLink>
            </div>
          </div>
        </div>
      </section>

      <Section className="!py-12 md:!py-16">
        <h2 className="max-w-3xl text-balance text-h2xs text-fg">
          No matter where you are, we&rsquo;re there every step of the way.
        </h2>
        <div id="why" className="on-navy vivid mt-8 overflow-hidden rounded-[24px] p-7 sm:p-10 lg:p-12">
          <h3 className="text-balance text-h2sm text-fg">Every great idea begins with possibility.</h3>
          <p className="mt-4 font-sora text-[22px] font-medium leading-snug text-fg">But possibility doesn&rsquo;t become reality on its own.</p>
          <p className="mt-4 max-w-4xl text-[19px] leading-relaxed">
            It needs people. It needs collaboration. It needs encouragement. It needs an environment where ideas are
            challenged, refined, and transformed into something greater than any one person could create alone.
          </p>
          <p className="mt-6 font-sora text-[26px] font-semibold leading-tight text-fg md:text-[32px]">That&rsquo;s why we built NexCore.</p>
        </div>
        <GrowthBand className="mt-9" />
      </Section>

      <Section id="looking-for" tone="lift">
        <h2 className="text-h2sm text-fg">What are you looking for?</h2>
        <div className="hues mt-8 grid gap-7 md:grid-cols-3">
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

      <section className="bg-wash text-body">
        <Container className="grid items-center gap-8 py-14 md:py-section lg:grid-cols-[auto_1fr] lg:gap-16">
          <p className="font-sora text-[clamp(104px,30vw,230px)] font-semibold leading-[0.86] tracking-[-0.05em] text-fg">
            <CountUp value={ticker.total} />
          </p>
          <div>
            <h2 className="inline-block border-b-[6px] border-red pb-2 text-h2sm text-fg">and counting.</h2>
            <p className="mt-4 max-w-xl text-[20px] leading-relaxed">
              That&rsquo;s how many new businesses, partnerships, collaborations, projects and community
              initiatives have started here.
            </p>
            <p className="mt-3 text-[16px] text-soft">As of {ticker.asOf}</p>
            <ButtonLink href="/impact" size="lg" className="mt-7 w-full sm:w-auto">
              See the impact
            </ButtonLink>
          </div>
        </Container>
      </section>


      <Section tone="navy">
        <h2 className="text-h2sm text-fg">What every NexCore Member gets</h2>
        <p className="mt-4 max-w-3xl font-sora text-[22px] font-medium leading-snug text-fg md:text-[26px]">
          The building isn&rsquo;t the product. The ecosystem is. The building simply gives it a place to grow.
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
                  <span className="shrink-0 text-right text-[18px] font-semibold">${o.price.toLocaleString('en-US')} a month<span className="block text-[15px] font-normal text-soft">with autopay</span></span>
                </Link>
              </li>
            ))}
        </ul>
      </Section>

      <Section tone="navy">
        <h2 className="text-h2sm text-fg">What’s happening at NexCore</h2>
        <ul className="mt-7 on-light divide-y divide-line overflow-hidden rounded-card bg-page">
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

      <Section className="!pb-6">
        <h2 className="text-h2sm text-fg">The NexCore Family</h2>
        <p className="mt-4 max-w-2xl text-[19px] leading-relaxed">
          First and foremost, it&rsquo;s our members. Then the partner companies building right alongside
          them.
        </p>
      </Section>
      <NameMarquee names={[...new Set([...members.map((m) => m.business), ...moreMembers, ...partners.map((p) => p.name)])]} />
      <Section className="!pt-7">
        <ButtonLink href="/family" variant="ghost" size="lg" className="mt-8 w-full sm:w-auto">
          Meet the family
        </ButtonLink>
      </Section>

      <Section tone="navy">
        <div className="grid items-center gap-10 lg:grid-cols-[1.15fr_1fr] lg:gap-16">
          <div>
            <Eyebrow>Why NexCore exists</Eyebrow>
            <h2 className="text-balance text-h2sm text-fg">We&rsquo;ve seen what happens when the right people come together.</h2>
            <ul className="mt-6 space-y-2 border-l-[5px] border-red pl-5 font-sora text-[19px] font-medium leading-relaxed text-fg">
              <li>We&rsquo;ve watched ideas become businesses.</li>
              <li>We&rsquo;ve watched strangers become partners.</li>
              <li>We&rsquo;ve watched encouragement become confidence.</li>
              <li>We&rsquo;ve watched confidence become momentum.</li>
              <li>We&rsquo;ve watched momentum become impact.</li>
            </ul>
            <p className="mt-8 font-sora text-[28px] font-semibold leading-tight text-fg md:text-[36px]">
              NexCore exists to power what&rsquo;s next.
            </p>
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
