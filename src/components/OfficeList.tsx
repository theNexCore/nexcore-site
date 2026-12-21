'use client';

import { useState } from 'react';
import type { Office } from '@/data/coworking';
import { cn } from '@/lib/cn';
import { OfficeCard } from './OfficeCard';

type Show = 'available' | 'occupied' | 'all';

/** Every private office with an available / occupied toggle. Opens on available. */
export function OfficeList({ offices }: { offices: Office[] }) {
  const [show, setShow] = useState<Show>('available');
  const groups: Record<Show, Office[]> = {
    available: offices.filter((o) => o.available),
    occupied: offices.filter((o) => !o.available),
    all: offices,
  };
  const list = [...groups[show]].sort((a, b) => Number(b.available) - Number(a.available));

  return (
    <>
      <div
        role="group"
        aria-label="Show offices"
        className="sticky top-16 z-10 -mx-5 grid grid-cols-[auto_auto_auto] gap-1 border-b border-line bg-white px-5 py-3 sm:static sm:mx-0 sm:inline-grid sm:rounded-pill sm:border sm:p-1.5"
      >
        {(['available', 'occupied', 'all'] as const).map((s) => (
          <button
            key={s}
            type="button"
            aria-pressed={show === s}
            onClick={() => setShow(s)}
            className={cn(
              'min-h-[48px] whitespace-nowrap rounded-pill px-2 text-[16px] font-semibold capitalize sm:px-6',
              show === s ? 'bg-navy text-white' : 'text-body hover:bg-wash',
            )}
          >
            {s} ({groups[s].length})
          </button>
        ))}
      </div>
      <div className="mt-6 grid gap-7 md:grid-cols-2 nav:grid-cols-3">
        {list.map((o) => (
          <OfficeCard key={o.id} office={o} />
        ))}
      </div>
    </>
  );
}
