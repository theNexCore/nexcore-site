'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { endSession, requireStaff } from '@/lib/staff/auth';
import { sql } from '@/lib/staff/db';
import { startKiosk } from '@/lib/staff/kiosk';

export async function useAsTablet(f: FormData) {
  const me = await requireStaff();
  await startKiosk(String(f.get('label') ?? '').trim().slice(0, 60) || 'Front door', me.id);
  // The public will be holding this device, so staff are signed out of it.
  await endSession();
  redirect('/checkin');
}

export async function turnOffTablet(f: FormData) {
  await requireStaff();
  const id = z.coerce.number().int().positive().max(2_000_000_000).parse(f.get('id'));
  await sql`DELETE FROM kiosks WHERE id = ${id} AND room IS NULL`;
  revalidatePath('/staff/door');
}
