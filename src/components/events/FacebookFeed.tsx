import Image from 'next/image';
import type { FbPost } from '@/lib/facebook';
import { cn } from '@/lib/cn';

const n = (x: number, one: string) => `${x} ${one}${x === 1 ? '' : 's'}`;

/** NexCore's own Facebook posts, with their photos and comments. */
export function FacebookFeed({ posts }: { posts: FbPost[] }) {
  return (
    <ul className="gap-6 md:columns-2 lg:columns-3">
      {posts.map((p) => (
        <li key={p.id} className="on-light mb-6 break-inside-avoid overflow-hidden rounded-card bg-page">
          {p.photos.length > 0 && (
            <a href={p.link} target="_blank" rel="noopener noreferrer" aria-label={p.video ? 'Watch it on Facebook' : 'See the photos on Facebook'} className={cn('relative grid gap-1', p.photos.length > 1 && 'grid-cols-2')}>
              {p.photos.slice(0, p.photos.length > 4 ? 4 : p.photos.length === 3 ? 3 : p.photos.length).map((f, i) => (
                <span key={f.src} className={cn('relative block overflow-hidden', p.photos.length === 3 && i === 0 && 'col-span-2')}>
                  <Image src={f.src} alt="" width={f.width} height={f.height} sizes="(max-width: 768px) 100vw, 420px" className={cn('w-full object-cover', p.photos.length > 1 ? (p.photos.length === 3 && i === 0 ? 'aspect-[16/9]' : 'aspect-square') : 'h-auto')} />
                  {i === 3 && p.photos.length > 4 && <span className="absolute inset-0 grid place-items-center bg-navy/60 text-[30px] font-semibold text-white">+{p.photos.length - 4}</span>}
                </span>
              ))}
              {p.video && <span aria-hidden="true" className="absolute inset-0 m-auto grid h-[72px] w-[72px] place-items-center rounded-full bg-red pl-1 text-[28px] text-white">▶</span>}
            </a>
          )}
          <div className="p-6">
            <p className="text-[16px] font-semibold text-soft">{p.day}</p>
            {p.text && <p className="mt-2 line-clamp-[9] whitespace-pre-line break-words text-[18px] leading-relaxed text-fg">{p.text}</p>}
            {(p.likes > 0 || p.talk > 0) && <p className="mt-3 text-[16px] text-soft">{[p.likes > 0 && n(p.likes, 'like'), p.talk > 0 && n(p.talk, 'comment')].filter(Boolean).join(' · ')}</p>}
            {p.comments.length > 0 && (
              <ul className="mt-4 space-y-3">
                {p.comments.map((c, i) => <li key={i} className="rounded-[14px] bg-wash px-4 py-3 text-[17px] leading-snug text-fg"><strong className="block">{c.who}</strong><span className="line-clamp-4 break-words">{c.text}</span></li>)}
              </ul>
            )}
            <a href={p.link} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex min-h-[48px] items-center text-[17px] font-semibold text-link underline underline-offset-4">{p.talk ? 'Join in on Facebook' : 'Comment on Facebook'}</a>
          </div>
        </li>
      ))}
    </ul>
  );
}
