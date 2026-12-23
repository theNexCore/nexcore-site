import { buildMetadata } from '@/lib/seo';
import { Section } from '@/components/Section';
import { Container } from '@/components/Container';
import { ButtonLink } from '@/components/Button';
import { PathCard } from '@/components/PathCard';
import { getOffices } from '@/lib/offices';

export const metadata = buildMetadata({
  title: 'Coworking & Spaces in South County',
  description:
    'What are you looking for? Memberships from $99 a month, $25 day passes, 18 private offices, meeting rooms, a studio and an Event Center in South St. Louis County.',
  path: '/coworking',
});

/** A short hub: one question, one card per path, each to its own page. The ids
    keep old links such as /coworking#offices landing on the right card. */
export default async function CoworkingPage() {
  const offices = await getOffices();
  const open = offices.filter((o) => o.available).length;
  return (
    <>
      <section className="on-navy vivid">
        <Container className="py-10 md:py-16">
          <h1 className="text-balance text-h2 text-fg">What are you looking for?</h1>
          <p className="mt-4 max-w-2xl text-[19px] leading-relaxed">Everything you need. Nothing you don&rsquo;t.</p>
        </Container>
      </section>

      <Section className="!pt-10">
        <div className="hues grid gap-7 sm:grid-cols-2 lg:grid-cols-3">
          <PathCard id="memberships" href="/coworking/memberships" img="/img/8.png" title="A membership" body="Start here. Everyone at NexCore has one, even if they have an office. From $99 a month with autopay." cta="See memberships" />
          <PathCard id="offices" href="/coworking/offices" img="/img/20260804-184841.jpg" title="A private office" body={`${open} of ${offices.length} are open right now. See each one, what it costs and who it fits.`} cta="See offices" />
          <PathCard id="day-pass" href="/coworking/memberships#day-pass" img="/img/nexcore-membership.png" title="A desk for the day" body="One full day inside NexCore for $25. Open seating, high-speed internet and coffee." cta="Get a day pass" />
          <PathCard id="spaces" href="/coworking/rooms" img="/img/20260804-185742.jpg" title="A room to meet" body="The War Room and two conference rooms, by the hour." cta="See meeting rooms" />
          <PathCard id="studio" href="/coworking/spaces/studio" img="/img/nexcore-opportunity-lg.jpg" title="Somewhere to record" body="The Studio, for podcasts, video, photos and livestreams." cta="See the studio" />
          <PathCard id="event-space" href="/coworking/spaces/event-center" img="/img/20260804-221719.jpg" title="Space for an event" body="The Event Center holds up to 80 people, theater style." cta="See the Event Center" />
          <PathCard id="virtual" href="/coworking/memberships" img="/img/20260804-154653.jpg" title="A business address" body="A real address, your own suite number and your mail handled, without an office." cta="See virtual membership" />
        </div>
        <div id="tour" className="mt-12 flex flex-col gap-5 on-navy vivid rounded-card p-7 md:flex-row md:items-center md:justify-between md:p-10">
          <p className="font-sora text-[24px] font-semibold leading-snug text-fg">Not sure? Come see it and we&rsquo;ll figure it out together.</p>
          <ButtonLink href="/visit" variant="red" size="lg" className="shrink-0">Come Visit NexCore</ButtonLink>
        </div>
      </Section>
    </>
  );
}
