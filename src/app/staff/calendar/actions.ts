'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { safeDay } from '@/components/DayNav';
import { addAppointment, isKind } from '@/lib/appointments';
import { emailLater, emailReady, mail } from '@/lib/email';
import { requireStaff } from '@/lib/staff/auth';
import { sql } from '@/lib/staff/db';

export type AddState = { error: string; ask?: boolean; at: number } | undefined;

const text = (f: FormData, k: string, max: number) => String(f.get(k) ?? '').trim().slice(0, max);
const idIn = (f: FormData, k: string) => (/^\d{1,9}$/.test(text(f, k, 10)) ? Number(f.get(k)) : null);
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

export async function addToCalendar(_: AddState, f: FormData): Promise<AddState> {
  const me = await requireStaff();
  const no = (error: string, ask = false) => ({ error, ask, at: Date.now() });
  const kind = f.get('kind');
  const day = safeDay(f.get('day'), '');
  const endDay = kind === 'event-center' ? safeDay(f.get('endDay'), day) : day;
  const start = text(f, 'start', 5);
  const end = text(f, 'end', 5);
  if (!isKind(kind) || !day || !TIME.test(start) || !TIME.test(end)) return no('Pick a day, a start and an end.');
  const memberId = idIn(f, 'member');
  const [m] = memberId ? await sql<{ id: number; name: string; email: string }>`SELECT id, name, email FROM member_accounts WHERE id = ${memberId}` : [];
  const name = m?.name ?? text(f, 'name', 120);
  const email = m?.email ?? text(f, 'email', 200).toLowerCase();
  if (!name) return no('Say who it’s for.');
  if (email && !z.string().email().safeParse(email).success) return no('Check their email address.');
  const from = idIn(f, 'from');
  const [s] = from ? await sql<{ id: number }>`SELECT id FROM submissions WHERE id = ${from}` : [];
  const r = await addAppointment({ kind, name, email, phone: text(f, 'phone', 40), note: text(f, 'note', 500), member: m?.id ?? null, submission: s?.id ?? null, day, start, endDay, end, staff: me.id, sure: f.get('sure') === 'on' });
  if (!r.ok) return no(r.error, r.ask);
  const at = (d: Date) => d.toLocaleString('en-US', { timeZone: 'America/Chicago', weekday: 'long', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  if (f.get('tell') === 'on' && email && emailReady()) {
    emailLater(mail.appointment(r.id, email, name, kind, day === endDay ? `${at(r.starts)} to ${r.ends.toLocaleTimeString('en-US', { timeZone: 'America/Chicago', hour: 'numeric', minute: '2-digit' })}` : `${at(r.starts)} to ${at(r.ends)}`));
    // The onboarding checklist's first step is this date and this email.
    if (kind === 'onboarding' && m) {
      const tick = JSON.stringify({ date: `On the calendar, ${new Date().toLocaleDateString('en-US', { timeZone: 'America/Chicago', month: 'short', day: 'numeric' })}` });
      await sql`INSERT INTO member_profiles (member_id, steps) VALUES (${m.id}, ${tick}::jsonb) ON CONFLICT (member_id) DO UPDATE SET steps = member_profiles.steps || excluded.steps`;
    }
  }
  revalidatePath('/staff', 'layout');
  redirect(`/staff/calendar?day=${day}&added=1`);
}

export async function cancelAppointment(f: FormData) {
  const me = await requireStaff();
  await sql`UPDATE appointments SET canceled_at = now(), canceled_by = ${me.id} WHERE id = ${idIn(f, 'id')} AND canceled_at IS NULL`;
  revalidatePath('/staff', 'layout');
}
