import { NextResponse } from 'next/server';
import { applyEvent, signedBy } from '@/lib/square';

export const maxDuration = 30;

/** Square calls this when a payment, invoice, refund or deposit changes. */
export async function POST(req: Request) {
  const body = await req.text();
  const account = signedBy(`https://${req.headers.get('host')}/api/square/webhook`, body, req.headers.get('x-square-hmacsha256-signature') ?? '');
  if (!account) return NextResponse.json({ ok: false }, { status: 401 });
  try {
    const e = JSON.parse(body) as { type?: string; data?: { id?: string; object?: Parameters<typeof applyEvent>[2] } };
    const object = e.data?.object ?? {};
    if (e.type === 'invoice.deleted' && !object.invoice) object.invoice = { id: e.data?.id };
    await applyEvent(account, e.type ?? '', object);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('[square]', err instanceof Error ? err.message : err);
    // Square tries again later when it gets an error.
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
