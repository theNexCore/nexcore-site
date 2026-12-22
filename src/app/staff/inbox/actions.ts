'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requireStaff } from '@/lib/staff/auth';
import { sql } from '@/lib/staff/db';

export async function updateMessage(f: FormData) {
  const me = await requireStaff();
  const p = z.object({ id: z.coerce.number().int().positive().max(2_000_000_000), status: z.enum(['new', 'working', 'done']), note: z.string().trim().max(2000) })
    .parse({ id: f.get('id'), status: f.get('status'), note: String(f.get('note') ?? '') });
  await sql`UPDATE submissions SET status = ${p.status}, note = ${p.note}, handled_by = ${me.id} WHERE id = ${p.id}`;
  revalidatePath('/staff', 'layout');
}
