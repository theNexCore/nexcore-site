import Link from 'next/link';
import { notFound } from 'next/navigation';
import { buildMetadata } from '@/lib/seo';
import { Section, Eyebrow } from '@/components/Section';
import { ButtonLink } from '@/components/Button';
import { InquiryForm } from '@/components/form/InquiryForm';
import { RoomGallery } from '@/components/RoomGallery';
import { spacePrice, spaces } from '@/data/coworking';

export function generateStaticParams() {
  return spaces.map((s) => ({ slug: s.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const space = spaces.find((s) => s.id === slug);
  if (!space) return buildMetadata({ title: 'Space', description: '', path: '/coworking' });

  return buildMetadata({
    title: `${space.name}, ${spacePrice(space)}`,
    description: `${space.teaser} ${space.capacity}. Rentable ${space.tag.toLowerCase()} at NexCore in South St. Louis County.`,
    path: `/coworking/spaces/${space.id}`,
    image: space.photos[0] ?? '/og/default.png',
  });
}

export default async function SpacePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const space = spaces.find((s) => s.id === slug);
  if (!space) notFound();

  const money = (n: number) => `$${n.toLocaleString('en-US')}`;

  return (
    <Section>
      <Link href="/coworking/rooms" className="font-inter text-[16px] text-link hover:text-fg">
        ← All rentable spaces
      </Link>

      <div className="mt-8 grid gap-12 lg:grid-cols-[1fr_380px]">
        <div>
          <Eyebrow>{space.tag.toUpperCase()}</Eyebrow>
          <h1 className="font-sora text-h2sm font-semibold text-fg">{space.name}</h1>

          <p className="mt-6 flex flex-wrap items-baseline gap-x-4 gap-y-2">
            <span className="font-sora text-[40px] font-semibold leading-none text-link">
              {money(space.rate)}
              <span className="ml-1 font-inter text-[16px] font-normal text-soft">
                {space.quoted ? 'minimum' : `/${space.unit}`}
              </span>
            </span>
            {space.quoted && <span className="font-inter text-[17px] font-medium text-body">Every event is quoted individually.</span>}
            {space.member !== null && (
              <span className="font-inter text-[16px] font-medium text-body">
                {money(space.member)}/{space.unit} for members
              </span>
            )}
          </p>

          {space.id === 'daily-office' && <ButtonLink href="/coworking/office-day" variant="red" size="lg" className="mt-6">See open offices and book</ButtonLink>}
          {space.altRate && space.altUnit && (
            <p className="mt-2 font-inter text-[16px] text-soft">
              Or {money(space.altRate)} per {space.altUnit}.
            </p>
          )}
          {space.min && <p className="mt-2 font-inter text-[16px] text-soft">{space.min}</p>}

          <p className="mt-6 font-inter text-[17px] leading-relaxed text-body">{space.desc}</p>

          <p className="mt-6 font-inter text-[16px] text-soft">
            <span className="font-semibold text-body">Capacity:</span> {space.capacity}
          </p>

          {space.configs && space.configs.length > 0 && (
            <div className="mt-10">
              <h2 className="font-sora text-lg font-semibold text-fg">Room configurations</h2>
              <dl className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {space.configs.map((c) => (
                  <div key={c.label} className="border-t border-line pt-3">
                    <dt className="font-inter text-[16px] text-soft">{c.label}</dt>
                    <dd className="mt-1 font-sora text-[20px] font-semibold text-fg">
                      {c.value}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          )}

          {space.features && space.features.length > 0 && (
            <div className="mt-10">
              <h2 className="font-sora text-lg font-semibold text-fg">What&rsquo;s included</h2>
              <ul className="mt-4 grid gap-2 sm:grid-cols-2">
                {space.features.map((f) => (
                  <li
                    key={f}
                    className="flex gap-2.5 font-inter text-[16px] leading-relaxed text-body"
                  >
                    <span aria-hidden="true" className="mt-[9px] h-1 w-1 shrink-0 rounded-full bg-red" />
                    {f}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {space.featureGroups?.map((g) => (
            <div key={g.title} className="mt-10">
              <h2 className="font-sora text-lg font-semibold text-fg">{g.title}</h2>
              <ul className="mt-4 grid gap-2 sm:grid-cols-2">
                {g.items.map((f) => (
                  <li
                    key={f}
                    className="flex gap-2.5 font-inter text-[16px] leading-relaxed text-body"
                  >
                    <span aria-hidden="true" className="mt-[9px] h-1 w-1 shrink-0 rounded-full bg-red" />
                    {f}
                  </li>
                ))}
              </ul>
            </div>
          ))}

          {space.quote && (
            <p className="mt-10 rounded-card border border-fg/25 bg-fg/[0.06] p-6 font-inter text-[16px] leading-relaxed text-body">
              {space.quote}
            </p>
          )}

          <RoomGallery photos={space.photos} name={space.name} />
        </div>

        <aside className="lg:sticky lg:top-[100px] lg:self-start">
          <div className="rounded-card border border-line bg-panel p-7">
            <h2 className="font-sora text-xl font-semibold text-fg">{space.quoted ? 'Contact us about your event' : 'Reservation Request'}</h2>
            <p className="mt-2 font-inter text-[16px] leading-relaxed text-soft">
              {space.quoted ? <>Tell us what you&rsquo;re planning and we&rsquo;ll send you a quote.</> : <>Tell us when you need {space.name} and we&rsquo;ll confirm availability.</>}
            </p>
            <div className="mt-6">
              <InquiryForm
                kind="space"
                submitLabel={space.quoted ? 'Ask for a quote' : 'Request this space'}
                defaultOption={space.name}
                options={spaces.map((s) => ({
                  value: s.name,
                  label: `${s.name}, ${spacePrice(s)}`,
                }))}
              />
            </div>
          </div>
        </aside>
      </div>
    </Section>
  );
}
