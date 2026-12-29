import Link from 'next/link';
import { HowTo } from '@/components/member/HowTo';
import { MemberBar } from '@/components/member/MemberBar';
import { Reminders } from '@/components/member/Reminders';
import { Section } from '@/components/Section';
import { ButtonLink } from '@/components/Button';
import { site } from '@/data/site';
import { formatEventDate } from '@/lib/events';
import { getEvents } from '@/lib/events-server';
import { approved, signedBy } from '@/lib/agreement';
import { isSuspended, SUSPENDED } from '@/lib/billing';
import { requireMember } from '@/lib/member-auth';
import { usd } from '@/lib/money';
import { OFFICE_DAY, OFFICE_SETUP } from '@/lib/office-days';
import { getProfile, missing } from '@/lib/profiles';
import { getRules, PLANS, poolOf, ROOM_IDS, roomName, usedMinutes } from '@/lib/rooms';
import { sql } from '@/lib/staff/db';
import { leaveNow, memberLogout } from './actions';

/** "5 hours 20 min" */
const hours = (m: number) => {
  const h = Math.floor(m / 60);
  const r = m % 60;
  return [h || !r ? `${h} ${h === 1 ? 'hour' : 'hours'}` : '', r ? `${r} min` : ''].filter(Boolean).join(' ');
};

