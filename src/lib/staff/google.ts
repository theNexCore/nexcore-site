import 'server-only';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { cookies, headers } from 'next/headers';

/**
 * "Sign in with Google" for staff: thenexcore.com accounts only, and only
 * people already on the staff list. Once it's set up it replaces passwords.
 */

const DOMAIN = 'thenexcore.com';
const COOKIE = 'nc_google';
const AUTH = process.env.GOOGLE_AUTH_URL || 'https://accounts.google.com/o/oauth2/v2/auth';
const TOKEN = process.env.GOOGLE_TOKEN_URL || 'https://oauth2.googleapis.com/token';

const id = () => process.env.GOOGLE_CLIENT_ID?.trim() || '';
const secret = () => process.env.GOOGLE_CLIENT_SECRET?.trim() || '';
export const googleReady = () => Boolean(id() && secret());

async function backTo() {
  const host = (await headers()).get('host') ?? 'www.thenexcore.com';
  return `${host.startsWith('localhost') ? 'http' : 'https'}://${host}/staff/google/callback`;
}

export async function googleStart(): Promise<string> {
  const state = randomBytes(24).toString('base64url');
  const verifier = randomBytes(48).toString('base64url');
  (await cookies()).set(COOKIE, `${state}.${verifier}`, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/staff/google', maxAge: 600 });
  return `${AUTH}?${new URLSearchParams({
    client_id: id(), redirect_uri: await backTo(), response_type: 'code', scope: 'openid email profile', hd: DOMAIN, prompt: 'select_account',
    state, code_challenge: createHash('sha256').update(verifier).digest('base64url'), code_challenge_method: 'S256',
  })}`;
}

/** The verified thenexcore.com address, or null. */
export async function googleEmail(code: string, state: string): Promise<string | null> {
  const jar = await cookies();
  const [want = '', verifier = ''] = (jar.get(COOKIE)?.value ?? '').split('.');
  jar.delete({ name: COOKIE, path: '/staff/google' });
  const a = Buffer.from(want);
  const b = Buffer.from(state);
  if (!want || a.length !== b.length || !timingSafeEqual(a, b)) return null;
  const res = await fetch(TOKEN, {
    method: 'POST',
    body: new URLSearchParams({ client_id: id(), client_secret: secret(), code, code_verifier: verifier, grant_type: 'authorization_code', redirect_uri: await backTo() }),
    signal: AbortSignal.timeout(10_000), cache: 'no-store',
  });
  if (!res.ok) return null;
  const { id_token } = (await res.json()) as { id_token?: string };
  if (!id_token) return null;
  // It came straight from Google over a private connection, so its contents can be read as they are.
  const c = JSON.parse(Buffer.from(id_token.split('.')[1] ?? '', 'base64url').toString()) as { aud?: string; iss?: string; hd?: string; email?: string; email_verified?: boolean; exp?: number };
  const email = c.email?.toLowerCase() ?? '';
  const ok = c.aud === id() && /^(https:\/\/)?accounts\.google\.com$/.test(c.iss ?? '') && c.hd === DOMAIN && c.email_verified === true && email.endsWith(`@${DOMAIN}`) && (c.exp ?? 0) * 1000 > Date.now();
  return ok ? email : null;
}
