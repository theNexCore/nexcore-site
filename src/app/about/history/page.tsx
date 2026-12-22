import Image from 'next/image';
import { buildMetadata } from '@/lib/seo';
import { Section } from '@/components/Section';
import { PhotoHero } from '@/components/PhotoHero';
import { ButtonLink } from '@/components/Button';
import { milestones, type Milestone } from '@/data/history';
import { dim } from '@/lib/img';
import { cn } from '@/lib/cn';

export const metadata = buildMetadata({
  title: 'History — How One Place Changed So Many',
  description:
    'From a neglected city block in Fox Park in 2017 to South County in 2026 — the milestones behind NexCore, BusinessGPS, ReVitalize St. Louis, and the South County Chamber.',
  path: '/about/history',
});

/** Three chapters, split by milestone number. */
const eras = [
  { title: 'Fox Park', years: '2017 to 2020', tone: 'ink', from: 1, to: 9 },
  { title: 'Finding our way back', years: '2021 to 2024', tone: 'navy', from: 10, to: 13 },
  { title: 'South County', years: '2026', tone: 'ink', from: 14, to: 99 },
] as const;

function Moment({ m, flip }: { m: Milestone; flip: boolean }) {
  return (
    <li className={cn('grid items-center gap-6 lg:gap-14', m.img && 'lg:grid-cols-2')}>
      {m.img && (
        <Image
          src={m.img}
          alt=""
          {...dim(m.img)}
          sizes="(max-width: 1023px) 100vw, 580px"
          className={cn('aspect-[4/3] w-full rounded-card object-cover', flip && 'lg:order-2')}
        />
      )}
      <div className={cn(!m.img && 'rounded-card border border-line bg-panel p-7 md:p-10')}>
        <time className="text-[17px] font-semibold text-link">{m.date}</time>
        <h3 className="mt-1 text-balance text-h3 text-fg">{m.title}</h3>
        <p className="mt-3 font-sora text-[20px] font-medium leading-snug text-fg">{m.lead}</p>
        <p className="mt-3 max-w-2xl text-[18px] leading-relaxed">{m.body}</p>
        {m.stat && <p className="mt-5 font-sora text-[26px] font-semibold leading-snug text-red">{m.stat}</p>}
        {m.followUp && (
          <div className="mt-5 border-l-[5px] border-fg pl-5">
            <p className="text-[18px] font-semibold text-fg">{m.followUp.title}</p>
            <p className="mt-1 text-[17px] leading-relaxed">{m.followUp.body}</p>
            {m.followUp.cta && m.followUp.href && (
              <a
                href={m.followUp.href}
                {...(m.followUp.href.startsWith('http') ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                className="inline-flex min-h-[44px] items-center text-[17px] font-semibold text-link hover:underline"
              >
                {m.followUp.cta}
              </a>
            )}
          </div>
        )}
      </div>
    </li>
  );
}

export default function HistoryPage() {
  return (
    <>
      <PhotoHero
        title="How one place changed so many"
        lead="We took one neglected city block in Fox Park and made it a place that existed for one reason: to help people build what came next."
        img="/img/august-21-2017-nexcore-opens-lg.jpg"
        alt="The NexCore sign going up on the original Fox Park building in 2017"
      />
      {eras.map((e) => (
        <Section key={e.title} tone={e.tone}>
          <div className="flex flex-wrap items-baseline gap-x-5 gap-y-1">
            <h2 className="text-h2sm text-fg">{e.title}</h2>
            <p className="font-sora text-[22px] font-medium text-link">{e.years}</p>
          </div>
          <ol className="mt-9 space-y-14 lg:space-y-20">
            {milestones
              .filter((m) => Number(m.n) >= e.from && Number(m.n) <= e.to)
              // The opener is already the photo at the top of the page.
              .map((m, i) => (
                <Moment key={m.n} m={m.n === '01' ? { ...m, img: undefined } : m} flip={i % 2 === 1} />
              ))}
          </ol>
        </Section>
      ))}
      <Section className="text-center">
        <h2 className="text-h2sm text-fg">We didn&rsquo;t build offices. We built opportunity.</h2>
        <ButtonLink href="/visit" variant="red" size="lg" className="mt-8 w-full sm:w-auto">Come see what&rsquo;s next</ButtonLink>
      </Section>
    </>
  );
}
