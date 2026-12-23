import Image from 'next/image';
import Link from 'next/link';
import { buildMetadata } from '@/lib/seo';
import { Section } from '@/components/Section';
import { Container } from '@/components/Container';
import { ButtonLink } from '@/components/Button';
import { CountUp } from '@/components/CountUp';
import { NameMarquee } from '@/components/NameMarquee';
import { EnergyCore } from '@/components/EnergyCore';
import { GrowthBand } from '@/components/GrowthBand';
import { PathCard } from '@/components/PathCard';
import { Benefits } from '@/components/Benefits';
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

/** The open office whose photo we lead with, when it's still open. */
const FIRST = 'corner-office';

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
  const shown = open.find((o) => o.id === FIRST) ?? open[0];

  return (
    <div className="phone-big">
      {/* White behind the Core so its own navy shows; navy behind the words. */}
      <section className="relative overflow-hidden bg-white">
        <div
          aria-hidden="true"
          className="absolute inset-y-0 left-0 hidden w-[43%] bg-navy [clip-path:polygon(0_0,100%_0,91%_100%,0_100%)] lg:block"
        />
        {/* The rings and the banner together sit in the middle of the white, and stay 20px off the right edge. */}
        <EnergyCore badge className="hidden [--core:min(51.3vw,775px)] lg:!absolute lg:left-[min(calc(71%+var(--core)*0.0725),calc(100%-20px-var(--core)*0.506))] lg:top-[calc(50%-7px)] lg:z-10 lg:block lg:w-[var(--core)] lg:-translate-x-1/2 lg:-translate-y-1/2" />
        <div className="relative mx-auto grid w-full max-w-wide items-center lg:min-h-[max(min(calc(100svh-122px),780px),calc(min(51.3vw,775px)*1.03+16px))] lg:grid-cols-2 lg:px-8">
          {/* Centered in the white half of the screen, not in the text grid, so it can be this large. */}
          <div className="overflow-hidden pb-12 pt-6 md:px-3 lg:order-2 lg:p-0">
            <EnergyCore badge className="phone-core w-[min(84vw,640px)] lg:hidden" />
          </div>
          {/* On a computer the words sit in the middle of the navy, not on the page grid. */}
          <div className="on-navy bg-[#012269] px-5 pb-12 pt-11 text-center [clip-path:polygon(0_26px,100%_0,100%_100%,0_100%)] lg:relative lg:left-[calc(max(32px,(40vw-500px)/2)-(100vw-min(100vw,1240px))/2-32px)] lg:bg-transparent lg:p-0 lg:text-left lg:[clip-path:none]">
            <p className="mb-3 text-[18px] font-semibold text-fg lg:mb-5 lg:text-[21px]">Anchored in South County</p>
            <h1 className="text-balance font-sora text-hero font-semibold text-fg lg:text-[min(4.7vw,72px)]">The Starting Point For It All</h1>
            <p className="mx-auto mt-5 max-w-[26em] text-[19px] leading-relaxed text-fg lg:mx-0 lg:mt-7 lg:max-w-[min(23em,35vw)] lg:text-[22px]">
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
            <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:justify-center lg:mt-9 lg:flex-col lg:items-start min-[1440px]:flex-row min-[1440px]:justify-start">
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
          <div className="mt-7 flex flex-col gap-3 sm:flex-row"><ButtonLink href="/about/why-it-exists" size="lg">Read the whole story</ButtonLink><ButtonLink href="/about/founder-letter" variant="ghost" size="lg">Read Jim&rsquo;s letter</ButtonLink></div>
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
        <div className="grid gap-14 lg:grid-cols-2 lg:gap-16">
          <div className="flex flex-col">
            <h2 className="text-h2sm text-fg">What&rsquo;s happening at NexCore</h2>
        <ul className="mt-6 divide-y divide-line border-y border-line">
          {nextEvents(upcoming, 3).map((e) => {
            const d = eventDateParts(e.startTS);
            return (
              <li key={e.slug}>
                <Link href={`/events/${e.slug}`} className="flex items-center gap-5 py-5 hover:bg-wash">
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
            <div className="mt-auto pt-7"><ButtonLink href="/events" size="lg" className="w-full sm:w-auto">See everything</ButtonLink></div>
          </div>
          {shown && (
            <div className="flex flex-col">
              <h2 className="text-h2sm text-fg">{open.length} {open.length === 1 ? 'office' : 'offices'} open right now</h2>
              <Image src={shown.photos[0]!} alt={shown.name} {...dim(shown.photos[0]!)} sizes="(max-width: 1024px) 100vw, 570px" className="mt-6 aspect-[16/9] w-full rounded-card object-cover" />
              <p className="mt-5 text-[19px]">From ${Math.min(...open.map((o) => o.price)).toLocaleString('en-US')} a month with autopay.</p>
              <div className="mt-auto pt-7"><ButtonLink href="/coworking/offices" size="lg" className="w-full sm:w-auto">See every office</ButtonLink></div>
            </div>
          )}
        </div>
      </Section>

      <Section className="!pb-6 !pt-0">
        <h2 className="text-h2sm text-fg">The NexCore Family</h2>
        <p className="mt-4 max-w-2xl text-[19px] leading-relaxed">
          First and foremost, it&rsquo;s our members. Then the partner companies building right alongside
          them.
        </p>
      </Section>
      <NameMarquee names={[...new Set([...members.map((m) => m.business), ...moreMembers, ...partners.map((p) => p.name)])]} />
      <Section className="!pt-7">
        <ButtonLink href="/family" size="lg" className="w-full sm:w-auto">
          Meet the family
        </ButtonLink>
      </Section>

    </div>
  );
}
