import { buildMetadata } from '@/lib/seo';
import { Section } from '@/components/Section';
import { PageHero } from '@/components/PageHero';
import { ButtonLink } from '@/components/Button';
import { Gallery } from '@/components/events/Gallery';
import { galleryImages } from '@/data/gallery';
import { getFacebook } from '@/lib/facebook';
import { dim } from '@/lib/img';

export const revalidate = 900;

export const metadata = buildMetadata({
  title: 'Event Photo Gallery',
  description:
    'Photos from events at NexCore — the grand opening, networking nights, workshops, and community gatherings in South St. Louis County.',
  path: '/events/gallery',
  image: galleryImages[0] ?? '/og/default.png',
});

export default async function GalleryPage() {
  // Newest first: Facebook photos, then the ones we keep here.
  const fb = (await getFacebook()).filter((p) => !p.video).flatMap((p) => p.photos).filter((p) => p.width >= 500);
  return (
    <>
      <PageHero
        title="You should have been here"
        lead="Grand openings, networking nights, workshops, and the people who showed up."
      />

      <Section>
        <Gallery images={[...fb, ...galleryImages.map((src) => ({ src, ...dim(src) }))]} />
      </Section>

      <Section tone="navy" width="prose" className="text-center">
        <h2 className="font-sora text-h2xs font-semibold text-fg">
          Want to be in the <span className="o">next one</span>?
        </h2>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <ButtonLink href="/events" size="lg">
            See upcoming events
          </ButtonLink>
          <ButtonLink href="/coworking/rooms" variant="ghost" size="lg">
            Host an event
          </ButtonLink>
        </div>
      </Section>
    </>
  );
}
