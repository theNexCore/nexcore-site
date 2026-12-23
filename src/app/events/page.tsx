import Image from 'next/image';
import Link from 'next/link';
import { buildMetadata } from '@/lib/seo';
import { Section } from '@/components/Section';
import { PhotoHero } from '@/components/PhotoHero';
import { ButtonLink } from '@/components/Button';
import { EventsView } from '@/components/events/EventsView';
import { FacebookFeed } from '@/components/events/FacebookFeed';
import { IdeaForm } from '@/components/form/IdeaForm';
import { galleryImages } from '@/data/gallery';
import { getAllSeries, getEvents } from '@/lib/events-server';
import { getFacebook } from '@/lib/facebook';
import { dim } from '@/lib/img';
import { cn } from '@/lib/cn';

/** Recurring events are worked out from "now", so the page rebuilds every five minutes. */
export const revalidate = 300;

export const metadata = buildMetadata({
  title: 'What’s Happening at NexCore',
  description: 'Events, photos and news from NexCore in South St. Louis County. See what’s coming up and come meet people.',
  path: '/events',
});

export default async function EventsPage() {
  const [{ upcoming, past, pastOccurrences }, series, posts] = await Promise.all([getEvents(), getAllSeries(), getFacebook()]);
  return (
    <>
      <PhotoHero title="What’s happening at NexCore" lead="Pick something and come meet people." img="/img/7.png" alt="People working and talking around the tables at NexCore">
        <div className="mt-8 flex flex-col gap-3 sm:flex-row"><ButtonLink href="#calendar" size="lg">See what&rsquo;s coming up</ButtonLink><ButtonLink href="#photos" variant="ghost" size="lg">See the photos</ButtonLink></div>
      </PhotoHero>

      <Section id="calendar" className="scroll-mt-20">
        <h2 className="mb-8 text-h2sm text-fg">Coming up</h2>
        <EventsView upcoming={upcoming} past={past} pastOccurrences={pastOccurrences} series={series} />
      </Section>

      {posts.length > 0 && (
        <Section id="news" tone="navy" className="scroll-mt-20">
          <h2 className="mb-8 text-h2sm text-fg">The latest from us</h2>
          <FacebookFeed posts={posts.slice(0, 9)} />
          <ButtonLink href="https://www.facebook.com/follownexcore" external size="lg" className="mt-4 w-full sm:w-auto">Follow us on Facebook</ButtonLink>
        </Section>
      )}

      <Section id="photos" className="scroll-mt-20">
        <h2 className="text-h2sm text-fg">You should have been here</h2>
        <Link href="/events/gallery" aria-label="Open the photo gallery" className="mt-8 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {galleryImages.slice(0, 7).map((src, i) => (
            <Image key={src} src={src} alt="" {...dim(src)} sizes={i === 0 ? '(max-width: 1024px) 100vw, 640px' : '(max-width: 1024px) 50vw, 320px'} className={cn('h-full w-full rounded-card object-cover', i === 0 ? 'col-span-2 aspect-[4/3] lg:row-span-2' : i === 5 || i === 6 ? 'aspect-[4/3] lg:col-span-2 lg:aspect-[2/1]' : 'aspect-[4/3]')} />
          ))}
        </Link>
        <ButtonLink href="/events/gallery" size="lg" className="mt-8 w-full sm:w-auto">See all the photos</ButtonLink>
      </Section>

      <Section id="idea" tone="light" width="prose" className="scroll-mt-20">
        <h2 className="text-h2sm text-fg">Got an event idea?</h2>
        <p className="mb-8 mt-3 text-[19px]">Tell us. We want to hear it.</p>
        <IdeaForm />
      </Section>
    </>
  );
}
