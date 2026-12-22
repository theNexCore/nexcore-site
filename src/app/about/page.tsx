import Image from 'next/image';
import Link from 'next/link';
import { buildMetadata } from '@/lib/seo';
import { EnergyCore } from '@/components/EnergyCore';
import { GrowthBand } from '@/components/GrowthBand';
import { PhotoHero } from '@/components/PhotoHero';
import { Section } from '@/components/Section';
import { ButtonLink } from '@/components/Button';
import { dim } from '@/lib/img';

export const metadata = buildMetadata({
  title: 'What is NexCore?',
  description:
    'It’s where the answers begin to appear. What NexCore is, why it exists, how we got here and the person who started it, in South St. Louis County.',
  path: '/about',
});

/** How the ecosystem happened: each piece showed us what was missing next. */
const chain = [
  { was: 'A workspace', now: 'became a community.' },
  { was: 'A community', now: 'created access.' },
  { was: 'Access', now: 'inspired learning.' },
  { was: 'Learning', now: 'demanded systems.' },
  { was: 'Systems', now: 'created opportunities.' },
];

const story = [
  { year: '2017', title: 'The doors open in Fox Park', body: 'A full city block, vacant and neglected, became the starting point for it all.', img: '/img/august-21-2017-nexcore-opens-lg.jpg' },
  { year: '2020', title: 'The world stops', body: 'We livestreamed for 32 hours to keep local businesses alive. That fall, we closed the doors.', img: '/img/streamathon.png' },
  { year: '2023', title: 'The comeback begins', body: 'We signed a lease in South County. The same idea had found a new block.', img: '/img/nexcore-soco-is-imagined.png' },
  { year: '2026', title: 'The doors open again', body: 'July 23. Ribbon cut. Same belief, new block.', img: '/img/nexcore-ribbon-cutting.png' },
];

