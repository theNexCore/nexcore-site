import { redirect } from 'next/navigation';
import type { NextRequest } from 'next/server';
import { startSession } from '@/lib/staff/auth';
import { googleEmail, googleReady } from '@/lib/staff/google';
import { sql } from '@/lib/staff/db';

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  if (!googleReady()) redirect('/staff/login');
  const email = await googleEmail(q.get('code') ?? '', q.get('state') ?? '').catch(() => null);
  if (!email) redirect('/staff/login?no=google');
  const [s] = await sql<{ id: number }>`SELECT id FROM staff WHERE lower(email) = ${email} AND active`;
  if (!s) redirect('/staff/login?no=list');
  await startSession(s.id);
  redirect('/staff');
}
