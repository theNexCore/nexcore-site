'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { doorMembers, syncDoors } from '@/lib/door-access';
import { requireOwner } from '@/lib/staff/auth';
import { sql } from '@/lib/staff/db';
import { people } from '@/lib/verkada';

const num = z.coerce.number().int().positive().max(2_000_000_000);
/** What went wrong is kept on their row and shown on the page. */
const run = async () => { await syncDoors().catch((e: unknown) => console.error('[doors]', e instanceof Error ? e.message : e)); revalidatePath('/staff/access'); };

export async function setDoors(f: FormData) {
  const me = await requireOwner();
  await sql`INSERT INTO settings (key, value, updated_by) VALUES ('doors', ${JSON.stringify({ on: f.get('on') === 'yes' })}::jsonb, ${me.id}) ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_by = excluded.updated_by, updated_at = now()`;
  await run();
}

/** An owner turning one person's doors off or on. It stays that way until an owner changes it, or they owe and then pay. */
export async function doorAction(f: FormData) {
  await requireOwner();
  const id = num.parse(f.get('id'));
  const to = z.enum(['off', 'on']).parse(f.get('to'));
  const m = (await doorMembers()).find((x) => x.id === id);
  if (!m || (to === 'off' && m.staff)) return;
  // Someone who owes gets back in by paying, even if an owner pressed the button.
  if (to === 'off') await sql`INSERT INTO door_access (member_id, state, hand) VALUES (${id}, 'closing', ${!m.paused}) ON CONFLICT (member_id) DO UPDATE SET state = 'closing', hand = excluded.hand, error = '' WHERE door_access.state IN ('ask', 'on')`;
  else await sql`UPDATE door_access SET state = 'opening', hand = true, error = '' WHERE member_id = ${id} AND state IN ('off', 'closing')`;
  await run();
}

export async function pickPerson(f: FormData) {
  await requireOwner();
  const id = num.parse(f.get('id'));
  const who = z.string().max(80).parse(f.get('who') ?? '');
  if (who && !(await people()).some((p) => p.id === who)) return;
  // Not while their doors are off: we have to put back the same person.
  await sql`UPDATE member_accounts m SET verkada_id = ${who || null} WHERE id = ${id} AND NOT EXISTS (SELECT 1 FROM door_access d WHERE d.member_id = m.id AND d.groups <> '[]'::jsonb)`;
  await run();
}
