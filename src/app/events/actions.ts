'use server';

import { headers } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { getEventBySlug } from '@/lib/events-server';
import { emailLater, mail } from '@/lib/email';
import { formatEventDate } from '@/lib/events';
import { baseFields, botCheck, fieldErrors, type FormState } from '@/lib/forms';
import { saveSubmission } from '@/lib/submissions';
import { check, clientIp } from '@/lib/rate-limit';
import { addRegistration } from '@/lib/registrations';

const schema = z.object({
  ...baseFields,
  slug: z.string().min(1).max(160),
  name: z.string().trim().min(2, 'Your name is required.').max(120),
  email: z.string().trim().email('Enter a valid email address.').max(160),
  phone: z.string().trim().max(40).default(''),
  company: z.string().trim().max(120).default(''),
  guests: z.coerce.number().int().min(0).max(9).default(0),
  smsConsent: z.unknown().transform((v) => v === 'true'),
});

export async function registerForEvent(_: FormState, form: FormData): Promise<FormState> {
  const raw = Object.fromEntries(form);
  const limited = check(`register:${clientIp(await headers())}`, { limit: 12, windowMs: 10 * 60 * 1000 });
  if (!limited.ok) return { status: 'error', message: 'That’s a lot of registrations at once. Wait a few minutes, then try again.' };
  const bot = botCheck(raw);
  if (bot) return bot === 'Rejected.' ? { status: 'success' } : { status: 'error', message: bot };
  const p = schema.safeParse(raw);
  if (!p.success) return { status: 'error', message: 'Please check the highlighted fields.', errors: fieldErrors(p.error) };
  const d = p.data;

  const event = await getEventBySlug(d.slug);
  if (!event || !event.register || event.isPast) return { status: 'error', message: 'Registration for this date is closed.' };

  let result;
  try {
    result = await addRegistration(event, { ...d, source: 'website' });
  } catch (e) {
    console.error('[register]', e instanceof Error ? e.message : e);
    return { status: 'error', message: 'Something went wrong on our end. Please try again, or call us.' };
  }
  if (result.status === 'full') return { status: 'error', message: 'There isn’t enough room left on this date for your group.' };
  if (result.status === 'already') return { status: 'success', message: 'You’re already on the list for this one.' };

  // Same path as every other form: it shows in the staff inbox and the CRM gets the contact.
  // The registration is already saved, so a delivery problem doesn't turn anyone away.
  const sent = await saveSubmission(`Event registration: ${event.title}`, {
    form: 'Event registration',
    event: event.title,
    event_date: `${formatEventDate(event.startTS)}, ${event.timeRange}`,
    name: d.name, email: d.email, phone: d.phone, business: d.company, guests: d.guests,
    sms_consent: d.smsConsent ? 'Yes' : 'No',
  });
  if (!sent.ok) console.error('[register] registered, but not in the inbox:', sent.error);
  emailLater(mail.registered(`${event.slug}-${d.email.toLowerCase()}`, d.email, d.name, event.title, `${formatEventDate(event.startTS)}, ${event.timeRange}`, [event.locationName, event.locationAddress].filter(Boolean).join(', '), event.slug));
  if (event.capacity) revalidatePath(`/events/${event.slug}`);
  return { status: 'success', message: 'You’re registered.' };
}
