import Image from 'next/image';
import { memberBenefits } from '@/data/growth';
import { BenefitTiles } from './BenefitTiles';
import { dim } from '@/lib/img';

const PHOTO = '/img/8.png';

/** The ecosystem leads with a photo; the others sit beside it and open when you point at them. */
export function Benefits() {
  const [lead, ...rest] = memberBenefits;
  return (
    <div className="grid gap-10 lg:grid-cols-[1.05fr_1fr] lg:items-stretch lg:gap-16">
      <div className="flex flex-col">
        <Image
          src={PHOTO}
          alt="Members talking on the main floor at NexCore"
          {...dim(PHOTO)}
          sizes="(max-width: 1024px) 100vw, 600px"
          className="aspect-[16/10] w-full rounded-card object-cover lg:aspect-auto lg:min-h-[300px] lg:flex-1"
        />
        <div className="pt-6">
          <h3 className="text-h2xs text-fg">{lead.title}</h3>
          <p className="mt-2 text-[19px] leading-relaxed text-body">{lead.body}</p>
        </div>
      </div>
      <BenefitTiles items={rest} />
    </div>
  );
}
