import 'server-only';
import { after } from 'next/server';
import { crm, crmToken } from './crm';
import { emailLater, mail } from './email';
import { dbReady, sql } from './staff/db';

export interface Submission {
  id: number; form: string; name: string; email: string; phone: string; company: string;
  fields: Record<string, string | number | boolean>;
  status: 'new' | 'working' | 'done'; note: string;
  crm_state: 'waiting' | 'sent' | 'skipped'; crm_number: number | null; at: Date;
  /** Screened out as a sales pitch or bot (lib/spam.ts, lib/recaptcha.ts). */
  spam: boolean; spam_reason: string;
}

type Fields = Record<string, string | number | boolean>;
const s = (v: unknown) => String(v ?? '').trim();

/** Saves a form to the staff inbox, then hands it to the CRM once the visitor has their answer. */
export async function saveSubmission(
  form: string,
  fields: Fields,
  { spam = '' }: { spam?: string } = {},
): Promise<{ ok: boolean; error?: string }> {
  if (!dbReady()) return { ok: false, error: 'No database is connected.' };
  const { name, firstName, lastName, email, phone, business, company, ...rest } = fields;
  // Test messages on a preview must never reach the real CRM.
  const live = process.env.VERCEL_ENV === 'production';
  try {
    const [row] = await sql<{ id: number }>`
      INSERT INTO submissions (form, name, email, phone, company, fields, crm_state, spam, spam_reason)
      VALUES (${form}, ${s(name) || `${s(firstName)} ${s(lastName)}`.trim()}, ${s(email).toLowerCase()}, ${s(phone)}, ${s(business) || s(company)}, ${JSON.stringify(rest)}::jsonb, ${live && !spam ? 'waiting' : 'skipped'}, ${!!spam}, ${spam})
      RETURNING id`;
    // Spam waits in the Spam folder: no alert email, nothing sent to the CRM.
    if (spam) return { ok: true };
    emailLater(mail.form(row!.id, form, s(name) || `${s(firstName)} ${s(lastName)}`.trim(), s(email).toLowerCase(), s(phone)));
    if (live) {
      const token = await crmToken();
      after(() => sendToCrm(row!.id, token));
    }
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}

export async function sendToCrm(id: number, token: string) {
  const [m] = await sql<Submission>`UPDATE submissions SET crm_tries = crm_tries + 1 WHERE id = ${id} AND crm_state = 'waiting' RETURNING *`;
  if (!m) return;
  try {
    // The key lets the CRM recognize a second try and not log it twice.
    const r = await crm<{ number: number | null }>(token, 'forms', {
      key: `nexcore-site:${m.id}`, form: m.form, name: m.name, email: m.email, phone: m.phone, company: m.company, fields: m.fields, at: m.at.toISOString(),
    });
    await sql`UPDATE submissions SET crm_state = 'sent', crm_number = ${r.number} WHERE id = ${id}`;
  } catch (e) {
    console.error(`[crm] form ${id}:`, e instanceof Error ? e.message : e);
  }
}

/** Housekeeping, plus: anything the CRM missed is tried again whenever staff open the inbox. */
export async function retryCrm() {
  // The privacy policy promises messages are gone after 24 months.
  await sql`DELETE FROM submissions WHERE at < now() - interval '24 months'`;
  const token = await crmToken();
  if (!token) return;
  const rows = await sql<{ id: number }>`SELECT id FROM submissions WHERE crm_state = 'waiting' AND at < now() - interval '1 minute' AND crm_tries < 50 ORDER BY id LIMIT 10`;
  after(async () => {
    for (const r of rows) await sendToCrm(r.id, token);
  });
}
