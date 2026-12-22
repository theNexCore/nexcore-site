import { Section } from '@/components/Section';
import { ButtonLink } from '@/components/Button';
import { site } from '@/data/site';
import { requireMember } from '@/lib/member-auth';
import { usd } from '@/lib/money';
import { getRules, PLANS, roomName, usedMinutes } from '@/lib/rooms';
import { sql } from '@/lib/staff/db';
import { memberLogout } from './actions';

const hours = (m: number) => `${m / 60} ${m === 60 ? 'hour' : 'hours'}`;

export default async function MemberHome({ searchParams }: { searchParams: Promise<{ booked?: string }> }) {
  const me = await requireMember();
  const booked = (await searchParams).booked === '1';
  const [rules, used, bookings, [extra]] = await Promise.all([
    getRules(),
    usedMinutes(me.id, new Date()),
    sql<{ id: number; room: string; title: string; day: string; a: string; b: string; charge: number; billing: string }>`
      SELECT id, room, title, to_char(starts AT TIME ZONE 'America/Chicago', 'FMDay, FMMonth FMDD') AS day, to_char(starts AT TIME ZONE 'America/Chicago', 'FMHH12:MI AM') AS a, to_char(ends AT TIME ZONE 'America/Chicago', 'FMHH12:MI AM') AS b, charge, billing
      FROM room_bookings WHERE member_id = ${me.id} AND canceled_at IS NULL AND ends > now() ORDER BY starts`,
    sql<{ min: number; owed: number }>`
      SELECT coalesce(sum(extract(epoch FROM ends - starts) / 60), 0)::int AS min, coalesce(sum(charge) FILTER (WHERE billing = 'owed'), 0)::int AS owed FROM room_bookings
      WHERE member_id = ${me.id} AND canceled_at IS NULL AND date_trunc('month', starts AT TIME ZONE 'America/Chicago') = date_trunc('month', now() AT TIME ZONE 'America/Chicago')`,
  ]);
  const plan = rules.plans[me.plan];
  const left = Math.max(0, plan.hours * 60 - used);
  const month = new Date().toLocaleDateString('en-US', { month: 'long', timeZone: 'America/Chicago' });
  return (
    <Section className="scroll-mt-40">
      {booked && <p role="status" className="mb-8 border-l-[5px] border-navy pl-4 text-[21px] font-semibold text-fg">Your room is booked.</p>}
      <div className="flex flex-wrap items-start justify-between gap-6">
        <div><h1 className="text-h2sm text-fg">Hi, {me.name.split(' ')[0]}</h1><p className="mt-2 text-[19px]">{[PLANS[me.plan], me.company].filter(Boolean).join(', ')}</p></div>
        <ButtonLink href="/member/rooms" variant="red" size="lg" className="w-full sm:w-auto">Book a room</ButtonLink>
      </div>
      <dl className="mt-10 grid gap-8 border-y border-line py-8 sm:grid-cols-3">
        {plan.hours > 0 && <div><dt className="text-[17px]">Free room time left in {month}</dt><dd className="mt-1 font-sora text-[40px] font-semibold leading-tight text-fg">{hours(left)}</dd><dd className="text-[17px]">of {hours(plan.hours * 60)}</dd></div>}
        <div><dt className="text-[17px]">Booked in {month}</dt><dd className="mt-1 font-sora text-[40px] font-semibold leading-tight text-fg">{hours(extra!.min)}</dd></div>
        <div><dt className="text-[17px]">Extra room charges in {month}</dt><dd className="mt-1 font-sora text-[40px] font-semibold leading-tight text-fg">{usd(extra!.owed)}</dd></div>
      </dl>
      <h2 className="mt-12 text-h2xs text-fg">Your bookings</h2>
      {bookings.length === 0 ? <p className="mt-4 text-[19px]">Nothing coming up.</p> : (
        <ul className="mt-4 divide-y divide-line border-y border-line">
          {bookings.map((b) => (
            <li key={b.id} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 py-5">
              <div className="min-w-0"><p className="text-[21px] font-semibold text-fg">{roomName(b.room)}</p><p className="break-words text-[18px]">{b.day}, {b.a} to {b.b}{b.title && `. ${b.title}`}</p></div>
              {b.charge > 0 && b.billing !== 'waived' && <p className="text-[18px] font-semibold text-fg">{usd(b.charge)}</p>}
            </li>
          ))}
        </ul>
      )}
      <p className="mt-6 text-[18px]">Need to change or cancel one? Call <a href={`tel:${site.phones[0].tel}`} className="font-semibold text-link underline underline-offset-4">{site.phones[0].number}</a>.</p>
      <form action={memberLogout} className="mt-10"><button type="submit" className="min-h-[48px] text-[17px] font-semibold text-fg underline underline-offset-4">Sign out</button></form>
    </Section>
  );
}
