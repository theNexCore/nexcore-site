'use server';

import { redirect } from 'next/navigation';
import { dealOf, priceOf, start } from '@/lib/agreement';
import { requireMember } from '@/lib/member-auth';

export async function signMine() {
  const me = await requireMember();
  const [p, deal] = await Promise.all([priceOf(me.id), dealOf(me.id)]);
  const to = p.known || deal ? await start(me.id, { cents: p.cents }) : null;
  redirect(to ?? '/member/agreement?call=1');
}