export default async function MemberHome({ searchParams }: { searchParams: Promise<{ booked?: string; left?: string }> }) {
  const me = await requireMember();
  const q = await searchParams;
  const booked = q.booked === '1' || q.booked === 'office';
  const left5 = /^\d{1,3}$/.test(q.left ?? '') ? Number(q.left) : null;
  const [pool, profile, paused, deal, signed] = await Promise.all([poolOf(me.id), getProfile(me.id), isSuspended(me.id), approved(), signedBy(me.id)]);
  const need = missing(profile, me.plan);
  const next = (await getEvents()).upcoming.slice(0, 3);
  const [rules, used, bookings, [extra]] = await Promise.all([
    getRules(),
    usedMinutes(pool?.owner ?? me.id, new Date()),
    sql<{ id: number; room: string; title: string; day: string; a: string; b: string; charge: number; billing: string; on_now: boolean; all_day: boolean }>`
      SELECT id, room, title, to_char(starts AT TIME ZONE 'America/Chicago', 'FMDay, FMMonth FMDD') AS day, to_char(starts AT TIME ZONE 'America/Chicago', 'FMHH12:MI AM') AS a, to_char(ends AT TIME ZONE 'America/Chicago', 'FMHH12:MI AM') AS b, charge, billing, starts <= now() AND left_at IS NULL AND room = ANY(${[...ROOM_IDS]}) AS on_now, NOT room = ANY(${[...ROOM_IDS]}) AS all_day
      FROM room_bookings WHERE member_id = ${me.id} AND canceled_at IS NULL AND ends > now() ORDER BY starts`,
    sql<{ min: number; owed: number }>`
      SELECT coalesce(sum(extract(epoch FROM ends - starts) / 60) FILTER (WHERE room = ANY(${[...ROOM_IDS]})), 0)::int AS min, coalesce(sum(charge) FILTER (WHERE billing = 'owed'), 0)::int AS owed FROM room_bookings
      WHERE member_id = ${me.id} AND canceled_at IS NULL AND date_trunc('month', starts AT TIME ZONE 'America/Chicago') = date_trunc('month', now() AT TIME ZONE 'America/Chicago')`,
  ]);
  const plan = rules.plans[pool?.plan ?? me.plan];
  const left = Math.max(0, plan.hours * 60 - used);
  const month = new Date().toLocaleDateString('en-US', { month: 'long', timeZone: 'America/Chicago' });
  return (
    <><MemberBar at="/member" /><Section className="scroll-mt-40">
      {paused && <p role="status" className="mb-10 rounded-card bg-red p-6 text-[21px] font-semibold leading-snug text-white sm:p-8">{SUSPENDED}</p>}
      {deal && me.plan !== 'staff' && !signed.some((a) => a.version === deal.version) && <div className="mb-10 rounded-card bg-navy p-6 text-white sm:p-8"><p className="text-[24px] font-semibold leading-snug">You have an agreement to read and sign</p><Link href="/member/agreement" className="mt-5 inline-flex min-h-[56px] w-full items-center justify-center rounded-pill bg-white px-8 text-[19px] font-semibold text-navy sm:w-auto">Read and sign it</Link></div>}
      {booked && <p role="status" className="mb-8 border-l-[5px] border-navy pl-4 text-[21px] font-semibold text-fg">{q.booked === 'office' ? `Your office is booked. ${OFFICE_SETUP}` : 'Your room is booked.'}</p>}
      {left5 !== null && <p role="status" className="mb-8 border-l-[5px] border-navy pl-4 text-[21px] font-semibold text-fg">You&rsquo;re checked out. We counted {hours(left5)}.</p>}
      {bookings.filter((b) => b.on_now).map((b) => (
        <div key={b.id} className="mb-10 rounded-card bg-navy p-6 text-white sm:p-8">
          <p className="text-[24px] font-semibold leading-snug">You have {roomName(b.room)} until {b.b}</p>
          <p className="mt-2 text-[18px]">Leaving early? Check out and you only use the time you were here, rounded up to 5 minutes.</p>
          <form action={leaveNow} className="mt-5"><input type="hidden" name="id" value={b.id} /><button type="submit" className="min-h-[56px] w-full rounded-pill bg-white px-8 text-[19px] font-semibold text-navy sm:w-auto">I&rsquo;m leaving now</button></form>
        </div>
      ))}
      {need.length > 0 && (
        <div className="mb-10 rounded-card bg-red p-6 text-white sm:p-8">
          <p className="text-[24px] font-semibold leading-snug">Hey, we&rsquo;re missing {need[0]}{need.length > 1 && ` and ${need.length - 1} more ${need.length === 2 ? 'thing' : 'things'}`}</p>
          {need.length > 1 && <p className="mt-2 text-[18px]">Also {need.slice(1).join(', ')}.</p>}
          <Link href="/member/profile" className="mt-5 inline-flex min-h-[56px] w-full items-center justify-center rounded-pill bg-white px-8 text-[19px] font-semibold text-navy sm:w-auto">Finish my profile</Link>
        </div>
      )}
      <div className="flex flex-wrap items-start justify-between gap-6">
        <div><h1 className="text-h2sm text-fg">Hi, {me.name.split(' ')[0]}</h1><p className="mt-2 text-[19px]">{[PLANS[me.plan], me.company].filter(Boolean).join(', ')}</p></div>
        <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row"><ButtonLink href="/member/rooms" variant="red" size="lg">Book a room</ButtonLink><ButtonLink href="/member/office" variant="ghost" size="lg">Get an office for the day</ButtonLink></div>
      </div>
      <dl className="mt-10 grid gap-8 border-y border-line py-8 sm:grid-cols-3">
        {plan.hours > 0 && <div><dt className="text-[17px]">Free room time left in {month}</dt><dd className="mt-1 font-sora text-[40px] font-semibold leading-tight text-fg">{hours(left)}</dd><dd className="text-[17px]">of {hours(plan.hours * 60)}{me.plan === 'addon' ? ', shared with your main member' : ''}. Unused time doesn&rsquo;t carry over.</dd></div>}
        <div><dt className="text-[17px]">Booked in {month}</dt><dd className="mt-1 font-sora text-[40px] font-semibold leading-tight text-fg">{hours(extra!.min)}</dd></div>
        <div><dt className="text-[17px]">Extra room charges in {month}</dt><dd className="mt-1 font-sora text-[40px] font-semibold leading-tight text-fg">{usd(extra!.owed)}</dd></div>
      </dl>
      <h2 className="mt-12 text-h2xs text-fg">Your bookings</h2>
      {bookings.length === 0 ? <p className="mt-4 text-[19px]">Nothing coming up.</p> : (
        <ul className="mt-4 divide-y divide-line border-y border-line">
          {bookings.map((b) => (
            <li key={b.id} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 py-5">
              <div className="min-w-0"><p className="text-[21px] font-semibold text-fg">{b.all_day ? OFFICE_DAY : roomName(b.room)}</p><p className="break-words text-[18px]">{b.day}, {b.all_day ? 'all day' : `${b.a} to ${b.b}`}{b.title && `. ${b.title}`}</p></div>
              {b.charge > 0 && b.billing !== 'waived' && <p className="text-[18px] font-semibold text-fg">{usd(b.charge)}</p>}
            </li>
          ))}
        </ul>
      )}
      <p className="mt-6 text-[18px]">Need to change or cancel one? Call <a href={`tel:${site.phones[0].tel}`} className="font-semibold text-link underline underline-offset-4">{site.phones[0].number}</a>.</p>
      {next.length > 0 && (
        <><h2 className="mt-12 text-h2xs text-fg">Coming up at NexCore</h2>
          <ul className="mt-4 divide-y divide-line border-y border-line">{next.map((e) => <li key={e.slug}><Link href={`/events/${e.slug}`} className="block py-5"><strong className="block break-words text-[21px] text-fg">{e.title}</strong><span className="text-[18px]">{formatEventDate(e.startTS)}, {e.timeRange}</span></Link></li>)}</ul></>
      )}
      <HowTo />
      <Reminders />
      <form action={memberLogout} className="mt-4"><button type="submit" className="min-h-[48px] text-[17px] font-semibold text-fg underline underline-offset-4">Sign out</button></form>
    </Section></>
  );
}
