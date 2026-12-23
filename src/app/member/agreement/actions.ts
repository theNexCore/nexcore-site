'use server';

import { redirect } from 'next/navigation';
import { priceOf, start } from '@/lib/agreement';
import { requireMember } from '@/lib/member-auth';

export async function signMine() {
  const me = await requireMember();
  const p = await priceOf(me.id);
  const to = p.known ? await start(me.id, { cents: p.cents }) : null;
  redirect(to ?? '/member/agreement?call=1');
}
