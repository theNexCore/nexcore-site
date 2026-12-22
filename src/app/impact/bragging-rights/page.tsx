import Image from 'next/image';
import { buildMetadata } from '@/lib/seo';
import { Section } from '@/components/Section';
import { PhotoHero } from '@/components/PhotoHero';
import { CountUp } from '@/components/CountUp';
import { ButtonLink } from '@/components/Button';
import { launchedStat, statGroups } from '@/data/impact';
import { getTicker } from '@/lib/ticker';
import { dim } from '@/lib/img';
import { cn } from '@/lib/cn';

export const revalidate = 300;

export const metadata = buildMetadata({
  title: 'Bragging Rights — The Numbers Behind The Work',
  description:
    'New businesses, partnerships, projects and community initiatives, and counting. 1,000+ housed, nearly 600 websites built, 67,000+ calls answered a year.',
  path: '/impact/bragging-rights',
});

/** One look per group in statGroups, in order. */
const looks = [
  { tone: 'ink', img: '/img/2.png', alt: 'Members gathered in the NexCore lobby', num: 'text-red' },
  { tone: 'navy', img: '/img/20260723-192535.jpg', alt: 'Filming an interview at NexCore', num: 'text-white' },
  { tone: 'red', img: '/img/6th-ward-santa.png', alt: 'The 6th Ward Santa handing out gifts in Fox Park', num: 'text-white' },
] as const;

export default async function BraggingRightsPage() {
  const ticker = await getTicker();
  return (
    <>
      <PhotoHero
        title={
          <>
            <span className="block text-[clamp(104px,27vw,190px)] leading-[0.86] tracking-[-0.05em] text-fg">
              <CountUp value={ticker.total} />
            </span>
            <span className="mt-3 block">and counting.</span>
          </>
        }
        lead="New businesses, partnerships, collaborations, projects and community initiatives. We’ve earned the right to brag a little."
        img="/img/nexcore-grand-opening-photo-courtesy-of-debbie-langanke-4.jpg"
        alt="A group of friends of NexCore celebrating at the grand opening"
      >
        <p className="mt-4 text-[16px] text-soft">As of {ticker.asOf}</p>
      </PhotoHero>

      {statGroups.map((group, i) => {
        const look = looks[i % looks.length]!;
        const [top, ...rest] = group.stats;
        return (
          <Section key={group.title} tone={look.tone === 'navy' ? 'navy' : 'ink'} className={look.tone === 'red' ? 'hue hue-red' : undefined}>
            <div className="grid items-center gap-9 lg:grid-cols-2 lg:gap-16">
              <Image
                src={look.img}
                alt={look.alt}
                {...dim(look.img)}
                sizes="(max-width: 1024px) 100vw, 580px"
                className={cn('aspect-[4/3] w-full rounded-card object-cover', i % 2 === 1 && 'lg:order-2')}
              />
              <div>
                <h2 className="text-h2xs text-fg">{group.title}</h2>
                <p className={cn('mt-4 font-sora text-[clamp(64px,17vw,112px)] font-semibold leading-[0.95] tracking-[-0.04em]', look.num)}>
                  <CountUp value={top === launchedStat ? ticker.launched : top!.value} />
                </p>
                <p className="mt-2 text-[22px] leading-snug text-fg">{top!.label}</p>
              </div>
            </div>
            <dl className="mt-10 grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:mt-14 lg:grid-cols-3">
              {rest.map((s) => (
                <div key={s.label}>
                  <dt className="font-sora text-[40px] font-semibold leading-none text-fg">{s.value}</dt>
                  <dd className="mt-2 text-[18px] leading-relaxed">{s.label}</dd>
                </div>
              ))}
            </dl>
          </Section>
        );
      })}

      <Section className="text-center">
        <h2 className="mx-auto max-w-3xl text-balance text-h2sm text-fg">And every number here is a person we backed.</h2>
        <p className="mx-auto mt-4 max-w-xl text-[19px] leading-relaxed">
          Three years in Fox Park. Six years finding our way back. And now we do it all again.
        </p>
        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <ButtonLink href="/visit" variant="red" size="lg">Come Visit NexCore</ButtonLink>
          <ButtonLink href="/about/history" variant="ghost" size="lg">See the history</ButtonLink>
        </div>
      </Section>
    </>
  );
}
