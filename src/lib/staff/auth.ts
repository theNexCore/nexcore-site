import 'server-only';
import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { dbReady, sql } from './db';

const COOKIE = 'nc_staff';
const DAYS = 7;
const scryptAsync = promisify(scrypt) as (p: string, s: Buffer, n: number) => Promise<Buffer>;

export interface Staff {
  id: number;
  name: string;
  email: string;
  /** A viewer is a business partner: offices rented, members and money in the bank, and nothing else. */
  role: 'owner' | 'staff' | 'viewer';
}

export const newToken = () => randomBytes(32).toString('base64url');
/** Only hashes are stored, so a copy of the database can't be used to sign in. */
export const hashToken = (t: string) => createHash('sha256').update(t).digest('hex');

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  return `${salt.toString('hex')}:${(await scryptAsync(password, salt, 64)).toString('hex')}`;
}

/** Does the same work when there is no account, so timing doesn't reveal who has one. */
export async function verifyPassword(password: string, stored: string | null | undefined) {
  const [salt, key] = (stored || `${'0'.repeat(32)}:${'0'.repeat(128)}`).split(':');
  const given = await scryptAsync(password, Buffer.from(salt!, 'hex'), 64);
  return timingSafeEqual(given, Buffer.from(key!, 'hex')) && Boolean(stored);
}

export async function startSession(staffId: number) {
  const token = newToken();
  await sql`DELETE FROM staff_sessions WHERE expires_at < now()`;
  await sql`INSERT INTO staff_sessions (token_hash, staff_id, expires_at)
            VALUES (${hashToken(token)}, ${staffId}, now() + ${`${DAYS} days`}::interval)`;
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/staff',
    maxAge: DAYS * 86400,
  });
}

export async function endSession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await sql`DELETE FROM staff_sessions WHERE token_hash = ${hashToken(token)}`;
  jar.delete({ name: COOKIE, path: '/staff' });
}

export async function currentStaff(): Promise<Staff | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token || !dbReady()) return null;
  const [row] = await sql<Staff>`
    SELECT s.id, s.name, s.email, s.role FROM staff_sessions x JOIN staff s ON s.id = x.staff_id
    WHERE x.token_hash = ${hashToken(token)} AND x.expires_at > now() AND s.active`;
  return row ?? null;
}

/** Every staff page and every staff action calls one of these first. */
export async function requireStaff(): Promise<Staff> {
  const me = (await currentStaff()) ?? redirect('/staff/login');
  if (me.role === 'viewer') redirect('/staff/bank');
  return me;
}
/** The bank page only: owners and viewers. */
export async function requireBank(): Promise<Staff> {
  const me = (await currentStaff()) ?? redirect('/staff/login');
  if (me.role === 'staff') redirect('/staff');
  return me;
}
export async function requireOwner(): Promise<Staff> {
  const me = await requireStaff();
  if (me.role !== 'owner') redirect('/staff');
  return me;
}
