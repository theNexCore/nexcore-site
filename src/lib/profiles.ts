import 'server-only';
import { groupsFor, MIN_LOGO, MIN_PHOTO } from '@/data/onboarding';
import { crm, crmToken } from './crm';
import { imageSize } from './image-size';
import { saveImage } from './staff/media';
import { sql } from './staff/db';

/** Another business they run. */
export interface Company { name: string; what: string; site: string }
export const MAX_COMPANIES = 10;

export interface Profile { answers: Record<string, string>; steps: Record<string, string>; photo: string | null; logo: string | null; companies: Company[]; crm_state: string; crm_number: number | null }

export async function getProfile(member: number): Promise<Profile> {
  const [p] = await sql<Profile>`SELECT answers, steps, photo, logo, companies, crm_state, crm_number FROM member_profiles WHERE member_id = ${member}`;
  return p ?? { answers: {}, steps: {}, photo: null, logo: null, companies: [], crm_state: 'waiting', crm_number: null };
}

/** What we still need, in plain words. Shown every time they sign in. */
export function missing(p: Profile, plan: string): string[] {
  const asked = groupsFor(plan).flatMap((g) => g.questions).filter((q) => q.need && !p.answers[q.id]).map((q) => q.need!);
  if (plan === 'access') return asked;
  const socials = ['facebook', 'facebookPage', 'instagram', 'linkedin', 'linkedinPage', 'youtube', 'tiktok', 'x'];
  return [
    ...(p.photo ? [] : ['your photo']),
    ...(p.logo ? [] : ['your business logo']),
    ...(socials.some((s) => p.answers[s]) ? [] : ['your social profiles']),
    ...asked,
  ];
}

/** A web address with https on the front, or null. */
export function cleanLink(raw: string): string | null {
  const v = /^[a-z][a-z0-9+.-]*:/i.test(raw) ? raw : `https://${raw}`;
  try {
    const u = new URL(v);
    return /^https?:$/.test(u.protocol) && /\.[a-z]{2,}$/i.test(u.hostname) && !u.username && !/\s/.test(v) ? v : null;
  } catch {
    return null;
  }
}

function readAnswers(f: FormData, plan: string): { answers: Record<string, string> } | { error: string } {
  const answers: Record<string, string> = {};
  for (const q of groupsFor(plan).flatMap((g) => g.questions)) {
    let v = String(f.get(q.id) ?? '').replace(/\r\n/g, '\n').trim();
    if (v.length > 1500) return { error: `“${q.ask}” is too long.` };
    if (q.type === 'url' && v) {
      const l = cleanLink(v);
      if (l) v = l;
      else return { error: `Paste the full link for ${q.ask}, like facebook.com/yourname.` };
    }
    if ((q.type === 'choice' || q.type === 'yesno') && v && !(q.options ?? ['Yes', 'No']).includes(v)) v = '';
    if (v) answers[q.id] = v;
  }
  return { answers };
}

function readCompanies(f: FormData): Company[] | { error: string } {
  const all = (k: string) => f.getAll(k).map((v) => String(v).replace(/\s+/g, ' ').trim());
  const [names, whats, sites] = [all('co-name'), all('co-what'), all('co-site')];
  const out: Company[] = [];
  for (let i = 0; i < Math.min(names.length, MAX_COMPANIES); i++) {
    const [name = '', what = '', raw = ''] = [names[i], whats[i], sites[i]];
    if (!name && !what && !raw) continue;
    if (!name) return { error: 'Add the name of each company, or clear the line.' };
    const site = raw ? cleanLink(raw) : '';
    if (site === null) return { error: `Paste the full website address for ${name.slice(0, 60)}.` };
    out.push({ name: name.slice(0, 120), what: what.slice(0, 300), site: site.slice(0, 300) });
  }
  return out;
}

export async function readPicture(f: FormDataEntryValue | null, what: string, min: { short: number; long: number; say: string }): Promise<{ path?: string } | { error: string }> {
  if (!(f instanceof File) || !f.size) return {};
  const bytes = Buffer.from(await f.arrayBuffer());
  const size = imageSize(bytes);
  if (!size) return { error: `That ${what} isn’t a picture we can use. Try a JPG or PNG.` };
  if (Math.min(size.w, size.h) < min.short || Math.max(size.w, size.h) < min.long) return { error: `That ${what} is ${size.w.toLocaleString('en-US')} by ${size.h.toLocaleString('en-US')} pixels, which is too small. It needs to be at least ${min.say}.` };
  const path = await saveImage(bytes);
  return path ? { path } : { error: `That ${what} is too big a file. Try a smaller one.` };
}

