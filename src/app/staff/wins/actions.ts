'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requireStaff } from '@/lib/staff/auth';
import { sql } from '@/lib/staff/db';

export async function decide(f: FormData) {
  const me = await requireStaff();
  const p = z.object({ id: z.coerce.number().int().positive().max(2_000_000_000), to: z.enum(['shown', 'no']) }).parse({ id: f.get('id'), to: f.get('to') });
  await sql`UPDATE member_posts SET status = ${p.to}, decided_by = ${me.id} WHERE id = ${p.id}`;
  revalidatePath('/staff', 'layout');
  revalidatePath('/member', 'layout');
}
