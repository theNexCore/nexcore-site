import Link from 'next/link';
import { notFound } from 'next/navigation';
import { buildMetadata } from '@/lib/seo';
import { Section, Eyebrow } from '@/components/Section';
import { InquiryForm } from '@/components/form/InquiryForm';
import { RoomGallery } from '@/components/RoomGallery';
import { getOffices } from '@/lib/offices';

export async function generateStaticParams() {
  return (await getOffices()).map((o) => ({ slug: o.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const offices = await getOffices();
  const office = offices.find((o) => o.id === slug);
  if (!office) return buildMetadata({ title: 'Office', description: '', path: '/coworking' });

  return buildMetadata({
    title: `${office.name} — $${office.price.toLocaleString('en-US')}/month`,
    description: `${office.desc} ${office.capacity}. ${office.window}. Private office at NexCore in South St. Louis County.`,
    path: `/coworking/offices/${office.id}`,
    image: office.photos[0] ?? '/og/default.png',
  });
}

export default async function OfficePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const offices = await getOffices();
  const office = offices.find((o) => o.id === slug);
  if (!office) notFound();

  const money = (n: number) => `$${n.toLocaleString('en-US')}`;

  return (
    <>
      <Section>
        <Link
          href="/coworking/offices"
          className="font-inter text-[16px] text-link hover:text-fg"
        >
          ← All private offices
        </Link>

        <div className="mt-8 grid gap-12 lg:grid-cols-[1fr_380px]">
          <div>
                        <h1 className="font-sora text-h2sm font-semibold text-fg">{office.name}</h1>

            <div className="mt-6 flex flex-wrap items-baseline gap-4">
              <p className="font-sora text-[40px] font-semibold leading-none text-link">
                {money(office.price)}
                <span className="ml-1 font-inter text-[16px] font-normal text-soft">
                  /month
                </span>
                <span className="mt-1.5 block font-inter text-[15px] font-normal text-soft">with autopay</span>
              </p>
              <span
                className={
                  office.available
                    ? 'rounded-pill bg-fg/[0.06] px-3 py-1 font-inter text-[16px] font-semibold text-link'
                    : 'rounded-pill bg-wash px-3 py-1 font-inter text-[16px] font-semibold text-soft'
                }
              >
                {office.available ? 'Available' : 'Currently occupied'}
              </span>
            </div>

            <p className="mt-6 font-inter text-[17px] leading-relaxed text-body">
              {office.desc}
            </p>
            {office.feature && (
              <p className="mt-4 font-inter text-[16px] leading-relaxed text-body">
                {office.feature}
              </p>
            )}

            <dl className="mt-8 grid gap-5 sm:grid-cols-3">
              {[
                ['Capacity', office.capacity],
                ['Natural light', office.window],
                ['Guests', office.guests],
              ].map(([label, value]) => (
                <div key={label} className="border-t border-line pt-4">
                  <dt className="font-inter text-[16px] font-semibold tracking-[0.08em] text-soft">
                    {label}
                  </dt>
                  <dd className="mt-2 font-inter text-[16px] leading-relaxed text-body">
                    {value}
                  </dd>
                </div>
              ))}
            </dl>

            <RoomGallery photos={office.photos} name={office.name} />
          </div>

          <aside className="lg:sticky lg:top-[100px] lg:self-start">
            <div className="rounded-card border border-line bg-panel p-7">
              <h2 className="font-sora text-xl font-semibold text-fg">
                {office.available ? 'Interested in this office?' : 'Ask about availability.'}
              </h2>
              <p className="mt-2 font-inter text-[16px] leading-relaxed text-soft">
                {office.available
                  ? 'Send us a note and we’ll walk you through next steps.'
                  : 'This office is currently occupied — tell us what you need and we’ll let you know when something opens up.'}
              </p>
              <div className="mt-6">
                <InquiryForm
                  kind="office"
                  submitLabel="Send my question"
                  defaultOption={office.name}
                  options={offices.map((o) => ({
                    value: o.name,
                    label: `${o.name} — ${money(o.price)}/mo${o.available ? '' : ' (occupied)'}`,
                  }))}
                />
              </div>
            </div>
          </aside>
        </div>
      </Section>
    </>
  );
}
