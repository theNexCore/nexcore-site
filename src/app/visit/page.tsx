import Image from 'next/image';
import { buildMetadata } from '@/lib/seo';
import { Section } from '@/components/Section';
import { ButtonLink } from '@/components/Button';
import { InquiryForm } from '@/components/form/InquiryForm';
import { site } from '@/data/site';
import { dim } from '@/lib/img';

export const metadata = buildMetadata({
  title: 'Come Visit NexCore',
  description: 'Tour NexCore at 11820 Tesson Ferry Road in South St. Louis County. Pick a day, get directions and see the building.',
  path: '/visit',
});

export default function VisitPage() {
  return (
    <Section tone="navy" className="!pt-8 md:!pt-14">
      <div className="grid gap-10 lg:grid-cols-[1fr_1.05fr] lg:gap-16">
        <div>
          <h1 className="text-balance text-h2 text-fg">Come see it for yourself.</h1>
          <p className="mt-4 text-[19px] leading-relaxed">
            The fastest way to understand NexCore is to walk through it. Tell us when works and we&rsquo;ll meet you at the door.
          </p>
          <Image
            src="/img/img-5365-jpg.jpg"
            alt="The front entrance of NexCore in Plaza 21"
            {...dim('/img/img-5365-jpg.jpg')}
            priority
            sizes="(max-width: 1024px) 100vw, 560px"
            className="mt-7 aspect-[4/5] max-h-[560px] w-full rounded-card object-cover object-[50%_20%]"
          />
          <address className="mt-7 text-[19px] not-italic leading-relaxed text-fg">
            {site.address.street}
            <br />
            {site.address.city}, {site.address.region} {site.address.postalCode}
          </address>
          <dl className="mt-3 text-[18px]">
            {site.hours.map((h) => (
              <div key={h.days} className="flex gap-3"><dt className="w-20">{h.days}</dt><dd>{h.time}</dd></div>
            ))}
          </dl>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <ButtonLink href={site.directionsUrl} external variant="ghost" size="lg">Get directions</ButtonLink>
            <ButtonLink href={`tel:${site.phones[0].tel}`} variant="ghost" size="lg">Call {site.phones[0].number}</ButtonLink>
          </div>
        </div>
        <div className="on-light self-start rounded-card bg-page p-6 md:p-9">
          <h2 className="text-h2xs text-fg">Request a tour</h2>
          <div className="mt-6"><InquiryForm kind="tour" submitLabel="Request my tour" /></div>
        </div>
      </div>
    </Section>
  );
}
