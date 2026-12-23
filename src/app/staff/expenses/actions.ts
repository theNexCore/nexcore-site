'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { categoryOf } from '@/data/expense-categories';
import { unsorted } from '@/lib/expenses';
import { requireOwner } from '@/lib/staff/auth';
import { sql } from '@/lib/staff/db';

const cat = z.string().refine((c) => Boolean(categoryOf(c)));

async function put(key: string, category: string, by: number) {
  if (key.startsWith('v:')) {
    const vendor = key.slice(2);
    await sql`INSERT INTO expense_rules (vendor, category, by) VALUES (${vendor}, ${category}, ${by}) ON CONFLICT (vendor) DO UPDATE SET category = excluded.category, by = excluded.by, at = now()`;
    await sql`UPDATE bank_lines SET category = ${category} WHERE vendor = ${vendor} AND category IS NULL`;
  } else {
    await sql`UPDATE bank_lines SET category = ${category} WHERE id = ${z.coerce.number().int().positive().parse(key.slice(3))} AND category IS NULL`;
  }
}

/** Sorts one store's pile. The next ones from that store go the same place by themselves. */
export async function sortPile(f: FormData) {
  const me = await requireOwner();
  const c = cat.safeParse(f.get('category'));
  const key = z.string().regex(/^(v:.+|id:\d+)$/).max(200).parse(f.get('key'));
  if (c.success) await put(key, c.data, me.id);
  revalidatePath('/staff', 'layout');
}

/** Says yes to every guess on the page. */
export async function agreeAll() {
  const me = await requireOwner();
  for (const p of await unsorted()) if (p.guess) await put(p.key, p.guess, me.id);
  revalidatePath('/staff', 'layout');
}

/** Moves one line only, or puts it back to be sorted. */
export async function moveLine(f: FormData) {
  await requireOwner();
  const id = z.coerce.number().int().positive().parse(f.get('id'));
  const c = cat.safeParse(f.get('category'));
  await sql`UPDATE bank_lines SET category = ${c.success ? c.data : null} WHERE id = ${id}`;
  revalidatePath('/staff', 'layout');
}
