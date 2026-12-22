'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import type { EventRecord } from '@/data/events';
import { events as fileEvents } from '@/data/events';
import { attendeesOf, eventbriteIdOf, eventbriteReady, eventFromEventbrite } from '@/lib/eventbrite';
import { getEventBySlug, getSeriesById, loadRecords } from '@/lib/events-server';
import { addRegistration } from '@/lib/registrations';
import { slugify } from '@/lib/slug';
import { requireStaff } from '@/lib/staff/auth';
import { sql } from '@/lib/staff/db';
import { saveImage } from '@/lib/staff/media';

export type EventState = { error?: string; ok?: string; at?: number } | undefined;

function refreshSite() {
  for (const p of ['/', '/events', '/events/calendar', '/members', '/sitemap.xml']) revalidatePath(p);
  revalidatePath('/events/[slug]', 'page');
  revalidatePath('/staff', 'layout');
}

const s = (f: FormData, k: string) => String(f.get(k) ?? '').replace(/\r\n/g, '\n').trim();
const url = z.string().max(500).refine((v) => v === '' || /^https:\/\/[^\s]+\.[^\s]+$/.test(v), 'Links need to start with https://');

const shape = z.object({
  title: z.string().min(3, 'Give it a title.').max(140, 'That title is too long.'),
  date: z.string().regex(/^20\d\d-\d\d-\d\d$/, 'Pick a date.'),
  from: z.string().regex(/^\d\d:\d\d$/, 'Pick a start time.'),
  to: z.string().regex(/^\d\d:\d\d$/, 'Pick an end time.'),
  doors: z.string().max(20),
  locationType: z.enum(['nexcore', 'plaza', 'online', 'offsite']),
  locationName: z.string().max(120),
  locationAddress: z.string().max(200),
  summary: z.string().max(300, 'Keep the short description under 300 characters.'),
  desc: z.string().min(1, 'Tell people about it.').max(8000, 'That description is too long.'),
  priceLabel: z.string().max(60),
  capacity: z.union([z.literal(''), z.coerce.number().int('Use a whole number.').min(1).max(5000)]),
  link: url,
  linkLabel: z.string().max(40),
  repeat: z.enum(['no', 'weekly', 'monthly']),
  until: z.union([z.literal(''), z.string().regex(/^20\d\d-\d\d-\d\d$/)]),
});

const DAYS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'] as const;

