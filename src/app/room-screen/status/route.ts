import { NextResponse } from 'next/server';
import { keepTablet, roomNow, tabletRoom } from '@/lib/staff/room-tablet';

export const dynamic = 'force-dynamic';

/** The wall tablets ask this every few seconds. */
export async function GET() {
  const headers = { 'Cache-Control': 'no-store' };
  try {
    const room = await tabletRoom();
    if (!room) return NextResponse.json({ off: true }, { status: 401, headers });
    await keepTablet();
    return NextResponse.json(await roomNow(room), { headers });
  } catch (e) {
    console.error('[room screen]', e instanceof Error ? e.message : e);
    return NextResponse.json({ error: true }, { status: 503, headers });
  }
}
