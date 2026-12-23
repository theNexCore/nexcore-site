import { memberBenefits } from '@/data/growth';
import { BenefitTiles } from './BenefitTiles';
import { dim } from '@/lib/img';

const PHOTO = '/img/8.png';

/** What a NexCore Member gets, one word at a time. */
export function Benefits() {
  const [lead, ...rest] = memberBenefits;
  return <BenefitTiles lead={lead!} items={rest} photo={{ src: PHOTO, alt: 'Members talking on the main floor at NexCore', ...dim(PHOTO) }} />;
}
