import { buildMetadata } from '@/lib/seo';
import { Section } from '@/components/Section';
import { PageHero } from '@/components/PageHero';
import { Benefits } from '@/components/Benefits';
import { MembershipTiers } from '@/components/MembershipTiers';
import { DayPassCard } from '@/components/DayPassCard';
import { amenityGroups } from '@/data/memberships';

export const metadata = buildMetadata({
  title: 'Memberships & Passes',
  description:
    'Virtual membership $99, NexCore membership $279 and a limited founding rate of $199 a month. Day passes $25. All month-to-month in South St. Louis County.',
  path: '/coworking/memberships',
});

export default function MembershipsPage() {
  return (
    <>
      <PageHero
        title="Memberships & Passes"
        lead="Membership is the baseline. Everyone here has one, even if they rent an office."
      />
      <Section id="tiers" className="!pt-10 md:!pt-12">
        <MembershipTiers />
        {/* Names, prices and what's included are still to come from Jim. */}
        <div className="on-navy mt-10 rounded-card bg-page p-7 md:p-10">
          <h2 className="text-h2xs text-fg">Two new memberships are on the way.</h2>
          <p className="mt-3 max-w-2xl text-[19px] leading-relaxed text-body">
            The top level will be called <strong className="text-fg">Ignite</strong>. Details are coming soon.
          </p>
        </div>
      </Section>
      <Section tone="lift">
        <h2 className="text-h2sm text-fg">Included with membership</h2>
        <div className="mt-8 [&_li]:bg-page"><Benefits /></div>
      </Section>
      <Section id="day-pass"><DayPassCard /></Section>
      <Section id="amenities" tone="lift">
        <h2 className="text-h2sm text-fg">What&rsquo;s in the building</h2>
        <div className="mt-8 grid items-start gap-3 md:grid-cols-2">
          {amenityGroups.map((g) => (
            <details key={g.title} className="group rounded-card border border-line bg-page">
              <summary className="flex min-h-[64px] cursor-pointer list-none items-center justify-between gap-4 px-6 py-4 font-sora text-[20px] font-semibold text-fg">
                {g.title}
                <span aria-hidden="true" className="text-[28px] font-normal text-link group-open:rotate-45">+</span>
              </summary>
              <div className="px-6 pb-6 text-[17px] leading-relaxed">
                {g.intro && <p className="mb-3">{g.intro}</p>}
                <ul className="list-disc space-y-1.5 pl-5">
                  {g.items.map((i) => <li key={i}>{i}</li>)}
                </ul>
              </div>
            </details>
          ))}
        </div>
      </Section>
    </>
  );
}
