import Image from 'next/image';
import { buildMetadata } from '@/lib/seo';
import { Section } from '@/components/Section';
import { PhotoHero } from '@/components/PhotoHero';
import { ButtonLink } from '@/components/Button';
import { press, type PressItem } from '@/data/impact';
import { dim } from '@/lib/img';

export const metadata = buildMetadata({
  title: 'In The News — The Coverage',
  description:
    'NexCore in the press — St. Louis Business Journal, STLtoday, St. Louis Magazine, KSDK, PRLog and more, from Fox Park in 2017 to South County in 2026.',
  path: '/impact/in-the-news',
});

const chapters: { title: string; tone: 'ink' | 'lift' | 'navy'; match: (p: PressItem) => boolean }[] = [
  { title: 'The return, 2026', tone: 'ink', match: (p) => p.year === '2026' },
  { title: 'The year everything stopped, 2020', tone: 'navy', match: (p) => p.year === '2020' && !!p.img },
  { title: 'The beginning, 2017', tone: 'ink', match: (p) => p.year === '2017' },
  { title: 'More coverage', tone: 'lift', match: (p) => !p.img },
];

export default function InTheNewsPage() {
  return (
    <>
      <PhotoHero
        title="NexCore in the news"
        lead="From a neglected block in Fox Park to a new chapter in South County. Here’s how the story was told."
        img="/img/20260723-192038-lg.jpg"
        alt="Jim Shelvy being interviewed on camera at NexCore"
        focus="object-[45%_50%]"
      />
      {chapters.map((c) => (
        <Section key={c.title} tone={c.tone}>
          <h2 className="text-h2xs text-fg">{c.title}</h2>
          <ul className="mt-7 grid gap-7 md:grid-cols-2 lg:grid-cols-3">
            {press.filter(c.match).map((p) => (
              <li key={p.url}>
                <a
                  href={p.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group on-light flex h-full flex-col overflow-hidden rounded-card border border-line bg-page transition-shadow hover:shadow-xl"
                >
                  {p.img && (
                    <Image src={p.img} alt="" {...dim(p.img)} sizes="(max-width: 767px) 100vw, 400px" className="aspect-[16/10] w-full object-cover" />
                  )}
                  <span className="flex flex-1 flex-col p-6">
                    <span className="text-[17px] font-semibold text-red">{p.outlet}</span>
                    <span className="mt-2 flex-1 font-sora text-[21px] font-semibold leading-snug text-fg">{p.title}</span>
                    <span className="mt-4 inline-flex min-h-[44px] items-center text-[17px] font-semibold text-link group-hover:underline">
                      Read it →
                    </span>
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </Section>
      ))}
      <Section className="text-center">
        <h2 className="text-h2sm text-fg">The story is still being written.</h2>
        <ButtonLink href="/visit" variant="red" size="lg" className="mt-8 w-full sm:w-auto">Come be part of it</ButtonLink>
      </Section>
    </>
  );
}
