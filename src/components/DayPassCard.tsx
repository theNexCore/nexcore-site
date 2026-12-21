'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Button } from './Button';
import { DayPassModal } from './form/DayPassModal';
import { dayPass } from '@/data/memberships';
import { site } from '@/data/site';
import { Eyebrow } from './Section';

/**
 * Day pass block. The button opens the two-step modal — details and chosen
 * day first, then the $25 Square popup — rather than jumping straight to
 * checkout, which left no record of anyone who abandoned payment.
 */
export function DayPassCard() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <div className="grid items-center gap-10 rounded-card border border-line bg-panel p-8 md:grid-cols-2 md:p-12">
        <div>
          <Eyebrow>DAY PASS</Eyebrow>
          <h2 className="font-sora text-h2xs font-semibold text-fg">Pick your day.</h2>
          <p className="mt-5 font-inter text-[16px] leading-relaxed text-body">
            {dayPass.blurb}
          </p>
          <p className="mt-6">
            <span className="font-sora text-[44px] font-semibold leading-none text-link">
              {dayPass.priceLabel}
            </span>
            <span className="ml-2 font-inter text-[16px] text-soft">per day</span>
          </p>
          <dl className="mt-6 space-y-1 font-inter text-[16px] text-soft">
            <dt className="font-semibold text-body">Open Hours</dt>
            {site.hours.map((h) => (
              <dd key={h.days}>
                {h.days} {h.time}
              </dd>
            ))}
          </dl>
        </div>

        <div className="rounded-card border border-line bg-page p-7">
          <p className="font-inter text-[16px] leading-relaxed text-body">
            Choose your day and tell us who you are. Payment then opens in a secure Square window —
            this page stays right here.
          </p>
          <Button onClick={() => setOpen(true)} size="lg" className="mt-6 w-full">
            Buy a Day Pass
          </Button>
          <p className="mt-4 font-inter text-[16px] text-soft">
            Questions first?{' '}
            <Link href="/contact" className="text-link hover:text-fg">
              Get in touch
            </Link>
            .
          </p>
        </div>
      </div>

      <DayPassModal open={open} onClose={() => setOpen(false)} />
    </>
  );
}
