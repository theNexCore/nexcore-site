import { buildMetadata } from '@/lib/seo';
import { Section } from '@/components/Section';
import { CountUp } from '@/components/CountUp';
import { PathCard } from '@/components/PathCard';
import { Container } from '@/components/Container';
import { getTicker } from '@/lib/ticker';

export const revalidate = 300;

export const metadata = buildMetadata({
  title: 'Impact — The work speaks for itself',
  description:
    'Some stories are measured in numbers. Others in people. Explore the numbers behind NexCore, the history, the press coverage, and the Foundation.',
  path: '/impact',
});

export default async function ImpactPage() {
  const ticker = await getTicker();
  return (
    <>
      <section className="on-navy vivid">
        <Container className="grid items-center gap-6 py-10 md:py-16 lg:grid-cols-[auto_1fr] lg:gap-16">
          <p className="font-sora text-[clamp(116px,34vw,260px)] font-semibold leading-[0.86] tracking-[-0.05em] text-fg">
            <CountUp value={ticker.total} />
          </p>
          <div>
            <h1 className="text-balance text-h2 text-fg">and counting.</h1>
            <p className="mt-4 max-w-xl text-[20px] leading-relaxed">
              New businesses, partnerships, collaborations, projects and community initiatives that started
              here. The work speaks for itself.
            </p>
            <p className="mt-3 text-[16px] text-soft">As of {ticker.asOf}</p>
          </div>
        </Container>
      </section>

      <Section>
        <div className="hues grid gap-7 md:grid-cols-3">
          <PathCard href="/impact/bragging-rights" img="/img/nexcore-grand-opening-photo-courtesy-of-debbie-langanke-4.jpg" title="Bragging Rights" body="The numbers behind the work: businesses launched, calls answered, websites built." cta="See the numbers" />
          <PathCard href="/about/history" img="/img/august-21-2017-nexcore-opens-lg.jpg" title="History" body="From one city block in Fox Park to South County, and everything in between." cta="See how it happened" />
          <PathCard href="/impact/in-the-news" img="/img/20260723-192535.jpg" title="In the News" body="The Business Journal, STLtoday, St. Louis Magazine, KSDK and more." cta="Read the coverage" />
        </div>
      </Section>
    </>
  );
}
