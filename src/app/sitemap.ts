import type { MetadataRoute } from 'next';
import { abs } from '@/data/site';
import { offices, spaces } from '@/data/coworking';
import { getAllSeries, getEvents } from '@/lib/events-server';
import { getMembers } from '@/lib/members-server';

export const revalidate = 300;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();

  const staticRoutes: Array<[string, MetadataRoute.Sitemap[number]['changeFrequency'], number]> = [
    ['/', 'weekly', 1],
    ['/coworking', 'weekly', 0.9],
    ['/coworking/memberships', 'weekly', 0.9],
    ['/coworking/offices', 'weekly', 0.9],
    ['/coworking/rooms', 'weekly', 0.8],
    ['/coworking/office-day', 'daily', 0.7],
    ['/coworking/rooms/book', 'daily', 0.7],
    ['/services', 'monthly', 0.9],
    ['/family', 'weekly', 0.8],
    ['/visit', 'monthly', 0.9],
    ['/events', 'daily', 0.9],
    ['/events/calendar', 'daily', 0.8],
    ['/members', 'weekly', 0.8],
    ['/about', 'monthly', 0.8],
    ['/contact', 'monthly', 0.8],
    ['/community', 'monthly', 0.7],
    ['/impact', 'monthly', 0.7],
    ['/about/founder-letter', 'monthly', 0.7],
    ['/about/philosophy', 'monthly', 0.6],
    ['/about/history', 'monthly', 0.6],
    ['/about/why-it-exists', 'monthly', 0.6],
    ['/impact/bragging-rights', 'monthly', 0.6],
    ['/impact/in-the-news', 'monthly', 0.6],
    ['/events/gallery', 'monthly', 0.6],
    ['/foundation', 'monthly', 0.4],
    ['/terms', 'yearly', 0.2],
    ['/privacy', 'yearly', 0.2],
    ['/sms-terms', 'yearly', 0.2],
  ];

  const entries: MetadataRoute.Sitemap = staticRoutes.map(([path, changeFrequency, priority]) => ({
    url: abs(path),
    lastModified: now,
    changeFrequency,
    priority,
  }));

  for (const o of offices) {
    entries.push({
      url: abs(`/coworking/offices/${o.id}`),
      lastModified: now,
      changeFrequency: 'weekly',
      priority: o.available ? 0.7 : 0.4,
    });
  }

  for (const s of spaces) {
    entries.push({
      url: abs(`/coworking/spaces/${s.id}`),
      lastModified: now,
      changeFrequency: 'monthly',
      priority: 0.7,
    });
  }

  for (const s of await getAllSeries()) {
    entries.push({
      url: abs(`/events/${s.id}`),
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 0.7,
    });
  }

  const { all } = await getEvents();
  for (const e of all) {
    entries.push({
      url: abs(`/events/${e.slug}`),
      lastModified: now,
      changeFrequency: e.isPast ? 'yearly' : 'weekly',
      priority: e.isPast ? 0.3 : 0.8,
    });
  }

  const { members } = await getMembers();
  for (const m of members) {
    entries.push({
      url: abs(`/members/${m.slug}`),
      lastModified: now,
      changeFrequency: 'monthly',
      priority: 0.6,
    });
  }

  return entries;
}
