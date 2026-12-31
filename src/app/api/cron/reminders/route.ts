import { timingSafeEqual } from 'node:crypto';
import { NextResponse } from 'next/server';
import { chaseAgreements } from '@/lib/agreement';
import { billExtras } from '@/lib/auto-bill';
import { runBilling } from '@/lib/billing';
import { sendCold } from '@/lib/cold';
import { crmToken } from '@/lib/crm';
import { isRunTime } from '@/lib/cron-times';
import { syncDoors, welcomeDoors } from '@/lib/door-access';
import { remindRooms } from '@/lib/reminders';
import { dbReady } from '@/lib/staff/db';

export const maxDuration = 300;
export const dynamic = 'force-dynamic';

/** Vercel calls this every half hour on the live site, with CRON_SECRET. It works at the times in lib/cron-times.ts. */
export async function GET(req: Request) {
  const want = Buffer.from(`Bearer ${process.env.CRON_SECRET ?? ''}`);
  const got = Buffer.from(req.headers.get('authorization') ?? '');
  if (!process.env.CRON_SECRET || want.length !== got.length || !timingSafeEqual(want, got)) return NextResponse.json({ ok: false }, { status: 401 });
  if (!isRunTime(Date.now())) return NextResponse.json({ ok: true, skipped: 'not a run time' });
  if (!dbReady()) return NextResponse.json({ ok: true, sent: 0 });
  // One failing doesn't stop the others.
  const [sent, billed, cold, charged, agreements] = await Promise.all([remindRooms(), billExtras(), crmToken().then(sendCold), runBilling(), chaseAgreements()].map((p) => p.catch((e: unknown) => { console.error('[cron]', e instanceof Error ? e.message : e); return null; })));
  // After billing, so someone who just paid is let back in right away.
  const doors = await syncDoors().catch((e: unknown) => { console.error('[doors]', e instanceof Error ? e.message : e); return null; });
  const passes = await welcomeDoors().catch((e: unknown) => { console.error('[pass]', e instanceof Error ? e.message : e); return null; });
  return NextResponse.json({ ok: true, passes, sent, billed, cold, charged, agreements, doors });
}
