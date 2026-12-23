import Image from 'next/image';
import Link from 'next/link';
import { Section } from '@/components/Section';
import { ButtonLink } from '@/components/Button';
import { MemberBar } from '@/components/member/MemberBar';
import { formatEventDate } from '@/lib/events';
import { getEvents } from '@/lib/events-server';
import { dim } from '@/lib/img';
import { requireMember } from '@/lib/member-auth';
import { shownEvents } from '@/lib/posts';

export default async function MemberEvents() {
  await requireMember();
  const [{ upcoming }, theirs] = await Promise.all([getEvents(), shownEvents()]);
  // Eight weeks is what people plan around; the public calendar has the rest.
  const until = new Date(Date.now() + 56 * 86_400_000).toISOString().slice(0, 16);
  const list = upcoming.filter((e) => e.startTS < until);
  return (
    <>
      <MemberBar at="/member/events" />
      <Section className="scroll-mt-40">
        <div className="flex flex-wrap items-center justify-between gap-6"><h1 className="text-h2sm text-fg">What’s happening at NexCore</h1><ButtonLink href="/member/share?kind=event" className="w-full sm:w-auto">Send us your event</ButtonLink></div>
        {theirs.length > 0 && (
          <>
            <h2 className="mt-12 text-h2xs text-fg">From our members</h2>
            <ul className="mt-5 divide-y divide-line border-y border-line">
              {theirs.map((e) => (
                <li key={e.id} className="grid gap-5 py-6 sm:grid-cols-[180px_1fr] sm:gap-8">
                  {/* eslint-disable-next-line @next/next/no-img-element -- already sized when it was uploaded */}
                  {e.photo ? <img src={e.photo} alt="" loading="lazy" className="aspect-[4/3] w-full rounded-card object-cover" /> : <span aria-hidden="true" className="hidden sm:block" />}
                  <div className="min-w-0"><p className="text-[18px] font-semibold text-fg">{e.day}, {e.time}</p><h3 className="mt-1 break-words text-[24px] leading-snug text-fg">{e.title}</h3><p className="mt-1 break-words text-[17px]">{e.who}{e.company && `, ${e.company}`}{e.place && `. ${e.place}`}</p>{e.body && <p className="mt-2 whitespace-pre-wrap break-words text-[18px]">{e.body}</p>}{e.link && <a href={e.link} target="_blank" rel="noopener noreferrer nofollow" className="mt-1 inline-flex min-h-[48px] items-center text-[18px] font-semibold text-link underline underline-offset-4">More about it</a>}</div>
                </li>
              ))}
            </ul>
          </>
        )}
        <h2 className="mt-12 text-h2xs text-fg">Coming up</h2>
        {list.length === 0 ? <p className="mt-4 text-[19px]">Nothing on the calendar right now.</p> : (
          <ul className="mt-5 divide-y divide-line border-y border-line">
            {list.map((e) => (
              <li key={e.slug}>
                <Link href={`/events/${e.slug}`} className="group grid grid-cols-[96px_1fr] items-center gap-5 py-5 sm:grid-cols-[180px_1fr] sm:gap-8">
                  {e.img ? <Image src={e.img} alt="" {...dim(e.img)} sizes="180px" className="aspect-[4/3] w-full rounded-lg object-cover" /> : <span aria-hidden="true" className="aspect-[4/3] w-full rounded-lg bg-wash" />}
                  <span className="min-w-0"><span className="block text-[17px] font-semibold text-fg">{formatEventDate(e.startTS)}</span><span className="block text-[17px]">{e.timeRange}</span><strong className="mt-1 block break-words text-[21px] leading-snug text-fg group-hover:underline">{e.title}</strong></span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-6"><Link href="/events" className="inline-flex min-h-[48px] items-center text-[18px] font-semibold text-link underline underline-offset-4">See the full calendar</Link></p>
      </Section>
    </>
  );
}
