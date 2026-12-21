import Link from 'next/link';
import { buildMetadata } from '@/lib/seo';
import { Section } from '@/components/Section';
import { Container } from '@/components/Container';
import { headlineStat } from '@/data/impact';

export const metadata = buildMetadata({
  title: 'Impact — The work speaks for itself',
  description:
    'Some stories are measured in numbers. Others in people. Explore the numbers behind NexCore, the history, the press coverage, and the Foundation.',
  path: '/impact',
});

const doorways = [
  {
    n: '01',
    kicker: 'Measured Impact',
    title: 'Bragging Rights',
    body: 'The numbers behind the work.',
    tags: [
      'Businesses launched',
      'Phone calls answered',
      'Websites built',
      'Documents managed',
      'Videos produced',
      'Millions of interactions',
    ],
    question: 'How much impact did NexCore actually have?',
    cta: 'Explore the Numbers →',
    href: '/impact/bragging-rights',
  },
  {
    n: '02',
    kicker: 'Our Story',
    title: 'History',
    body: 'Every ecosystem has a beginning.',
    tags: ['Fox Park', 'BusinessGPS', 'Community', 'COVID', 'Streamathon', 'The return'],
    question: 'How did NexCore become what it is today?',
    cta: 'Experience Our Story →',
    href: '/about/history',
  },
  {
    n: '03',
    kicker: 'Through Their Eyes',
    title: 'In The News',
    body: 'Independent media. Television. Recognition.',
    tags: ['Business Journal', 'STLtoday', 'St. Louis Magazine', 'KSDK', 'PRLog', 'BioSTL'],
    question: 'How did others see the work?',
    cta: 'Read the Coverage →',
    href: '/impact/in-the-news',
  },
];

export default function ImpactPage() {
  return (
    <>
      <section className="border-b border-line bg-panel">
        <Container className="grid items-center gap-6 py-10 md:py-16 lg:grid-cols-[auto_1fr] lg:gap-16">
          <p className="font-sora text-[clamp(116px,34vw,260px)] font-semibold leading-[0.86] tracking-[-0.05em] text-red">
            {headlineStat.value}
          </p>
          <div>
            <h1 className="text-balance text-h2 text-fg">and counting.</h1>
            <p className="mt-4 max-w-xl text-[20px] leading-relaxed">
              New businesses, partnerships, collaborations, projects and community initiatives that started
              here. The work speaks for itself.
            </p>
            <p className="mt-3 text-[16px] text-soft">As of {headlineStat.asOf}</p>
          </div>
        </Container>
      </section>

      <Section tone="ink">
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {doorways.map((d) => (
            <Link
              key={d.n}
              href={d.href}
              className="group flex flex-col rounded-card border border-line bg-panel p-8 transition-colors hover:border-sky/50"
            >

              <h2 className="font-sora text-2xl font-semibold text-fg">{d.title}</h2>
              <p className="mt-2 text-[17px]">{d.body}</p>

              <ul className="mt-5 flex flex-wrap gap-2">
                {d.tags.map((t) => (
                  <li
                    key={t}
                    className="rounded-pill border border-line px-3 py-1 font-inter text-[16px] text-soft"
                  >
                    {t}
                  </li>
                ))}
              </ul>

              <span className="mt-auto pt-6 text-[17px] font-medium text-link">{d.cta}</span>
            </Link>
          ))}
        </div>
      </Section>
    </>
  );
}
