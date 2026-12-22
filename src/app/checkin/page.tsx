import type { Metadata } from 'next';
import { ButtonLink } from '@/components/Button';
import { DoorTablet } from '@/components/checkin/DoorTablet';
import { getEvents, nowLocal } from '@/lib/events-server';
import { getMembers } from '@/lib/members-server';
import { isKiosk } from '@/lib/staff/kiosk';

export const metadata: Metadata = { title: 'Check in', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

export default async function CheckInPage() {
  if (!(await isKiosk()))
    return (
      <div className="on-light mx-auto max-w-[560px] px-6 py-24 text-center">
        <h1 className="text-h2sm text-fg">Front-door check-in</h1>
        <p className="mb-8 mt-4 text-[19px]">This device isn&rsquo;t set up as the front-door tablet. Sign in as staff, open Front door, and turn it on there.</p>
        <ButtonLink href="/staff/door" size="lg">Staff sign in</ButtonLink>
      </div>
    );
  const [{ members }, { all }] = await Promise.all([getMembers(), getEvents()]);
  const now = nowLocal();
  const events = all
    .filter((e) => e.date === now.slice(0, 10) && e.endTS > now && e.locationType !== 'online' && e.locationType !== 'offsite')
    .sort((a, b) => a.startTS.localeCompare(b.startTS))
    .map((e) => ({ slug: e.slug, title: e.title, time: e.timeRange }));
  return <DoorTablet events={events} members={members.map((m) => ({ slug: m.slug, name: m.contactName || m.business, business: m.business, photo: m.photo?.src ?? null }))} />;
}
