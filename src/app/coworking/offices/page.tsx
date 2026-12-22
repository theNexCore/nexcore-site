import { buildMetadata } from '@/lib/seo';
import { Section } from '@/components/Section';
import { PageHero } from '@/components/PageHero';
import { OfficeList } from '@/components/OfficeList';
import { InquiryForm } from '@/components/form/InquiryForm';
import { getOffices } from '@/lib/offices';

export const metadata = buildMetadata({
  title: 'Private Offices & Availability',
  description: 'See every private office at NexCore in South St. Louis County: photos, monthly price, size and whether it is open.',
  path: '/coworking/offices',
});

export default async function OfficesPage() {
  const offices = await getOffices();
  const open = offices.filter((o) => o.available);
  return (
    <>
      <PageHero
        title="Spaces & Availability"
        lead={`${open.length} of ${offices.length} private offices are open, from $${Math.min(...open.map((o) => o.price))} to $${Math.max(...open.map((o) => o.price))} a month with autopay. Our team keeps this list up to date by hand.`}
      />
      <Section className="!pt-0 sm:!pt-10">
        <OfficeList offices={offices} />
      </Section>
      <Section tone="lift">
        <h2 className="text-h2sm text-fg">Not sure which one fits?</h2>
        <p className="mt-3 max-w-xl text-[18px] leading-relaxed">Tell us what you need and we&rsquo;ll point you to the right room.</p>
        <div className="mt-8 max-w-2xl">
          <InquiryForm
            kind="office"
            submitLabel="Ask about an office"
            options={open.map((o) => ({ value: o.name, label: `${o.name}, $${o.price.toLocaleString('en-US')} a month` }))}
          />
        </div>
      </Section>
    </>
  );
}