/** Creates an event, or changes one. `slug` is empty for a new one. */
export async function saveEvent(_: EventState, f: FormData): Promise<EventState> {
  const me = await requireStaff();
  const p = shape.safeParse(Object.fromEntries(Object.keys(shape.shape).map((k) => [k, s(f, k)])));
  if (!p.success) return { error: p.error.issues[0]!.message };
  const d = p.data;
  const day = new Date(`${d.date}T00:00:00Z`);
  if (Number.isNaN(day.getTime()) || !day.toISOString().startsWith(d.date)) return { error: 'Pick a date.' };
  if (d.to === d.from) return { error: 'The end time is the same as the start time.' };
  if (d.repeat !== 'no' && d.until && d.until < d.date) return { error: 'It stops repeating before it starts.' };

  const slug = s(f, 'slug');
  const old = slug ? await findEvent(slug) : null;
  if (slug && !old) return { error: 'That event is no longer here.' };

  // Past midnight counts as the next day.
  const endDay = d.to < d.from ? new Date(day.getTime() + 86_400_000).toISOString().slice(0, 10) : d.date;

  let img = old?.record.img ?? (/^\/(media\/[a-f0-9]{24}|events\/[\w.-]+)$/.test(s(f, 'keepImg')) ? s(f, 'keepImg') : undefined);
  const file = f.get('image');
  if (file instanceof File && file.size > 0) {
    const saved = await saveImage(Buffer.from(await file.arrayBuffer()));
    if (!saved) return { error: 'That picture didn’t work. Use a JPG, PNG or WebP.' };
    img = saved;
  }

  const wasRepeating = old?.record.repeat;
  const nth = Math.ceil(day.getUTCDate() / 7);
  const weekday = DAYS[day.getUTCDay()]!;
  const repeat: EventRecord['repeat'] =
    d.repeat === 'no' ? undefined
      : { freq: d.repeat, byWeekday: [weekday], ...(d.repeat === 'monthly' ? { nth: nth === 5 ? -1 : nth } : {}), ...(d.until ? { until: d.until } : {}) };
  // Dates left out of a repeating event only make sense while its pattern is the same.
  const samePattern = wasRepeating && repeat && wasRepeating.freq === repeat.freq && wasRepeating.byWeekday?.[0] === weekday;

  const record: EventRecord = {
    ...old?.record,
    slug: '',
    title: d.title, start: `${d.date}T${d.from}`, end: `${endDay}T${d.to}`,
    doors: d.doors || undefined,
    locationType: d.locationType,
    locationName: d.locationType === 'offsite' ? d.locationName : undefined,
    locationAddress: d.locationType === 'offsite' ? d.locationAddress : undefined,
    summary: d.summary || undefined, desc: d.desc, img,
    priceLabel: d.priceLabel || 'Free',
    priceValue: undefined,
    capacity: d.capacity === '' ? undefined : d.capacity,
    register: f.get('register') === 'on',
    link: d.link || undefined, linkLabel: d.linkLabel || undefined,
    repeat, skip: samePattern ? old?.record.skip : undefined,
    hidden: undefined,
  };
  if (record.register && !/free/i.test(record.priceLabel!)) return { error: 'Only free events can take registration here for now. Turn registration off, or make the price Free.' };

  let key = slug;
  if (!key) {
    const base = repeat ? slugify(d.title) : `${slugify(d.title)}-${d.date}`;
    const taken = new Set([...fileEvents.map((e) => e.slug), ...(await sql<{ slug: string }>`SELECT slug FROM staff_events`).map((r) => r.slug)]);
    key = base || 'event';
    for (let i = 2; taken.has(key) || (await getSeriesById(key)); i++) key = `${base}-${i}`;
  }
  const status = f.get('intent') === 'draft' ? 'draft' : 'published';
  const { slug: _drop, ...data } = record;
  await sql`INSERT INTO staff_events (slug, data, status, updated_by) VALUES (${key}, ${JSON.stringify(data)}::jsonb, ${status}, ${me.id})
            ON CONFLICT (slug) DO UPDATE SET data = excluded.data, status = excluded.status, updated_by = excluded.updated_by, updated_at = now()`;
  refreshSite();
  if (!slug) redirect(`/staff/events/${key}?saved=${status}`);
  return { ok: status === 'draft' ? 'Saved. It isn’t on the website yet.' : 'Saved. It’s on the website.', at: Date.now() };
}

/** An event from the back office or from data/events.ts, whatever its status. */
export async function findEvent(slug: string): Promise<{ record: EventRecord; status: 'published' | 'draft' | 'hidden' } | null> {
  await requireStaff();
  const [row] = await sql<{ data: EventRecord; status: 'published' | 'draft' | 'hidden' }>`SELECT data, status FROM staff_events WHERE slug = ${slug}`;
  if (row) return { record: { ...row.data, slug }, status: row.status };
  const r = fileEvents.find((e) => e.slug === slug);
  return r ? { record: r, status: r.hidden ? 'hidden' : 'published' } : null;
}

export async function takeOffSite(f: FormData) {
  const me = await requireStaff();
  const slug = s(f, 'slug');
  const e = await findEvent(slug);
  if (!e) return;
  const { slug: _drop, ...data } = e.record;
  await sql`INSERT INTO staff_events (slug, data, status, updated_by) VALUES (${slug}, ${JSON.stringify(data)}::jsonb, 'hidden', ${me.id})
            ON CONFLICT (slug) DO UPDATE SET status = 'hidden', updated_by = excluded.updated_by, updated_at = now()`;
  refreshSite();
  redirect('/staff/events');
}

/* ---------- Eventbrite ---------- */

