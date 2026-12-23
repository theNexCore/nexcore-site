'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { approve, start } from '@/lib/agreement';
import { requireOwner, requireStaff } from '@/lib/staff/auth';

export async function approveAgreement() {
  await approve(await requireOwner());
  revalidatePath('/staff', 'layout');
  revalidatePath('/member', 'layout');
}

export type OpenState = { error?: string } | undefined;
/** Opens it on this tablet, for the member sitting with us. */
export async function openAgreement(_: OpenState, f: FormData): Promise<OpenState> {
  const me = await requireStaff();
  const id = z.coerce.number().int().positive().max(2_000_000_000).parse(f.get('id'));
  const comped = f.get('comped') === 'on';
  const price = Number(String(f.get('price') ?? '').replace(/[$,\s]/g, '') || NaN);
  if (!comped && !(price > 0 && price <= 100_000)) return { error: 'Put in what they pay a month, or check comped.' };
  const to = await start(id, { cents: comped ? null : Math.round(price * 100), office: String(f.get('office') ?? '').trim().slice(0, 80), staff: me.id });
  if (!to) return { error: 'An owner has to approve the agreement first, under Agreement.' };
  redirect(to);
}
