import Image from 'next/image';
import { buildMetadata } from '@/lib/seo';
import { Container } from '@/components/Container';
import { PhotoHero } from '@/components/PhotoHero';
import { ButtonLink } from '@/components/Button';
import { founderLetter, founderSignoff, type Block } from '@/data/founder-letter';
import { dim } from '@/lib/img';
import { cn } from '@/lib/cn';

export const metadata = buildMetadata({
  title: 'A Letter from the Founder',
  description:
    'Jim Shelvy on why NexCore came back — losing a business, a marriage and a building, and rebuilding a place where people discover what they are capable of.',
  path: '/about/founder-letter',
  type: 'article',
});

type Look = 'white' | 'navy' | 'red' | 'royal';

/**
 * How the letter is staged. Each chapter runs from the block containing `from`
 * to the next chapter, so every word still comes from data/founder-letter.ts.
 */
const chapters: { from: string; look: Look; big?: boolean; img?: string; alt?: string }[] = [
  { from: 'There are moments in life', look: 'white', img: '/img/august-21-2017-nexcore-opens-lg.jpg', alt: 'The first NexCore building in Fox Park as the sign goes up in 2017' },
  { from: 'Then COVID changed everything.', look: 'navy', big: true },
  { from: 'But somewhere in the middle of that darkness', look: 'white', img: '/img/powering-communities-lg.jpg', alt: 'Classes, talks and gatherings at the original NexCore' },
  { from: 'It was about creating a place where people discover', look: 'red', big: true },
  { from: 'As I slowly rebuilt my own life', look: 'white', img: '/img/nexcore-ribbon-cutting.png', alt: 'Cutting the ribbon at the new NexCore in South County' },
  { from: 'Then opening night arrived.', look: 'navy', big: true, img: '/img/nexcore-grand-opening-photo-courtesy-of-debbie-langanke-4.jpg', alt: 'Friends of NexCore together at the grand opening' },
  { from: 'The impact we make is rarely visible', look: 'royal', big: true },
  { from: 'What it doesn’t have enough of', look: 'white', img: '/img/2.png', alt: 'Members gathered in the NexCore lobby' },
  { from: 'Believer in the Power of Human Potential.', look: 'navy', big: true },
  { from: 'My answer has become surprisingly simple.', look: 'red', big: true },
];

const looks: Record<Look, string> = {
  white: 'bg-page text-body',
  navy: 'on-navy vivid text-body',
  red: 'hue hue-red',
  royal: 'hue hue-royal',
};

const textOf = (b: Block) => (b.type === 'beat' ? b.lines.join(' ') : b.text);
const starts = chapters.map((c) => {
  const i = founderLetter.findIndex((b) => textOf(b).startsWith(c.from));
  if (i < 0) throw new Error(`Founder letter: no block starts with "${c.from}"`);
  return i;
});

function Blocks({ blocks, big, onColor }: { blocks: Block[]; big?: boolean; onColor?: boolean }) {
  return (
    <div className={cn('max-w-[40rem] space-y-6 text-[20px] leading-relaxed', big && 'max-w-[46rem] md:text-[22px]')}>
      {blocks.map((b, i) => {
        if (b.type === 'lead')
          return big && i === 0 ? (
            <h2 key={i} className="!mb-10 text-balance font-sora text-[clamp(38px,6.4vw,76px)] font-semibold leading-[1.04] tracking-[-0.03em] text-fg">
              {b.text}
            </h2>
          ) : (
            <p key={i} className="!my-10 text-balance font-sora text-[clamp(27px,3.4vw,40px)] font-semibold leading-[1.18] tracking-[-0.02em] text-fg">
              {b.text}
            </p>
          );
        if (b.type === 'p') return <p key={i}>{b.text}</p>;
        // Three or more short lines land one at a time.
        const list = b.lines.length > 2;
        return (
          <p key={i} className={cn('font-medium text-fg', list && 'border-l-[5px] pl-6', list && (onColor ? 'border-white' : 'border-red'))}>
            {b.lines.map((line, j) => (
              <span key={j} className={cn('block', list && 'py-1.5')}>{line}</span>
            ))}
          </p>
        );
      })}
    </div>
  );
}

export default function FounderLetterPage() {
  return (
    <>
      <PhotoHero
        title="A Letter from the Founder"
        lead="Why NexCore came back."
        img="/img/nexcore-opportunity-lg.jpg"
        alt="Jim Shelvy, founder of NexCore, being interviewed at NexCore"
        focus="object-right"
      >
        <p className="mt-6 text-[18px] font-semibold text-fg">Jim Shelvy, Founder</p>
      </PhotoHero>

      <article>
        {chapters.map((c, n) => {
          const blocks = founderLetter.slice(starts[n], starts[n + 1]);
          return (
            <section key={c.from} className={looks[c.look]}>
              <Container className={cn('py-14 md:py-section', c.img && 'grid gap-10 lg:grid-cols-[1.1fr_1fr] lg:gap-16', c.img && (n === 2 || n === 5) && 'lg:grid-cols-[1fr_1.1fr]')}>
                <Blocks blocks={blocks} big={c.big} onColor={c.look === 'red' || c.look === 'royal'} />
                {c.img && (
                  <div className={cn('order-first lg:order-none', (n === 2 || n === 5) && 'lg:order-first')}>
                    <Image
                      src={c.img}
                      alt={c.alt!}
                      {...dim(c.img)}
                      sizes="(max-width: 1023px) 100vw, 1000px"
                      className="aspect-[4/3] w-full rounded-card object-cover lg:sticky lg:top-[120px] lg:aspect-[4/5]"
                    />
                  </div>
                )}
              </Container>
            </section>
          );
        })}

        <footer className="bg-page">
          <Container className="py-14 not-italic md:py-section">
            <p className="text-[20px]">{founderSignoff.closing}</p>
            <p className="mt-3 font-sora text-[clamp(44px,8vw,84px)] font-semibold leading-none tracking-[-0.03em] text-fg">{founderSignoff.name}</p>
            <p className="mt-5 text-[20px]">{founderSignoff.title}</p>
            <p className="mt-1 text-[20px] font-semibold text-fg">{founderSignoff.credo}</p>
            <div className="mt-10 flex flex-col gap-3 sm:flex-row">
              <ButtonLink href="/visit" variant="red" size="lg">Come Visit NexCore</ButtonLink>
              <ButtonLink href="/about/why-it-exists" variant="ghost" size="lg">Why NexCore exists</ButtonLink>
            </div>
          </Container>
        </footer>
      </article>
    </>
  );
}
