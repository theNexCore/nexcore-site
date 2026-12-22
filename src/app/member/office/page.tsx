import { billWords } from '@/lib/auto-bill';
import { Section } from '@/components/Section';
import { DayNav, safeDay, shiftDay } from '@/components/DayNav';
import { MemberBar } from '@/components/member/MemberBar';
import { OfficeDayForm } from '@/components/member/OfficeDayForm';
import { formatEventDate } from '@/lib/events';
import { requireMember } from '@/lib/member-auth';
import { OFFICE_SETUP, officePrice, openOffices } from '@/lib/office-days';
import { MAX_DAYS } from '@/lib/rooms';
import { today } from '@/lib/ticker';
import { bookMyOffice } from '../actions';

export default async function MemberOffice({ searchParams }: { searchParams: Promise<{ day?: string }> }) {
  const me = await requireMember();
  const now = today();
  const max = shiftDay(now, MAX_DAYS - 1);
  const day = safeDay((await searchParams).day, now, now, max);
  const [open, cents, bill] = await Promise.all([openOffices(day), officePrice(me.id), billWords(me.plan === 'addon')]);
  return (
    <>
      <MemberBar at="/member/rooms" />
      <Section className="scroll-mt-40">
        <h1 className="text-h2sm text-fg">An office for the day</h1>
        {cents !== null && <p className="mt-3 text-[20px] text-fg">${cents / 100} for the day, {bill.words} {OFFICE_SETUP}</p>}
        <p className="mb-6 mt-6 text-[22px] font-semibold text-fg">{formatEventDate(day)}</p>
        <DayNav base="/member/office" day={day} min={now} max={max} />
        <div className="mt-10">{cents === null ? <p className="text-[19px]">Your membership isn&rsquo;t active. Please call us.</p> : open.length ? <OfficeDayForm key={day} day={day} cents={cents} auto={bill.auto} action={bookMyOffice} /> : <p className="text-[20px]">No offices are open that day. Try another one.</p>}</div>
      </Section>
    </>
  );
}
