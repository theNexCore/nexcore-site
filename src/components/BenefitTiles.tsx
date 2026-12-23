'use client';

import { useState } from 'react';
import Image from 'next/image';
import { cn } from '@/lib/cn';

type Benefit = { title: string; body: string };

/**
 * One word a tile, side by side, taking turns white and blue. Point at one, tap it
 * or tab to it, and the panel under them says what it means. The panel starts on the
 * ecosystem and keeps its size, so nothing jumps.
 */
export function BenefitTiles({ lead, items, photo }: { lead: Benefit; items: Benefit[]; photo: { src: string; alt: string; width: number; height: number } }) {
  const [on, setOn] = useState<number | null>(null);
  const all = [lead, ...items];
  const shown = on === null ? 0 : on + 1;
  return (
    <div onPointerLeave={(e) => e.pointerType === 'mouse' && setOn(null)}>
      <ul className="grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-5">
        {items.map((b, i) => (
          <li key={b.title} className={cn('flex', i === items.length - 1 && items.length % 2 === 1 && 'sm:max-lg:col-span-2')}>
            <button
              type="button"
              aria-pressed={on === i}
              onPointerEnter={(e) => e.pointerType === 'mouse' && setOn(i)}
              onFocus={(e) => e.currentTarget.matches(':focus-visible') && setOn(i)}
              onClick={() => setOn(i)}
              className={cn(
                'flex min-h-[68px] w-full flex-col items-start px-6 py-5 text-left sm:min-h-[84px] sm:items-center sm:px-2 sm:py-0 sm:text-center justify-center rounded-card border-b-[6px] font-sora text-[24px] font-semibold transition-colors duration-200 sm:text-[23px] lg:min-h-[128px]',
                i % 2 === 0 ? 'bg-white text-navy' : 'bg-[#1450c0] text-white',
                on === i ? 'border-red' : i % 2 === 0 ? 'border-white' : 'border-[#1450c0]',
              )}
            >
              {b.title}
              {/* On a phone they stack, so each one just says what it means. */}
              <span className="mt-2 block font-inter text-[18px] font-normal leading-relaxed sm:hidden">{b.body}</span>
            </button>
          </li>
        ))}
      </ul>
      <div className="mt-4 grid overflow-hidden rounded-card bg-white sm:mt-5 lg:grid-cols-2">
        <div aria-live="polite" className="grid content-center p-7 sm:p-10">
          {all.map((b, i) => (
            <div key={b.title} aria-hidden={i !== shown} className={cn('col-start-1 row-start-1 self-center transition-opacity duration-200', i !== shown && 'invisible opacity-0', i > 0 && 'max-sm:hidden')}>
              <h3 className="text-[28px] font-semibold leading-tight text-navy sm:text-[34px]">{b.title}</h3>
              <p className="mt-3 text-[19px] leading-relaxed text-[#1d2b45] sm:text-[21px]">{b.body}</p>
            </div>
          ))}
        </div>
        <Image {...photo} alt={photo.alt} sizes="(max-width: 1024px) 100vw, 590px" className="aspect-[16/9] h-full w-full object-cover max-lg:order-last" />
      </div>
    </div>
  );
}
