'use client';

import { useState } from 'react';
import { cn } from '@/lib/cn';

/** One word each. Hover, tap or tab to it and it says what it means. The tile never changes size, so nothing jumps. */
export function BenefitTiles({ items }: { items: { title: string; body: string }[] }) {
  const [open, setOpen] = useState<number | null>(null);
  return (
    <ul className="grid gap-4 sm:grid-cols-2 sm:gap-5">
      {items.map((b, i) => {
        const on = open === i;
        return (
          <li key={b.title} className={cn('flex', i === items.length - 1 && items.length % 2 === 1 && 'sm:col-span-2')}>
            <button
              type="button"
              aria-expanded={on}
              onPointerEnter={(e) => e.pointerType === 'mouse' && setOpen(i)}
              onPointerLeave={(e) => e.pointerType === 'mouse' && setOpen(null)}
              onFocus={(e) => e.currentTarget.matches(':focus-visible') && setOpen(i)}
              onBlur={() => setOpen(null)}
              onClick={(e) => { if ((e.nativeEvent as PointerEvent).pointerType !== 'mouse') setOpen(on ? null : i); }}
              className={cn('grid w-full rounded-card border-2 p-6 text-left transition-colors duration-300 sm:min-h-[168px]', on ? 'border-white bg-white' : 'border-white/40')}
            >
              <span aria-hidden={on} className={cn('col-start-1 row-start-1 flex items-center justify-between gap-4 self-center font-sora text-[25px] font-semibold leading-tight text-white transition-opacity duration-300', on && 'opacity-0')}>{b.title}<span aria-hidden="true" className="text-[30px] font-normal leading-none">+</span></span>
              <span aria-hidden={!on} className={cn('col-start-1 row-start-1 self-center transition-opacity duration-300', !on && 'opacity-0')}>
                <strong className="block border-b-[4px] border-red pb-1 font-sora text-[21px] leading-snug text-navy">{b.title}</strong>
                <span className="mt-2.5 block text-[17px] leading-snug text-[#1d2b45]">{b.body}</span>
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
