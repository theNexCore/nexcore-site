import 'server-only';
import webpush from 'web-push';
import { site } from '@/data/site';
import { sql } from './staff/db';

/** Only the real push services, so nobody can point this server at another address. */
const HOSTS = /^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9.-]+\.push\.apple\.com|[a-z0-9.-]+\.notify\.windows\.com)$/;
export function pushAddress(v: unknown): string | null {
  try {
    const u = new URL(String(v));
    return u.protocol === 'https:' && !u.port && !u.username && HOSTS.test(u.hostname) && u.href.length < 1000 ? u.href : null;
  } catch {
    return null;
  }
}

/** The site makes its own pair the first time. It can only be used to notify people who said yes here. */
async function keys(): Promise<{ publicKey: string; privateKey: string }> {
  const read = async () => (await sql<{ value: { publicKey: string; privateKey: string } }>`SELECT value FROM settings WHERE key = 'push'`)[0]?.value;
  const have = await read();
  if (have) return have;
  await sql`INSERT INTO settings (key, value) VALUES ('push', ${JSON.stringify(webpush.generateVAPIDKeys())}::jsonb) ON CONFLICT DO NOTHING`;
  return (await read())!;
}
export const pushKey = async () => (await keys()).publicKey;

export async function pushTo(member: number, m: { title: string; body: string }): Promise<number> {
  const subs = await sql<{ endpoint: string; p256dh: string; auth: string }>`SELECT p.endpoint, p.p256dh, p.auth FROM member_push p JOIN member_accounts a ON a.id = p.member_id WHERE p.member_id = ${member} AND a.active`;
  if (!subs.length) return 0;
  const k = await keys();
  const sent = await Promise.all(subs.map(async (s) => {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify({ ...m, url: '/member' }), { vapidDetails: { subject: `mailto:${site.email}`, ...k }, TTL: 1800, urgency: 'high', timeout: 8000 });
      return true;
    } catch (e) {
      // Gone: they turned it off or removed the app.
      if ([404, 410].includes((e as { statusCode?: number }).statusCode ?? 0)) await sql`DELETE FROM member_push WHERE endpoint = ${s.endpoint}`;
      else console.error('[push]', e instanceof Error ? e.message : e);
      return false;
    }
  }));
  return sent.filter(Boolean).length;
}
