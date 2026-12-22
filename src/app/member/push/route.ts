import { NextResponse } from 'next/server';
import { currentMember } from '@/lib/member-auth';
import { pushAddress, pushKey } from '@/lib/push';
import { sql } from '@/lib/staff/db';

const no = (status: number) => NextResponse.json({ ok: false }, { status });

export async function GET() {
  return (await currentMember()) ? NextResponse.json({ key: await pushKey() }) : no(401);
}

export async function POST(req: Request) {
  const me = await currentMember();
  if (!me) return no(401);
  if (!(req.headers.get('content-type') ?? '').includes('application/json')) return no(415);
  const b = (await req.json().catch(() => null)) as { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown }; off?: unknown } | null;
  const endpoint = pushAddress(b?.endpoint);
  if (!endpoint) return no(400);
  if (b?.off) {
    await sql`DELETE FROM member_push WHERE endpoint = ${endpoint} AND member_id = ${me.id}`;
    return NextResponse.json({ ok: true });
  }
  const p256dh = String(b?.keys?.p256dh ?? '');
  const auth = String(b?.keys?.auth ?? '');
  if (!/^[\w-]{80,100}=*$/.test(p256dh) || !/^[\w-]{20,30}=*$/.test(auth)) return no(400);
  await sql`INSERT INTO member_push (endpoint, member_id, p256dh, auth) VALUES (${endpoint}, ${me.id}, ${p256dh}, ${auth})
            ON CONFLICT (endpoint) DO UPDATE SET member_id = excluded.member_id, p256dh = excluded.p256dh, auth = excluded.auth`;
  // Ten phones is plenty; the oldest drop off.
  await sql`DELETE FROM member_push WHERE member_id = ${me.id} AND endpoint NOT IN (SELECT endpoint FROM member_push WHERE member_id = ${me.id} ORDER BY created_at DESC LIMIT 10)`;
  return NextResponse.json({ ok: true });
}
