import 'server-only';
import type { EventRecord } from '@/data/events';
import { saveImage } from './staff/media';
import { crm, crmToken } from './crm';
import { slugify } from './slug';

/**
 * Reads events and attendees from NexCore's Eventbrite account. It never changes
 * anything there. The live site asks the CRM, which is already connected, so there's
 * no second key to keep. EVENTBRITE_TOKEN, if it's ever set, is used instead.
 */

const API = process.env.EVENTBRITE_API_URL || 'https://www.eventbriteapi.com/v3';
export const eventbriteReady = () => Boolean(process.env.EVENTBRITE_TOKEN) || process.env.VERCEL_ENV === 'production';

interface Page { pagination?: { has_more_items?: boolean; continuation?: string } }
interface EbEvent {
  id: string;
  name: { text: string | null };
  summary?: string | null;
  start: { local: string };
  end: { local: string };
  url: string;
  is_free?: boolean;
  online_event?: boolean;
  logo?: { original?: { url?: string } | null; url?: string } | null;
  venue?: { name?: string | null; address?: { localized_address_display?: string | null } | null } | null;
}

async function get<T>(path: string, params: Record<string, string> = {}): Promise<T> {
  if (!process.env.EVENTBRITE_TOKEN) return crm<T>(await crmToken(), 'eventbrite', { path, params });
  const url = new URL(API + path);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${process.env.EVENTBRITE_TOKEN}` },
    signal: AbortSignal.timeout(15_000),
    cache: 'no-store',
  });
  if (!res.ok) throw new Error(`Eventbrite answered ${res.status}`);
  return (await res.json()) as T;
}

async function all<T>(path: string, key: string, params: Record<string, string> = {}): Promise<T[]> {
  const out: T[] = [];
  let continuation: string | undefined;
  for (let i = 0; i < 40; i++) {
    const page: Page & Record<string, unknown> = await get(path, continuation ? { ...params, continuation } : params);
    out.push(...((page[key] as T[] | undefined) ?? []));
    continuation = page.pagination?.has_more_items ? page.pagination.continuation : undefined;
    if (!continuation) break;
  }
  return out;
}

export interface EventbriteListing { id: string; title: string; start: string }

export async function upcomingOnEventbrite(): Promise<EventbriteListing[]> {
  const orgs = await all<{ id: string }>('/users/me/organizations/', 'organizations');
  const events: EbEvent[] = [];
  for (const o of orgs) events.push(...(await all<EbEvent>(`/organizations/${o.id}/events/`, 'events', { status: 'live', time_filter: 'current_future', order_by: 'start_asc' })));
  return events
    .map((e) => ({ id: e.id, title: e.name.text ?? 'Untitled', start: e.start.local.slice(0, 16) }))
    .sort((a, b) => a.start.localeCompare(b.start));
}

/** Their HTML to the plain text our event pages use. */
function toText(html: string): string {
  return html
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, '')
    .replace(/<li[^>]*>/gi, '\n• ')
    .replace(/<br\s*\/?>|<\/(p|div|h[1-6]|ul|ol)>/gi, '\n\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n))).replace(/&amp;/g, '&')
    .replace(/[ \t]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

export async function eventFromEventbrite(id: string): Promise<EventRecord> {
  const e = await get<EbEvent>(`/events/${id}/`, { expand: 'venue,logo' });
  const d = await get<{ description?: string }>(`/events/${id}/description/`).catch(() => ({ description: '' }));
  let img: string | undefined;
  const logo = e.logo?.original?.url ?? e.logo?.url;
  if (logo && /^https:\/\/[^/]*(evbuc|eventbrite)[^/]*\.com\//.test(logo)) {
    try {
      const r = await fetch(logo, { signal: AbortSignal.timeout(15_000) });
      if (r.ok) img = (await saveImage(Buffer.from(await r.arrayBuffer()))) ?? undefined;
    } catch { /* The event still comes in; a picture can be added by hand. */ }
  }
  const title = (e.name.text ?? 'Untitled').trim();
  const start = e.start.local.slice(0, 16);
  const place = e.venue?.name?.trim() ?? '';
  const address = e.venue?.address?.localized_address_display ?? '';
  const here = /11820 tesson ferry/i.test(address) || /nexcore/i.test(place);
  return {
    slug: `${slugify(title)}-${start.slice(0, 10)}`,
    title, start, end: e.end.local.slice(0, 16),
    locationType: e.online_event ? 'online' : here ? 'nexcore' : 'offsite',
    ...(e.online_event || here ? {} : { locationName: place, locationAddress: address }),
    summary: e.summary?.trim() || undefined,
    desc: toText(d.description ?? '') || e.summary || '',
    img,
    priceLabel: e.is_free ? 'Free' : 'See Eventbrite for prices',
    ...(e.is_free ? {} : { priceValue: 1 }),
    register: Boolean(e.is_free),
    link: e.url.split('?')[0],
    linkLabel: 'Also on Eventbrite',
  };
}

/** The Eventbrite ID inside an event's link, if it has one. */
export function eventbriteIdOf(r: Pick<EventRecord, 'link' | 'link2'>): string | null {
  for (const l of [r.link, r.link2]) {
    const m = l && /eventbrite\.[a-z.]+\/e\/(?:[^/?#]*-)?(\d{9,})/.exec(l);
    if (m) return m[1]!;
  }
  return null;
}

export interface EbAttendee { id: string; name: string; email: string; phone: string; company: string; checkedIn: boolean }

export async function attendeesOf(eventId: string): Promise<EbAttendee[]> {
  const rows = await all<{ id: string; status: string; cancelled?: boolean; refunded?: boolean; checked_in?: boolean; profile?: { name?: string; email?: string; cell_phone?: string; company?: string } }>(
    `/events/${eventId}/attendees/`, 'attendees', { status: 'attending' });
  return rows
    .filter((a) => !a.cancelled && !a.refunded)
    .map((a) => ({ id: a.id, name: a.profile?.name?.trim() || 'No name given', email: a.profile?.email ?? '', phone: a.profile?.cell_phone ?? '', company: a.profile?.company ?? '', checkedIn: Boolean(a.checked_in) }));
}
