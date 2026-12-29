import 'server-only';

/**
 * Who can open the doors, through Verkada. A person can open a door because
 * they're in an access group. Taking them out of their groups stops every card,
 * code and phone they have; putting them back restores it. Nothing is deleted.
 *
 * Only the live site has the key, so a preview can't touch a real door.
 * The key ("NexCore Website") runs out in December 2027.
 */
const API = process.env.VERKADA_API_URL || 'https://api.verkada.com';
const key = () => process.env.VERKADA_API_KEY?.trim();
export const verkadaReady = () => Boolean(key()) && process.env.VERCEL_ENV === 'production';

export interface Person { id: string; name: string; email: string }
export interface Group { id: string; name: string; users: string[] }

let token: { value: string; until: number } | undefined;

class VerkadaError extends Error { constructor(readonly status: number, message: string) { super(message); } }

async function login(): Promise<string> {
  if (token && token.until > Date.now()) return token.value;
  const res = await fetch(`${API}/token`, { method: 'POST', headers: { 'x-api-key': key()!, accept: 'application/json' }, signal: AbortSignal.timeout(10_000), cache: 'no-store' });
  if (!res.ok) throw new VerkadaError(res.status, res.status === 401 || res.status === 403 ? 'Verkada didn’t accept our key. It may have run out.' : `Verkada answered ${res.status}.`);
  // Good for 30 minutes.
  token = { value: ((await res.json()) as { token: string }).token, until: Date.now() + 20 * 60_000 };
  return token.value;
}

async function call<T>(method: 'GET' | 'PUT' | 'DELETE' | 'POST', path: string, body?: unknown, retry = true): Promise<T | null> {
  if (!verkadaReady()) throw new Error('Verkada isn’t connected here.');
  const res = await fetch(`${API}/${path.startsWith('core/') ? path : path.startsWith('v1/') ? `access/${path}` : `v2/access/${path}`}`, { method, headers: { 'x-verkada-auth': await login(), accept: 'application/json', ...(body ? { 'content-type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(12_000), cache: 'no-store' });
  if (res.status === 401 && retry) { token = undefined; return call(method, path, body, false); }
  if (!res.ok) throw new VerkadaError(res.status, res.status === 403 ? 'Our Verkada key isn’t allowed to do that.' : res.status === 429 ? 'Verkada asked us to slow down.' : `Verkada answered ${res.status}.`);
  return method === 'GET' || body ? ((await res.json()) as T) : null;
}

async function all<T>(path: string): Promise<T[]> {
  const out: T[] = [];
  let cursor = '';
  for (let i = 0; i < 50; i++) {
    const r = await call<{ items: T[]; cursor?: string | null }>('GET', `${path}?limit=500${cursor && `&cursor=${encodeURIComponent(cursor)}`}`);
    out.push(...(r?.items ?? []));
    if (!r?.cursor) return out;
    cursor = r.cursor;
  }
  throw new Error('Verkada’s list didn’t end.');
}

export const people = async (): Promise<Person[]> =>
  (await all<{ user_id: string; full_name?: string | null; email?: string | null }>('users')).map((u) => ({ id: u.user_id, name: u.full_name ?? '', email: (u.email ?? '').trim().toLowerCase() }));

export const doors = async (): Promise<string[]> => (await all<{ name: string }>('doors')).map((d) => d.name).sort();

export async function groups(): Promise<Group[]> {
  const list = await all<{ group_id: string; name: string }>('access_groups');
  const out: Group[] = [];
  for (let i = 0; i < list.length; i += 5) {
    out.push(...await Promise.all(list.slice(i, i + 5).map(async (g) => ({ id: g.group_id, name: g.name, users: (await call<{ user_ids?: string[] | null }>('GET', `access_groups/${g.group_id}`))?.user_ids ?? [] }))));
  }
  return out.sort((a, b) => a.name.localeCompare(b.name));
}

/** Names only, in one call. */
export const groupNames = async () => (await all<{ group_id: string; name: string }>('access_groups')).map((g) => ({ id: g.group_id, name: g.name })).sort((a, b) => a.name.localeCompare(b.name));

/** Adds a person to Verkada and gives back their Verkada ID. They can't open anything until they're in a group. */
export async function addPerson(p: { name: string; email: string; ref: string }): Promise<string> {
  const [first = '', ...rest] = p.name.trim().split(/\s+/);
  const r = await call<{ user_id?: string }>('POST', 'core/v1/user', { first_name: first, last_name: rest.join(' ') || first, email: p.email, external_id: p.ref }).catch((e: unknown) => {
    throw e instanceof VerkadaError && e.status === 403 ? new Error('Our Verkada key isn’t allowed to add people. It needs a new key.') : e;
  });
  if (!r?.user_id) throw new Error('Verkada didn’t say who it added.');
  return r.user_id;
}

/** Verkada emails them the invitation to its Pass app, which is how a phone opens the doors. */
export const sendPass = (user: string) => call('POST', `v1/access_users/user/pass/invite?user_id=${encodeURIComponent(user)}`);

/** Lets them open doors by tapping Unlock in the Pass app. Verkada leaves this off for new people (Jim, December 29, 2026: everyone gets it). */
export const allowPhone = (user: string) => call('PUT', `v1/access_users/user/remote_unlock/activate?user_id=${encodeURIComponent(user)}`);

const seat = (group: string, user: string) => `access_groups/${encodeURIComponent(group)}/users/${encodeURIComponent(user)}`;
export const addTo = (group: string, user: string) => call('PUT', seat(group, user));
export async function takeOut(group: string, user: string) {
  // Already out is what we wanted. syncDoors() checks the result either way.
  await call('DELETE', seat(group, user)).catch((e: unknown) => { if (!(e instanceof VerkadaError && e.status === 404)) throw e; });
}
