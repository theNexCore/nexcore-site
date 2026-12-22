import { timingSafeEqual } from 'node:crypto';
import { NextResponse } from 'next/server';
import { remindRooms } from '@/lib/reminders';
import { dbReady } from '@/lib/staff/db';

export const maxDuration = 60;
export const dynamic = 'force-dynamic';

/** Vercel calls this every 5 minutes on the live site, with CRON_SECRET. */
export async function GET(req: Request) {
  const want = Buffer.from(`Bearer ${process.env.CRON_SECRET ?? ''}`);
  const got = Buffer.from(req.headers.get('authorization') ?? '');
  if (!process.env.CRON_SECRET || want.length !== got.length || !timingSafeEqual(want, got)) return NextResponse.json({ ok: false }, { status: 401 });
  if (!dbReady()) return NextResponse.json({ ok: true, sent: 0 });
  return NextResponse.json({ ok: true, sent: await remindRooms() });
}
