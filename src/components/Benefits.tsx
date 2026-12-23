import Image from 'next/image';
import { memberBenefits } from '@/data/growth';
import { dim } from '@/lib/img';

const PHOTO = '/img/8.png';

/** The ecosystem leads with a photo; the other four sit beside it, ruled, not boxed. */
export function Benefits() {
  const [lead, ...rest] = memberBenefits;
  return (
    <div className="grid gap-10 lg:grid-cols-[1.05fr_1fr] lg:items-stretch lg:gap-16">
      <div className="hue hue-navy flex border-b-[8px] border-red flex-col overflow-hidden rounded-card">
        <Image
          src={PHOTO}
          alt="Members talking on the main floor at NexCore"
          {...dim(PHOTO)}
          sizes="(max-width: 1024px) 100vw, 600px"
          className="aspect-[16/10] w-full object-cover lg:aspect-auto lg:min-h-[300px] lg:flex-1"
        />
        <div className="p-7 md:p-9">
          <h3 className="text-h2xs text-fg">{lead.title}</h3>
          <p className="mt-2 text-[19px] leading-relaxed text-body">{lead.body}</p>
        </div>
      </div>
      <ul className="divide-y divide-line border-y border-line">
        {rest.map((b) => (
          <li key={b.title} className="py-6 md:py-7">
            <h3 className="font-sora text-[25px] font-semibold leading-snug text-fg">{b.title}</h3>
            <p className="mt-1.5 text-[18px] leading-relaxed text-body">{b.body}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
