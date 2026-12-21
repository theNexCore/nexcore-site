import Image from 'next/image';
import { Container } from './Container';
import { dim } from '@/lib/img';
import { cn } from '@/lib/cn';

/** Page opener: words on the left, a real photo running off the right edge. */
export function PhotoHero({
  title, lead, img, alt, focus, children,
}: {
  title: React.ReactNode; lead?: React.ReactNode; img: string; alt: string; focus?: string; children?: React.ReactNode;
}) {
  return (
    <section className="relative overflow-hidden on-navy bg-page lg:min-h-[500px]">
      <div className="aspect-[16/11] w-full sm:aspect-[2/1] lg:absolute lg:inset-y-0 lg:right-0 lg:aspect-auto lg:h-full lg:w-[48%]">
        <Image
          src={img}
          alt={alt}
          {...dim(img)}
          priority
          sizes="(max-width: 1023px) 100vw, 48vw"
          className={cn('h-full w-full object-cover lg:rounded-l-[40px]', focus)}
        />
      </div>
      <Container>
        <div className="py-9 lg:flex lg:min-h-[500px] lg:w-[47%] lg:flex-col lg:justify-center lg:py-14 lg:pr-6">
          <h1 className="text-balance text-h2 text-fg">{title}</h1>
          {lead && <p className="mt-5 text-[20px] leading-relaxed">{lead}</p>}
          {children}
        </div>
      </Container>
    </section>
  );
}
