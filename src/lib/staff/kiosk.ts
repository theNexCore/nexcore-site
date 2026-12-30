import 'server-only';
import { cookies } from 'next/headers';
import { hashToken, newToken } from './auth';
import { dbReady, sql } from './db';

const COOKIE = 'nc_door';

/** Turns this device into the front-door tablet. It can check people in and nothing else. */
export async function startKiosk(label: string, staffId: number) {
  const token = newToken();
  await sql`INSERT INTO kiosks (token_hash, label, created_by) VALUES (${hashToken(token)}, ${label}, ${staffId})`;
  (await cookies()).set(COOKIE, token, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/checkin', maxAge: 400 * 86400 });
}

export async function isKiosk(): Promise<boolean> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token || !dbReady()) return false;
  const [k] = await sql`UPDATE kiosks SET last_used = now() WHERE token_hash = ${hashToken(token)} AND room IS NULL RETURNING id`;
  return Boolean(k);
}
