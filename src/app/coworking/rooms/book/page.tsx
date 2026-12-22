import Link from 'next/link';
import { buildMetadata } from '@/lib/seo';
import { Section } from '@/components/Section';
import { ButtonLink } from '@/components/Button';
import { DayNav, safeDay, shiftDay } from '@/components/DayNav';
import { RoomPicker } from '@/components/member/RoomPicker';
import { field, label } from '@/components/staff/styles';
import { closedOn } from '@/lib/booking-rules';
import { formatEventDate } from '@/lib/events';
import { dayBounds, GUEST_MIN, HOLD_MINUTES, MAX_DAYS, ROOM_IDS, roomOf, takenOn } from '@/lib/rooms';
import { canTakePayment } from '@/lib/square';
import { dbReady } from '@/lib/staff/db';
import { today } from '@/lib/ticker';
import { guestBook } from './actions';

export const metadata = buildMetadata({ title: 'Book a Meeting Room', description: 'See open times and book a conference room, the War Room or The Studio at NexCore in South St. Louis County. One hour minimum, paid when you book.', path: '/coworking/rooms/book' });
export const dynamic = 'force-dynamic';

export default async function GuestBook({ searchParams }: { searchParams: Promise<{ day?: string }> }) {
  const now = today();
  const max = shiftDay(now, MAX_DAYS - 1);
  const day = safeDay((await searchParams).day, now, now, max);
  const open = dbReady();
  const [{ from, to }, taken, pay] = open ? await Promise.all([dayBounds(day), takenOn(day), canTakePayment()]) : [{ from: 0, to: 0 }, [], false];
  return (
    <Section className="scroll-mt-40">
      <h1 className="text-h2sm text-fg">Book a meeting room</h1>
      <p className="mt-3 max-w-[60ch] text-[19px]">One hour minimum. You pay when you book. Members, <Link href="/member/rooms" className="font-semibold text-link underline underline-offset-4">sign in here</Link> to use your hours.</p>
      {!open || !pay ? (
        <div className="mt-8"><p className="mb-6 border-l-[5px] border-red pl-4 text-[20px] font-semibold text-fg">Online booking isn&rsquo;t open yet. Send us a request and we&rsquo;ll confirm your time.</p><ButtonLink href="/coworking/rooms#request" size="lg">Request a room</ButtonLink></div>
      ) : (
        <>
          <p className="mb-6 mt-8 text-[24px] font-semibold text-fg">{formatEventDate(day)}</p>
          <DayNav base="/coworking/rooms/book" day={day} min={now} max={max} />
          <div className="mt-10">
            {closedOn(day) ? <p className="text-[20px]">{closedOn(day)}</p> : <RoomPicker key={day} rooms={ROOM_IDS.map((id) => ({ id, name: roomOf(id).name, capacity: roomOf(id).capacity, photo: roomOf(id).photos[0]!, rate: roomOf(id).rate * 100, counts: false }))} taken={taken} from={from} to={to} now={Date.now()} freeLeft={0} min={GUEST_MIN} pay action={guestBook}>
              <label className={label}>Your name<input name="name" required maxLength={120} autoComplete="name" className={field} /></label>
              <label className={label}>Email<input name="email" type="email" required maxLength={160} autoComplete="email" className={field} /></label>
              <label className={label}>Phone<input name="phone" type="tel" required maxLength={40} autoComplete="tel" className={field} /></label>
              <p className="text-[17px] sm:col-span-2">Next is a secure Square page. We hold your time for {HOLD_MINUTES} minutes while you pay.</p>
            </RoomPicker>}
          </div>
        </>
      )}
    </Section>
  );
}
