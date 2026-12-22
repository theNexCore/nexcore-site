import 'server-only';
import { headers } from 'next/headers';

/**
 * The link to the NexCore CRM (crm.thenexcore.com).
 *
 * No shared password: Vercel signs a short-lived token saying "this is the
 * nexcore-site project", and the CRM checks that signature.
 */

const CRM = process.env.CRM_URL || 'https://crm.thenexcore.com';

/** Read while a request is being handled; it isn't available after. */
export async function crmToken(): Promise<string> {
  return (await headers()).get('x-vercel-oidc-token') || process.env.VERCEL_OIDC_TOKEN || '';
}

export async function crm<T>(token: string, path: string, body: unknown): Promise<T> {
  if (!token) throw new Error('No Vercel token on this request.');
  const res = await fetch(`${CRM}/api/site/${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(12_000),
    cache: 'no-store',
    redirect: 'manual',
  });
  if (!res.ok) throw new Error(`The CRM answered ${res.status}.`);
  return (await res.json()) as T;
}
