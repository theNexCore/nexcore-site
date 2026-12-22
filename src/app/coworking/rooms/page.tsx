import Image from 'next/image';
import Link from 'next/link';
import { buildMetadata } from '@/lib/seo';
import { Section } from '@/components/Section';
import { ButtonLink } from '@/components/Button';
import { PageHero } from '@/components/PageHero';
import { InquiryForm } from '@/components/form/InquiryForm';
import { per, spacePrice, spaces } from '@/data/coworking';
import { dim } from '@/lib/img';

export const metadata = buildMetadata({
  title: 'Meeting Rooms & Studio',
  description: 'Conference rooms, the War Room, The Studio, the Event Center and offices by the hour or day in South St. Louis County.',
  path: '/coworking/rooms',
});

const ORDER = ['west-conference', 'east-conference', 'war-room', 'studio', 'event-center', 'daily-office'];

export default function RoomsPage() {
  const list = [...spaces].sort((a, b) => ORDER.indexOf(a.id) - ORDER.indexOf(b.id));
  return (
    <>
      <PageHero title="Meeting Rooms & Studio" lead="Book a room by the hour or an office for the day. Members pay about half." />
      <Section className="!pt-10">
        <div className="grid gap-7 md:grid-cols-2 nav:grid-cols-3">
          {list.map((s) => (
            <Link key={s.id} href={`/coworking/spaces/${s.id}`} className="group flex flex-col overflow-hidden rounded-card border border-line bg-page transition-shadow hover:shadow-xl">
              <div className="aspect-[4/3] overflow-hidden bg-wash">
                <Image src={s.photos[0]} alt={`${s.name} at NexCore`} {...dim(s.photos[0])} sizes="(max-width: 767px) 100vw, 400px" className="h-full w-full object-cover" />
              </div>
              <div className="flex flex-1 flex-col p-6">
                <h2 className="text-[24px] leading-snug text-fg">{s.name}</h2>
                <p className="mt-1 text-[18px]">
                  <span className="font-sora text-[28px] font-semibold text-fg">${s.rate}</span> {s.quoted ? 'minimum' : per(s)}
                  {s.quoted && <span className="block font-semibold text-link">Every event is quoted individually</span>}
                  {s.member !== null && <span className="block font-semibold text-link">${s.member} {per(s)} for members</span>}
                  {s.altRate && <span className="block text-soft">or ${s.altRate} a {s.altUnit}</span>}
                </p>
                <p className="mt-3 flex-1 text-[17px] leading-relaxed">{s.teaser}</p>
                <p className="mt-3 text-[16px] text-soft">{s.capacity}{s.min ? `. ${s.min}` : ''}</p>
                <span className="mt-5 inline-flex min-h-[48px] items-center justify-center rounded-pill border-2 border-navy px-5 text-[17px] font-semibold text-navy group-hover:bg-navy group-hover:text-white">{s.quoted ? 'Contact us about your event' : 'See this room'}</span>
              </div>
            </Link>
          ))}
        </div>
      </Section>
      <Section tone="lift">
        <div className="mb-14 flex flex-wrap items-center gap-x-8 gap-y-4"><ButtonLink href="/coworking/rooms/book" variant="red" size="lg">See open times and book</ButtonLink><p className="text-[20px] text-fg">Already a member? <Link href="/member/rooms" className="font-semibold text-link underline underline-offset-4">Sign in and book your room</Link>.</p></div>
        <h2 id="request" className="scroll-mt-32 text-h2sm text-fg">Request a room</h2>
        <p className="mt-3 max-w-xl text-[18px] leading-relaxed">Tell us when you need it. It&rsquo;s a request until we confirm the time with you.</p>
        <div className="mt-8 max-w-2xl">
          <InquiryForm kind="space" submitLabel="Send my request" options={list.map((s) => ({ value: s.name, label: `${s.name}, ${spacePrice(s)}` }))} />
        </div>
      </Section>
    </>
  );
}
