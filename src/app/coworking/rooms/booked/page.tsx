import type { Metadata } from 'next';
import { Section } from '@/components/Section';
import { ButtonLink } from '@/components/Button';
import { formattedAddress, site } from '@/data/site';
import { usd } from '@/lib/money';
import { OFFICE_DAY, OFFICE_SETUP } from '@/lib/office-days';
import { confirmGuest } from '@/lib/room-guests';
import { isPass, ROOM_IDS, roomName } from '@/lib/rooms';
import { hashToken } from '@/lib/staff/auth';
import { dbReady, sql } from '@/lib/staff/db';

export const metadata: Metadata = { title: 'Your room', robots: { index: false, follow: false }, referrer: 'no-referrer' };
export const dynamic = 'force-dynamic';

export default async function Booked({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  const { t } = await searchParams;
  const [b] = typeof t === 'string' && t && dbReady()
    ? await sql<{ room: string; day: string; a: string; b: string; charge: number; order_id: string | null; office: boolean }>`
        SELECT room, to_char(starts AT TIME ZONE 'America/Chicago', 'FMDay, FMMonth FMDD') AS day, to_char(starts AT TIME ZONE 'America/Chicago', 'FMHH12:MI AM') AS a, to_char(booked_until AT TIME ZONE 'America/Chicago', 'FMHH12:MI AM') AS b, charge, order_id, NOT room = ANY(${[...ROOM_IDS]}) AS office
        FROM room_bookings WHERE token_hash = ${hashToken(t)}`
    : [];
  const pass = Boolean(b && isPass(b.room));
  const state = b?.order_id ? await confirmGuest(b.order_id).catch(() => 'waiting' as const) : null;
  const call = <a href={`tel:${site.phones[0].tel}`} className="font-semibold text-link underline underline-offset-4">{site.phones[0].number}</a>;
  return (
    <Section innerClassName="!max-w-[760px]">
      {!b || !state ? <><h1 className="text-h2sm text-fg">We couldn&rsquo;t find that booking</h1><p className="mt-4 text-[19px]">Call us at {call} and we&rsquo;ll sort it out.</p></>
        : state === 'paid' ? (
          <><h1 className="text-h2sm text-fg">{pass ? 'Your day pass is ready' : b.office ? 'Your office is booked' : 'Your room is booked'}</h1>
            <p className="mt-5 text-[24px] font-semibold leading-snug text-fg">{b.office && !pass ? OFFICE_DAY : roomName(b.room)}<br />{b.day}, {b.office ? 'all day' : `${b.a} to ${b.b}`}</p>
            <p className="mt-4 text-[19px]">Paid {usd(b.charge)}. Square emails your receipt.</p>
            {b.office && !pass && <p className="mt-4 text-[19px]">{OFFICE_SETUP}</p>}
            <p className="mt-4 text-[19px]">{formattedAddress}. Check in on the tablet at the front door.</p>
            <p className="mt-4 text-[19px]">Need to change something? Call {call}. Take a screenshot of this page to keep it handy.</p></>
        ) : state === 'refund' ? (
          <><h1 className="text-h2sm text-fg">That time was taken</h1><p className="mt-4 text-[19px]">Your payment came in after your hold ran out, and someone else booked it. We owe you {usd(b.charge)}. Call {call} to get it back or pick another time.</p></>
        ) : (
          <><h1 className="text-h2sm text-fg">We&rsquo;re waiting on your payment</h1><p className="mb-6 mt-4 text-[19px]">If you just paid, reload this page in a few seconds. If you didn&rsquo;t finish, start again.</p><ButtonLink href={pass ? '/coworking/memberships#day-pass' : b.office ? '/coworking/office-day' : '/coworking/rooms/book'} size="lg">Start again</ButtonLink></>
        )}
    </Section>
  );
}
