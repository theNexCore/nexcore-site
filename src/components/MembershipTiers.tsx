'use client';

import { useState } from 'react';
import { tiers, upcomingTiers } from '@/data/memberships';
import { cn } from '@/lib/cn';
import { Button, ButtonLink } from './Button';
import { MembershipModal } from './form/MembershipModal';

/**
 * Membership cards. Each CTA opens the two-step join modal pre-set to that
 * tier — details first, Square subscription second — matching the old site's
 * #join-virtual / #join-nexcore / #join-founding anchors.
 */
export function MembershipTiers() {
  const [openTier, setOpenTier] = useState<string | null>(null);

  return (
    <>
      <div className="mt-12 grid gap-6 lg:grid-cols-3">
        {tiers.map((t) => (
          <div
            key={t.id}
            className={cn(
              'relative flex flex-col rounded-card border p-8',
              t.featured
                ? 'border-fg/60 bg-fg/[0.06] lg:-my-4 lg:pt-12'
                : 'border-line bg-page',
            )}
          >
            {t.badge && (
              <span className="absolute left-1/2 top-0 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-pill border border-fg/50 bg-panel px-4 py-1.5 font-inter text-[16px] font-semibold tracking-[0.16em] text-link">
                FOUNDING MEMBER
              </span>
            )}

            <div className="border-b border-line pb-6">
              <h3 className="font-sora text-xl font-semibold text-fg">{t.name}</h3>
              <p className="mt-4">
                <span className="font-sora text-[42px] font-semibold leading-none text-fg">
                  {t.priceLabel}
                </span>
                <span className="ml-1 font-inter text-[16px] text-soft">{t.cadence}</span>
                <span className="mt-1 block font-inter text-[15px] text-soft">with autopay</span>
              </p>
              {t.badge && (
                <>
                  <p className="mt-3 font-inter text-[16px] font-bold tracking-[0.16em] text-link">
                    LIMITED AVAILABILITY
                  </p>
                  <p className="mt-2 font-inter text-[16px] font-semibold leading-relaxed text-red">
                    Once all founding spots are filled, this price is gone for good.
                  </p>
                </>
              )}
              <p className="mt-4 font-inter text-[16px] leading-relaxed text-body">{t.blurb}</p>
            </div>

            <div className="flex-1 py-6">
              <p className="font-inter text-[16px] font-semibold tracking-[0.15em] text-soft">
                {t.includesLabel.toUpperCase() === t.includesLabel
                  ? t.includesLabel
                  : t.includesLabel}
              </p>
              <ul className="mt-4 space-y-3">
                {t.includes.map((i) => (
                  <li
                    key={i}
                    className="flex gap-2.5 font-inter text-[16px] leading-relaxed text-body"
                  >
                    <span
                      aria-hidden="true"
                      className="mt-[9px] h-[5px] w-[5px] shrink-0 rounded-full bg-red"
                    />
                    {i}
                  </li>
                ))}
              </ul>
            </div>

            <Button
              onClick={() => setOpenTier(t.id)}
              variant={t.featured ? 'primary' : 'ghost'}
              className="w-full"
            >
              {t.cta.label}
            </Button>
          </div>
        ))}
      </div>

      {/* Elevate and Ignite: prices and details still to come from Jim. */}
      <div className="mt-6 grid gap-6 md:grid-cols-2 lg:mt-10">
        {upcomingTiers.map((t) => (
          <div key={t.id} className="rounded-card border-2 border-dashed border-[#8FA3BA] bg-panel p-8">
            <p className="font-sora text-[20px] font-semibold text-red">Coming soon</p>
            <h3 className="mt-2 font-sora text-[26px] font-semibold leading-snug text-fg">{t.name}</h3>
          </div>
        ))}
      </div>

      <p className="mt-12 text-center font-inter text-[16px] text-soft">
        All memberships are month-to-month.
      </p>

      {/* Ready to Experience NexCore? */}
      <div className="mt-16 border-t border-line pt-12 text-center">
        <h3 className="font-sora text-h2xs font-semibold text-fg">
          Ready to Experience NexCore?
        </h3>
        <div className="mt-8 flex flex-wrap justify-center gap-4">
          <ButtonLink href="/visit" size="lg" className="min-w-[250px]">
            Schedule a Tour
          </ButtonLink>
          <Button
            onClick={() => setOpenTier('founding')}
            variant="ghost"
            size="lg"
            className="min-w-[250px]"
          >
            Become a Member
          </Button>
        </div>
      </div>

      <MembershipModal openTier={openTier} onClose={() => setOpenTier(null)} />
    </>
  );
}
