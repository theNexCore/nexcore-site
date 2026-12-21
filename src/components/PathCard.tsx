import Image from 'next/image';
import Link from 'next/link';
import { dim } from '@/lib/img';

/** Photo card that sends someone down one path. The whole card is the link. */
export function PathCard({
  id, href, img, title, body, cta,
}: { id?: string; href: string; img: string; title: string; body: string; cta: string }) {
  return (
    <Link
      id={id}
      href={href}
      className="group flex flex-col overflow-hidden rounded-card border border-line bg-page transition-shadow hover:shadow-xl"
    >
      <div className="aspect-[16/10] overflow-hidden bg-wash">
        <Image
          src={img}
          alt=""
          {...dim(img)}
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 400px"
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
        />
      </div>
      <div className="flex flex-1 flex-col p-6">
        <h3 className="font-sora text-[23px] leading-snug text-fg">{title}</h3>
        <p className="mt-2 flex-1 text-[17px] leading-relaxed">{body}</p>
        <span className="mt-4 inline-flex min-h-[44px] items-center text-[17px] font-semibold text-link group-hover:underline">
          {cta} →
        </span>
      </div>
    </Link>
  );
}