export async function bringIn(_: EventState, f: FormData): Promise<EventState> {
  const me = await requireStaff();
  const id = s(f, 'id');
  if (!/^\d{6,20}$/.test(id) || !eventbriteReady()) return { error: 'Eventbrite isn’t connected yet.' };
  const already = (await loadRecords()).find((r) => eventbriteIdOf(r) === id);
  if (already) redirect(`/staff/events/${already.slug}`);
  let key = '';
  try {
    const { slug, ...data } = await eventFromEventbrite(id);
    key = slug;
    // A draft, so someone looks it over before it goes on the website.
    const [row] = await sql`INSERT INTO staff_events (slug, data, status, updated_by) VALUES (${slug}, ${JSON.stringify(data)}::jsonb, 'draft', ${me.id}) ON CONFLICT DO NOTHING RETURNING slug`;
    void row;
  } catch (e) {
    console.error('[eventbrite]', e instanceof Error ? e.message : e);
    return { error: 'Eventbrite didn’t answer. Try again in a minute.' };
  }
  revalidatePath('/staff', 'layout');
  redirect(`/staff/events/${key}?saved=eventbrite`);
}

export async function pullAttendees(_: EventState, f: FormData): Promise<EventState> {
  await requireStaff();
  const e = await findEvent(s(f, 'slug'));
  const id = e && eventbriteIdOf(e.record);
  if (!e || !id || !eventbriteReady()) return { error: 'Eventbrite isn’t connected for this event.' };
  if (e.record.repeat) return { error: 'This only works for single-date events.' };
  try {
    const people = await attendeesOf(id);
    let added = 0;
    for (const a of people) {
      const [row] = await sql<{ fresh: boolean }>`
        INSERT INTO registrations (event_slug, name, email, phone, company, source, external_id, checked_in_at)
        VALUES (${e.record.slug}, ${a.name.slice(0, 120)}, ${a.email.slice(0, 160)}, ${a.phone.slice(0, 40)}, ${a.company.slice(0, 120)}, 'eventbrite', ${`eb:${a.id}`}, CASE WHEN ${a.checkedIn} THEN now() END)
        ON CONFLICT (external_id) DO UPDATE SET name = excluded.name, email = excluded.email RETURNING (xmax = 0) AS fresh`;
      if (row?.fresh) added++;
    }
    // Someone who cancelled on Eventbrite comes off the list, unless they already showed up.
    const ids = people.map((a) => `eb:${a.id}`);
    await sql`DELETE FROM registrations WHERE event_slug = ${e.record.slug} AND source = 'eventbrite' AND checked_in_at IS NULL AND NOT (external_id = ANY(${ids}))`;
    refreshSite();
    return { ok: `${added} new from Eventbrite. ${people.length} registered there in all.`, at: Date.now() };
  } catch (err) {
    console.error('[eventbrite]', err instanceof Error ? err.message : err);
    return { error: 'Eventbrite didn’t answer. Try again in a minute.' };
  }
}

/* ---------- The guest list ---------- */

export async function setCheckedIn(f: FormData) {
  await requireStaff();
  const id = z.coerce.number().int().positive().max(2_000_000_000).parse(f.get('id'));
  const on = f.get('on') === 'true';
  await sql`UPDATE registrations SET checked_in_at = CASE WHEN ${on} THEN coalesce(checked_in_at, now()) END WHERE id = ${id}`;
  revalidatePath('/staff', 'layout');
}

export async function removeRegistration(f: FormData) {
  await requireStaff();
  const id = z.coerce.number().int().positive().max(2_000_000_000).parse(f.get('id'));
  await sql`DELETE FROM registrations WHERE id = ${id} AND source <> 'eventbrite'`;
  refreshSite();
}

export async function addGuest(_: EventState, f: FormData): Promise<EventState> {
  await requireStaff();
  const p = z.object({ name: z.string().min(2, 'Add their name.').max(120), email: z.union([z.literal(''), z.string().email('That email doesn’t look right.').max(160)]), company: z.string().max(120), phone: z.string().max(40) })
    .safeParse({ name: s(f, 'name'), email: s(f, 'email'), company: s(f, 'company'), phone: s(f, 'phone') });
  if (!p.success) return { error: p.error.issues[0]!.message };
  const event = await getEventBySlug(s(f, 'slug'));
  if (!event) return { error: 'Publish the event first, then add people to it.' };
  const r = await addRegistration(event, { ...p.data, guests: 0, source: 'staff', ignoreLimit: true, checkIn: f.get('here') === 'on' });
  refreshSite();
  return r.status === 'already' ? { error: `${p.data.name} is already on the list.` } : { ok: `${p.data.name} is on the list.`, at: Date.now() };
}
