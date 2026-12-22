import Link from 'next/link';
import { Section } from '@/components/Section';
import { ButtonLink } from '@/components/Button';
import { DayNav, safeDay } from '@/components/DayNav';
import { OfficeDayForm } from '@/components/member/OfficeDayForm';
import { field, label } from '@/components/staff/styles';
import { officeDay } from '@/data/coworking';
import { bookingWindow } from '@/lib/booking-rules';
import { formatEventDate } from '@/lib/events';
import { guestDay, OFFICE_SETUP, openOffices } from '@/lib/office-days';
import { HOLD_MINUTES } from '@/lib/rooms';
import { buildMetadata } from '@/lib/seo';
import { canTakePayment } from '@/lib/square';
import { dbReady } from '@/lib/staff/db';
import { today } from '@/lib/ticker';
import { guestOffice } from './actions';

export const metadata = buildMetadata({ title: 'Private Office for the Day', description: `Rent a private office for the day at NexCore in South St. Louis County. $${officeDay.rate} a day, or $${officeDay.member} for coworking members.`, path: '/coworking/office-day' });
export const dynamic = 'force-dynamic';

export default async function OfficeDay({ searchParams }: { searchParams: Promise<{ day?: string }> }) {
  const now = today();
  const { max } = bookingWindow();
  const day = safeDay((await searchParams).day, now, now, max);
  const ready = dbReady();
  const closed = guestDay(day);
  const [open, pay] = ready ? await Promise.all([openOffices(day), canTakePayment()]) : [[], false];
  return (
    <Section className="scroll-mt-40">
      <h1 className="text-h2sm text-fg">An office for the day</h1>
      <p className="mt-3 max-w-[60ch] text-[20px] text-fg">${officeDay.rate} for the day. Coworking members pay ${officeDay.member}. <Link href="/member/office" className="font-semibold text-link underline underline-offset-4">Sign in for the member price</Link>.</p>
      <p className="mt-3 max-w-[60ch] text-[20px] text-fg">{OFFICE_SETUP}</p>
      {!pay ? (
        <div className="mt-8"><p className="mb-6 border-l-[5px] border-red pl-4 text-[20px] font-semibold text-fg">Online booking isn&rsquo;t open yet. Send us a request and we&rsquo;ll confirm your day.</p><ButtonLink href="/coworking/rooms#request" size="lg">Request an office</ButtonLink></div>
      ) : (
        <>
          <p className="mb-6 mt-8 text-[24px] font-semibold text-fg">{formatEventDate(day)}</p>
          <DayNav base="/coworking/office-day" day={day} min={now} max={max} />
          <div className="mt-10">
            {closed ? <p className="text-[20px]">{closed}</p> : open.length === 0 ? <p className="text-[20px]">No offices are open that day. Try another one.</p> : (
              <OfficeDayForm key={day} day={day} cents={officeDay.rate * 100} pay action={guestOffice}>
                <label className={label}>Your name<input name="name" required maxLength={120} autoComplete="name" className={field} /></label>
                <label className={label}>Email<input name="email" type="email" required maxLength={160} autoComplete="email" className={field} /></label>
                <label className={label}>Phone<input name="phone" type="tel" required maxLength={40} autoComplete="tel" className={field} /></label>
                <p className="text-[17px] sm:col-span-2">Next is a secure Square page. We hold your day for {HOLD_MINUTES} minutes while you pay.</p>
              </OfficeDayForm>
            )}
          </div>
        </>
      )}
    </Section>
  );
}
