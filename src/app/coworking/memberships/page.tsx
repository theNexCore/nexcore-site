import { buildMetadata } from '@/lib/seo';
import { Section } from '@/components/Section';
import { PageHero } from '@/components/PageHero';
import { Benefits } from '@/components/Benefits';
import { MembershipTiers } from '@/components/MembershipTiers';
import { DayPassCard } from '@/components/DayPassCard';
import { ButtonLink } from '@/components/Button';
import { officeDay } from '@/data/coworking';
import { foundingLeft, publicExtras } from '@/lib/memberships';
import { amenityGroups } from '@/data/memberships';

export const metadata = buildMetadata({
  title: 'Memberships & Passes',
  description:
    'Virtual membership $99 and NexCore membership $279 a month. Day passes $25, private office $100 a day. All month-to-month in South St. Louis County.',
  path: '/coworking/memberships',
});

/** So a price or a sold founding spot shows within five minutes even if nothing else refreshes it. */
export const revalidate = 300;

export default async function MembershipsPage() {
  const [left, extras] = await Promise.all([foundingLeft().catch(() => 1), publicExtras().catch(() => [])]);
  return (
    <>
      <PageHero
        title="Memberships & Passes"
        lead="Membership is the baseline. Everyone here has one, even if they have an office."
      />
      <Section id="tiers" className="!pt-10 md:!pt-12">
        <MembershipTiers left={left} extras={extras} />
      </Section>
      <Section tone="navy">
        <h2 className="text-h2sm text-fg">What every NexCore Member gets</h2>
        <div className="mt-10"><Benefits /></div>
      </Section>
      <Section id="day-pass"><DayPassCard />
        <div className="mt-8 flex flex-wrap items-center justify-between gap-x-12 gap-y-6 rounded-card border border-line bg-panel p-8 md:p-12">
          <div className="max-w-[60ch]"><h2 className="font-sora text-h2xs font-semibold text-fg">Get an office for the day.</h2><p className="mt-4 text-[18px]">Book a private office for the day. When you come in, we&rsquo;ll set you up in the one that works best for you.</p><p className="mt-4"><span className="font-sora text-[44px] font-semibold leading-none text-link">${officeDay.rate}</span><span className="ml-2 text-[17px]">per day, or ${officeDay.member} for coworking members</span></p></div>
          <ButtonLink href="/coworking/office-day" size="lg" className="w-full sm:w-auto">Pick your day</ButtonLink>
        </div>
      </Section>
      <Section id="amenities" tone="lift">
        <h2 className="text-h2sm text-fg">What&rsquo;s in the building</h2>
        <div className="mt-8 grid items-start gap-3 md:grid-cols-2">
          {amenityGroups.map((g) => (
            <details key={g.title} className="group rounded-card border border-line bg-page">
              <summary className="flex min-h-[64px] cursor-pointer list-none items-center justify-between gap-4 px-6 py-4 font-sora text-[20px] font-semibold text-fg">
                {g.title}
                <svg width="18" height="11" viewBox="0 0 10 6" aria-hidden="true" className="shrink-0 text-link transition-transform group-open:rotate-180"><path d="M1 1l4 4 4-4" stroke="currentColor" strokeWidth="1.4" fill="none" /></svg>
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