export default function AboutPage() {
  return (
    <>
      <PhotoHero
        title={<>What is NexCore?</>}
        img="/img/nexcore-people-lg.jpg"
        alt="Four women from the NexCore community in front of the Powering What’s Next wall"
        focus="object-[50%_30%]"
        lead={
          <>
            <span className="block font-sora text-[26px] font-semibold leading-snug text-fg md:text-[32px]">
              It&rsquo;s where the answers begin to appear.
            </span>
            <span className="mt-4 block">
              You don&rsquo;t just enter a building. You step into an ecosystem built to help people move forward.
            </span>
          </>
        }
      />

      <Section>
        <div className="grid gap-10 lg:grid-cols-[1fr_1.05fr] lg:gap-20">
          <div>
            <h2 className="text-balance text-h2sm text-fg">We never set out to build an ecosystem.</h2>
            <div className="mt-5 space-y-4 text-[19px] leading-relaxed">
              <p>
                NexCore opened as a workspace, but a workspace wasn&rsquo;t enough. The people who walked through
                our doors wanted relationships they could trust, knowledge they could use and opportunities they
                couldn&rsquo;t create alone.
              </p>
              <p className="font-semibold text-fg">So every time someone needed something next, we built it.</p>
            </div>
          </div>
          <ol>
            {chain.map((c, i) => (
              <li
                key={c.was}
                className="border-l-[6px] py-3 pl-6 font-sora text-[22px] leading-snug md:text-[27px]"
                style={{ borderColor: i === 4 ? '#E20713' : '#012269' }}
              >
                <span className="font-semibold text-fg">{c.was}</span> <span className="text-body">{c.now}</span>
              </li>
            ))}
          </ol>
        </div>
      </Section>

      <Section id="energy-core">
        <div className="grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
          <EnergyCore className="w-[min(72vw,440px)]" />
          <div>
            <h2 className="text-h2sm text-fg">You&rsquo;re at the center of it.</h2>
            <div className="mt-5 space-y-4 text-[19px] leading-relaxed">
              <p>We call this the Energy Core. The center is the core. That&rsquo;s you, and NexCore.</p>
              <p>
                A nexus is a series of connections, and that&rsquo;s what the rings are. They spin in different
                directions, and each one connects you to the next level.
              </p>
            </div>
          </div>
        </div>
        <GrowthBand className="mt-14" />
      </Section>

      <Section tone="navy">
        <div className="grid items-center gap-10 lg:grid-cols-[1.1fr_1fr] lg:gap-16">
          <div>
            <h2 className="text-balance text-h2sm text-fg">
              The talent was never the problem. The environment was.
            </h2>
            <div className="mt-6 space-y-4 text-[19px] leading-relaxed">
              <p>
                People rarely fail from a lack of talent. They fail because they were missing something: community,
                encouragement, systems, access, belief.
              </p>
              <p>
                Those things can be built on purpose. When they are, people thrive, businesses grow and communities
                get stronger.
              </p>
              <p className="font-semibold text-fg">Find the barrier. Remove the barrier. That&rsquo;s why we exist.</p>
            </div>
            <ButtonLink href="/about/why-it-exists" size="lg" className="mt-8 w-full sm:w-auto">
              Why NexCore exists
            </ButtonLink>
          </div>
          <Image
            src="/img/7.png"
            alt="Members talking and sharing a meal in the NexCore bistro"
            {...dim('/img/7.png')}
            sizes="(max-width: 1024px) 100vw, 560px"
            className="aspect-[4/3] w-full rounded-card object-cover"
          />
        </div>
      </Section>

      <Section>
        <h2 className="text-h2sm text-fg">How we got here</h2>
        <ol className="hues mt-9 grid gap-7 sm:grid-cols-2 lg:grid-cols-4">
          {story.map((s) => (
            <li key={s.year} className="lift-hover overflow-hidden rounded-card">
              <Image src={s.img} alt="" {...dim(s.img)} sizes="(max-width: 640px) 100vw, 300px" className="aspect-[4/3] w-full object-cover" />
              <div className="p-6">
                <p className="font-sora text-[34px] font-semibold leading-none text-fg">{s.year}</p>
                <h3 className="mt-3 text-[21px] leading-snug text-fg">{s.title}</h3>
                <p className="mt-2 text-[17px] leading-relaxed">{s.body}</p>
              </div>
            </li>
          ))}
        </ol>
        <ButtonLink href="/about/history" variant="ghost" size="lg" className="mt-9 w-full sm:w-auto">
          See the whole history
        </ButtonLink>
      </Section>

      <Section tone="lift">
        <div className="grid items-center gap-9 lg:grid-cols-2 lg:gap-16">
          <Image
            src="/img/nexcore-opportunity-lg.jpg"
            alt="Jim Shelvy, founder of NexCore, being interviewed at NexCore"
            {...dim('/img/nexcore-opportunity-lg.jpg')}
            sizes="(max-width: 1024px) 100vw, 580px"
            className="aspect-[4/3] w-full rounded-card object-cover object-right"
          />
          <div>
            <h2 className="text-h2sm text-fg">Why Jim brought it back</h2>
            <blockquote className="mt-5 space-y-4 text-[20px] leading-relaxed">
              <p>&ldquo;NexCore was never about offices. It was never even about coworking.</p>
              <p>
                It was about creating a place where people discover they&rsquo;re capable of more than they
                believed.&rdquo;
              </p>
            </blockquote>
            <p className="mt-5 text-[18px] font-semibold text-fg">Jim Shelvy, Founder</p>
            <p className="text-[17px]">Believer in the Power of Human Potential</p>
            <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center">
              <ButtonLink href="/about/founder-letter" size="lg">Read Jim&rsquo;s letter</ButtonLink>
              <Link href="/about/philosophy" className="inline-flex min-h-[48px] items-center justify-center px-3 text-[17px] font-semibold text-link hover:underline">
                Borrow his mistakes →
              </Link>
            </div>
          </div>
        </div>
      </Section>

      <Section tone="navy" className="text-center">
        <h2 className="mx-auto max-w-3xl text-balance text-h2sm text-fg">It begins the moment you walk in.</h2>
        <p className="mx-auto mt-4 max-w-xl text-[19px] leading-relaxed">You feel it the second you walk in the door.</p>
        <ButtonLink href="/visit" variant="red" size="lg" className="mt-8 w-full sm:w-auto">Come Visit NexCore</ButtonLink>
      </Section>
    </>
  );
}
