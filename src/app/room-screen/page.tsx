import type { Metadata } from 'next';
import { ButtonLink } from '@/components/Button';
import { RoomTablet } from '@/components/rooms/RoomTablet';
import { roomOf } from '@/lib/rooms';
import { roomNow, tabletRoom } from '@/lib/staff/room-tablet';

export const metadata: Metadata = { title: 'Room screen', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

export default async function RoomScreen() {
  const room = await tabletRoom();
  if (!room)
    return (
      <div className="on-light mx-auto max-w-[560px] px-6 py-24 text-center">
        <h1 className="text-h2sm text-fg">Room screen</h1>
        <p className="mb-8 mt-4 text-[19px]">This device isn&rsquo;t set up as a room tablet. Sign in as staff, open Rooms, and turn it on there.</p>
        <ButtonLink href="/staff/rooms" size="lg">Staff sign in</ButtonLink>
      </div>
    );
  return <RoomTablet name={roomOf(room).name} capacity={roomOf(room).capacity} first={await roomNow(room)} />;
}
