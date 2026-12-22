import Image from 'next/image';
import Link from 'next/link';
import type { Office } from '@/data/coworking';
import { dim } from '@/lib/img';
import { cn } from '@/lib/cn';

export function StatusPill({ available }: { available: boolean }) {
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center self-start gap-2 rounded-pill px-3 py-1.5 text-[16px] font-semibold',
        available ? 'bg-[#E6F4EC] text-[#1E7A46]' : 'bg-[#EEF0F3] text-[#5B6472]',
      )}
    >
      <span aria-hidden="true" className="h-2 w-2 rounded-full bg-current ping-dot" />
      {available ? 'Available' : 'Occupied'}
    </span>
  );
}

/** Full width on a phone; the grid decides from there up. */
export function OfficeCard({ office: o }: { office: Office }) {
  return (
    <Link
      href={`/coworking/offices/${o.id}`}
      className="group flex w-full flex-col overflow-hidden rounded-card border border-line bg-page lift-hover rise"
    >
      <div className="aspect-[4/3] overflow-hidden bg-wash">
        {o.photos[0] && (
          <Image
            src={o.photos[0]}
            alt={`${o.name} at NexCore`}
            {...dim(o.photos[0])}
            sizes="(max-width: 767px) 100vw, (max-width: 1199px) 50vw, 400px"
            className="h-full w-full object-cover"
          />
        )}
      </div>
      <div className="flex flex-1 flex-col p-6">
        <StatusPill available={o.available} />
        <h3 className="mt-4 font-sora text-[24px] leading-snug text-fg">{o.name}</h3>
        <p className="mt-1 text-[18px]">
          <span className="font-sora text-[28px] font-semibold text-fg">${o.price.toLocaleString('en-US')}</span> a month
          <span className="block text-[15px] text-soft">with autopay</span>
        </p>
        <p className="mt-3 flex-1 text-[17px] leading-relaxed">{o.desc}</p>
        <ul className="mt-4 space-y-1 text-[16px] text-soft">
          <li>{o.capacity}</li>
          <li>{o.window}</li>
        </ul>
        <span className="mt-5 inline-flex min-h-[48px] items-center justify-center rounded-pill border-2 border-navy px-5 text-[17px] font-semibold text-navy group-hover:bg-navy group-hover:text-white">
          {o.available ? 'See this office' : 'Ask about this office'}
        </span>
      </div>
    </Link>
  );
}
