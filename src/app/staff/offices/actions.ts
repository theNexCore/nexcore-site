'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { offices } from '@/data/coworking';
import { requireStaff } from '@/lib/staff/auth';
import { sql } from '@/lib/staff/db';

export type OfficeState = { error?: string; ok?: string } | undefined;

export async function saveOffice(_: OfficeState, f: FormData): Promise<OfficeState> {
  const me = await requireStaff();
  const p = z.object({
    id: z.string().refine((v) => offices.some((o) => o.id === v)),
    available: z.enum(['yes', 'rented', 'comped', 'occupied']),
    price: z.coerce.number({ invalid_type_error: 'Use a whole dollar amount.' }).int('Use a whole dollar amount.').min(1, 'Add a price.').max(20_000),
    tenant: z.string().trim().max(120),
  }).safeParse(Object.fromEntries(['id', 'available', 'price', 'tenant'].map((k) => [k, f.get(k) ?? ''])));
  if (!p.success) return { error: p.error.issues[0]!.message };
  const d = p.data;
  await sql`INSERT INTO office_status (id, available, kind, price, tenant, updated_by) VALUES (${d.id}, ${d.available === 'yes'}, ${d.available === 'yes' ? 'occupied' : d.available}, ${d.price}, ${d.available === 'yes' ? '' : d.tenant}, ${me.id})
            ON CONFLICT (id) DO UPDATE SET available = excluded.available, kind = excluded.kind, price = excluded.price, tenant = excluded.tenant, updated_by = excluded.updated_by, updated_at = now()`;
  for (const path of ['/', '/coworking', '/coworking/offices', '/staff/offices']) revalidatePath(path);
  revalidatePath('/coworking/offices/[slug]', 'page');
  return { ok: d.available === 'yes' ? 'Saved. The website shows it as available.' : 'Saved. The website shows it as occupied.' };
}
