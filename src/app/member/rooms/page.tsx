import Link from 'next/link';
import { Section } from '@/components/Section';
import { DayNav, safeDay, shiftDay } from '@/components/DayNav';
import { RoomPicker } from '@/components/member/RoomPicker';
import { formatEventDate } from '@/lib/events';
import { requireMember } from '@/lib/member-auth';
import { dayBounds, getRules, MAX_DAYS, price, ROOM_IDS, roomOf, takenOn, usedMinutes } from '@/lib/rooms';
import { today } from '@/lib/ticker';
import { bookRoom } from '../actions';

export default async function BookRoom({ searchParams }: { searchParams: Promise<{ day?: string }> }) {
  const me = await requireMember();
  const now = today();
  const max = shiftDay(now, MAX_DAYS - 1);
  const day = safeDay((await searchParams).day, now, now, max);
  const [{ from, to }, taken, rules] = await Promise.all([dayBounds(day), takenOn(day), getRules()]);
  const left = Math.max(0, rules.plans[me.plan].hours * 60 - (await usedMinutes(me.id, new Date(from))));
  return (
    <Section className="scroll-mt-40">
      <Link href="/member" className="inline-flex min-h-[48px] items-center text-[17px] font-semibold text-link underline underline-offset-4">Back</Link>
      <h1 className="mt-1 text-h2sm text-fg">Book a room</h1>
      <p className="mb-6 mt-2 text-[22px] font-semibold text-fg">{formatEventDate(day)}</p>
      <DayNav base="/member/rooms" day={day} min={now} max={max} />
      <div className="mt-10">
        <RoomPicker
          key={day}
          rooms={ROOM_IDS.map((id) => ({ id, name: roomOf(id).name, capacity: roomOf(id).capacity, photo: roomOf(id).photos[0]!, rate: price(id, 0, me.plan, 0, rules).rate, counts: rules.counts.includes(id) }))}
          taken={taken} from={from} to={to} now={Date.now()} freeLeft={left} action={bookRoom}
        />
      </div>
    </Section>
  );
}
