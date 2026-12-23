'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { DEFAULT_RULES, PLANS, type PlanId } from '@/lib/rooms';
import { requireOwner } from '@/lib/staff/auth';
import { sql, withLock } from '@/lib/staff/db';

export type PlanState = { error?: string; ok?: string } | undefined;

export async function saveMembership(_: PlanState, f: FormData): Promise<PlanState> {
  const me = await requireOwner();
  const id = z.enum(Object.keys(PLANS) as [PlanId, ...PlanId[]]).parse(f.get('plan'));
  const raw = String(f.get('price') ?? '').replace(/[$,\s]/g, '');
  const price = raw === '' ? null : Number(raw);
  const hours = Number(f.get('hours'));
  if (price !== null && !(price >= 0 && price <= 100_000)) return { error: 'Put in a price, like 199, or leave it empty.' };
  if (!(hours >= 0 && hours <= 200 && Number.isInteger(hours * 2))) return { error: 'Put in the free hours, like 6.' };
  const includes = String(f.get('includes') ?? '').split('\n').map((x) => x.trim().slice(0, 200)).filter(Boolean).slice(0, 60);
  const info = { price: price === null ? null : Math.round(price * 100), access: f.get('access') === 'on', includes };
  const rule = { hours, memberRate: f.get('rate') === 'on' };
  await withLock('memberships', async (tx) => {
    await tx`INSERT INTO settings (key, value, updated_by) VALUES ('memberships', ${JSON.stringify({ [id]: info })}::jsonb, ${me.id}) ON CONFLICT (key) DO UPDATE SET value = settings.value || excluded.value, updated_by = excluded.updated_by, updated_at = now()`;
    const [r] = await tx<{ value: typeof DEFAULT_RULES }>`SELECT value FROM settings WHERE key = 'rooms'`;
    const rules = { counts: r?.value.counts ?? DEFAULT_RULES.counts, plans: { ...DEFAULT_RULES.plans, ...r?.value.plans, [id]: rule } };
    await tx`INSERT INTO settings (key, value, updated_by) VALUES ('rooms', ${JSON.stringify(rules)}::jsonb, ${me.id}) ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_by = excluded.updated_by, updated_at = now()`;
  });
  revalidatePath('/staff', 'layout');
  revalidatePath('/member', 'layout');
  revalidatePath('/coworking/memberships');
  return { ok: 'Saved. Members see it now.' };
}

export async function setFounding(f: FormData) {
  const me = await requireOwner();
  const left = z.coerce.number().int().min(0).max(100).parse(f.get('left'));
  await sql`INSERT INTO settings (key, value, updated_by) VALUES ('founding', ${JSON.stringify({ left })}::jsonb, ${me.id}) ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_by = excluded.updated_by, updated_at = now()`;
  revalidatePath('/staff', 'layout');
  revalidatePath('/coworking/memberships');
}
