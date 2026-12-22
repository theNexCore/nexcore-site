import { billWords } from '@/lib/auto-bill';
import { MemberBar } from '@/components/member/MemberBar';
import { Section } from '@/components/Section';
import { DayNav, safeDay, shiftDay } from '@/components/DayNav';
import { RoomPicker } from '@/components/member/RoomPicker';
import { formatEventDate } from '@/lib/events';
import { requireMember } from '@/lib/member-auth';
import { dayBounds, getRules, MAX_DAYS, poolOf, price, ROOM_IDS, roomOf, takenOn, usedMinutes } from '@/lib/rooms';
import { today } from '@/lib/ticker';
import { bookRoom } from '../actions';

export default async function BookRoom({ searchParams }: { searchParams: Promise<{ day?: string }> }) {
  const me = await requireMember();
  const now = today();
  const max = shiftDay(now, MAX_DAYS - 1);
  const day = safeDay((await searchParams).day, now, now, max);
  const [{ from, to }, taken, rules, pool, bill] = await Promise.all([dayBounds(day), takenOn(day), getRules(), poolOf(me.id), billWords(me.plan === 'addon')]);
  const plan = pool?.plan ?? me.plan;
  const left = Math.max(0, rules.plans[plan].hours * 60 - (await usedMinutes(pool?.owner ?? me.id, new Date(from))));
  return (
    <><MemberBar at="/member/rooms" /><Section className="scroll-mt-40">
      <h1 className="text-h2sm text-fg">Book a room</h1>
      <p className="mb-6 mt-2 text-[22px] font-semibold text-fg">{formatEventDate(day)}</p>
      <DayNav base="/member/rooms" day={day} min={now} max={max} />
      <div className="mt-10">
        <RoomPicker
          key={day}
          rooms={ROOM_IDS.map((id) => ({ id, name: roomOf(id).name, capacity: roomOf(id).capacity, photo: roomOf(id).photos[0]!, rate: price(id, 0, plan, 0, rules).rate, counts: rules.counts.includes(id) }))}
          taken={taken} from={from} to={to} now={Date.now()} freeLeft={left} action={bookRoom} bill={bill}
        />
      </div>
    </Section></>
  );
}