/** Used by the member and by staff sitting with them. Same questions, same checks. */
export async function saveProfile(member: number, f: FormData): Promise<{ error?: string; ok?: string }> {
  const [m] = await sql<{ plan: string }>`SELECT plan FROM member_accounts WHERE id = ${member}`;
  const plan = m?.plan ?? '';
  const a = readAnswers(f, plan);
  if ('error' in a) return a;
  // Someone with building access only is asked less. Anything they told us before stays.
  if (plan === 'access') { const asked = new Set(groupsFor(plan).flatMap((g) => g.questions.map((q) => q.id))); a.answers = { ...Object.fromEntries(Object.entries((await getProfile(member)).answers).filter(([k]) => !asked.has(k))), ...a.answers }; }
  const companies = f.has('co-name') ? readCompanies(f) : null;
  if (companies && 'error' in companies) return companies;
  // Answers are kept even when a picture is turned away, so nothing has to be typed twice.
  await sql`INSERT INTO member_profiles (member_id, answers) VALUES (${member}, ${JSON.stringify(a.answers)}::jsonb)
            ON CONFLICT (member_id) DO UPDATE SET answers = excluded.answers, crm_state = 'waiting', updated_at = now()`;
  if (companies) await sql`UPDATE member_profiles SET companies = ${JSON.stringify(companies)}::jsonb WHERE member_id = ${member}`;
  const photo = await readPicture(f.get('photo'), 'photo', MIN_PHOTO);
  const logo = await readPicture(f.get('logo'), 'logo', MIN_LOGO);
  await sql`UPDATE member_profiles SET photo = coalesce(${'path' in photo ? photo.path ?? null : null}, photo), logo = coalesce(${'path' in logo ? logo.path ?? null : null}, logo) WHERE member_id = ${member}`;
  const bad = [photo, logo].flatMap((x) => ('error' in x ? [x.error] : []));
  await syncProfile(member);
  return bad.length ? { error: `${bad.join(' ')} Everything else is saved.` } : { ok: 'Saved.' };
}

/**
 * Sends them to the CRM. Emergency contact, allergies and medical notes stay
 * here: the CRM is for sales and outreach and more people use it.
 */
export async function syncProfile(member: number) {
  if (process.env.VERCEL_ENV !== 'production') return void (await sql`UPDATE member_profiles SET crm_state = 'skipped' WHERE member_id = ${member}`);
  try {
    const [m] = await sql<{ name: string; email: string; company: string; plan: string }>`SELECT name, email, company, plan FROM member_accounts WHERE id = ${member}`;
    const { answers: a } = await getProfile(member);
    const list = (v = '') => v.split(/[,;\n]/).map((x) => x.trim()).filter((x) => x && x.length <= 60);
    const r = await crm<{ number: number | null }>(await crmToken(), 'members', {
      key: `nexcore-member:${member}`, ...m, phone: a.phone ?? '', title: a.title ?? '', website: a.website ?? '', birthday: a.birthday ?? '', fact: a.fact ?? '',
      interests: list(a.interests),
      socials: Object.fromEntries(['facebook', 'facebookPage', 'instagram', 'linkedin', 'linkedinPage', 'youtube', 'tiktok', 'x'].filter((k) => a[k]).map((k) => [k, a[k]])),
    });
    await sql`UPDATE member_profiles SET crm_state = 'sent', crm_number = ${r.number} WHERE member_id = ${member}`;
  } catch (e) {
    console.error('[crm member]', e instanceof Error ? e.message : e);
  }
}

/** The other businesses someone in the directory runs, matched by their login's email. Left out if they asked not to be listed. */
export async function otherCompanies(emails: string[]): Promise<Company[]> {
  const list = [...new Set(emails.map((e) => e.trim().toLowerCase()).filter(Boolean))];
  if (!list.length || !process.env.DATABASE_URL) return [];
  try {
    return (await sql<{ companies: Company[] }>`SELECT p.companies FROM member_profiles p JOIN member_accounts m ON m.id = p.member_id WHERE m.active AND lower(m.email) = ANY(${list}) AND coalesce(p.answers->>'directoryOk', 'Yes') <> 'No'`).flatMap((r) => r.companies);
  } catch (e) { console.error('[companies]', e instanceof Error ? e.message : e); return []; }
}
