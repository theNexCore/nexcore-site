import 'server-only';
import type { NexEvent } from './events';
import { dbReady, sql } from './staff/db';

export interface Registration {
  id: number;
  name: string;
  email: string;
  phone: string;
  company: string;
  guests: number;
  source: string;
  checked_in: boolean;
}

/** Null when the date has no limit, or when the count can't be read. */
export async function spotsLeft(e: Pick<NexEvent, 'slug' | 'capacity'>): Promise<number | null> {
  if (!e.capacity || !dbReady()) return null;
  try {
    const [r] = await sql<{ n: number }>`SELECT coalesce(sum(1 + guests), 0)::int AS n FROM registrations WHERE event_slug = ${e.slug}`;
    return Math.max(0, e.capacity - r!.n);
  } catch {
    return null;
  }
}

/**
 * Adds one registration. The room check and the insert happen under one lock,
 * so two people can't take the last spot.
 */
export async function addRegistration(
  e: Pick<NexEvent, 'slug' | 'capacity'>,
  r: { name: string; email: string; phone: string; company: string; guests: number; smsConsent?: boolean; source: 'website' | 'door' | 'staff'; ignoreLimit?: boolean; checkIn?: boolean },
): Promise<{ status: 'added' | 'already' | 'full'; id?: number }> {
  const cap = r.ignoreLimit || !e.capacity ? 2_000_000_000 : e.capacity;
  const [row] = await sql<{ status: 'added' | 'already' | 'full'; id: number | null }>`
    WITH lock AS MATERIALIZED (SELECT pg_advisory_xact_lock(hashtext(${e.slug}))),
    dupe AS (
      SELECT id FROM registrations, lock
      WHERE event_slug = ${e.slug} AND ${r.email} <> '' AND lower(email) = lower(${r.email}) AND lower(name) = lower(${r.name}) LIMIT 1
    ),
    room AS (SELECT coalesce(sum(1 + guests), 0)::int AS n FROM registrations, lock WHERE event_slug = ${e.slug}),
    ins AS (
      INSERT INTO registrations (event_slug, name, email, phone, company, guests, sms_consent, source, checked_in_at)
      SELECT ${e.slug}, ${r.name}, ${r.email}, ${r.phone}, ${r.company}, ${r.guests}::int, ${Boolean(r.smsConsent)}, ${r.source},
             CASE WHEN ${Boolean(r.checkIn)} THEN now() END
      FROM room WHERE NOT EXISTS (SELECT 1 FROM dupe) AND room.n + 1 + ${r.guests}::int <= ${cap}::int
      RETURNING id
    )
    SELECT CASE WHEN EXISTS (SELECT 1 FROM dupe) THEN 'already' WHEN EXISTS (SELECT 1 FROM ins) THEN 'added' ELSE 'full' END AS status,
           coalesce((SELECT id FROM ins), (SELECT id FROM dupe)) AS id`;
  return { status: row!.status, id: row!.id ?? undefined };
}
