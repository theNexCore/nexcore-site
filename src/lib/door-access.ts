import 'server-only';
import { PAUSED } from './billing';
import { getMemberships } from './memberships';
import { approved, signedBy, UNSIGNED } from './agreement';
import { getProfile, type Profile } from './profiles';
import type { PlanId } from './rooms';
import { sql, withLock } from './staff/db';
import { addTo, groups, people, sendPass, takeOut, verkadaReady, type Group, type Person } from './verkada';

/**
 * Not paid for 3 days, or 14 days without accepting the agreement: their doors
 * stop working. Paid and signed: they work again.
 *
 * - Off until an owner turns it on. Turning it off again still lets people back in.
 * - Add-ons follow their primary member. If the primary loses access for not
 *   paying, not signing, breaking the rules or leaving, so does everyone under them.
 * - Offices work the same way. An office is a membership with access to it, not a
 *   lease (Jim, December 22, 2026).
 * - Staff are never locked out.
 * - The groups we take someone out of are written down first, so they always go
 *   back into exactly those.
 */
const LOCKS: PlanId[] = ['nexcore', 'founding', 'office', 'addon', 'elevate', 'ignite', 'access'];

export async function doorSetting(): Promise<boolean> {
  return (await sql<{ value: { on?: boolean } }>`SELECT value FROM settings WHERE key = 'doors'`)[0]?.value.on === true;
}

export interface DoorMember { id: number; name: string; company: string; email: string; plan: PlanId; active: boolean; verkada: string | null; /** Hasn't paid, or hasn't signed. */ paused: boolean; unsigned: boolean; /** An add-on's primary member, when the primary is the one who lost access. */ primary_out: string | null; staff: boolean; state: 'closing' | 'off' | 'opening' | 'on' | null; hand: boolean; error: string; groups: { id: string; name: string }[] }

export const doorMembers = () => sql.raw<DoorMember>(`
  WITH stopped AS (SELECT id FROM (${PAUSED}) p UNION SELECT id FROM (${UNSIGNED}) u
    UNION SELECT member_id FROM door_access WHERE hand AND state IN ('closing', 'off') UNION SELECT id FROM member_accounts WHERE NOT active)
  SELECT m.id, m.name, m.company, lower(m.email) AS email, m.plan, m.active, m.verkada_id AS verkada, (m.id IN (${PAUSED}) OR m.id IN (${UNSIGNED}) OR (m.plan = 'addon' AND m.under IN (SELECT id FROM stopped))) AS paused, m.id IN (${UNSIGNED}) AS unsigned,
    CASE WHEN m.plan = 'addon' AND m.under IN (SELECT id FROM stopped) THEN (SELECT name FROM member_accounts o WHERE o.id = m.under) END AS primary_out,
    (m.plan = 'staff' OR EXISTS (SELECT 1 FROM staff s WHERE s.active AND lower(s.email) = lower(m.email))) AS staff,
    d.state, coalesce(d.hand, false) AS hand, coalesce(d.error, '') AS error, coalesce(d.groups, '[]'::jsonb) AS groups
  FROM member_accounts m LEFT JOIN door_access d ON d.member_id = m.id
  WHERE m.active OR d.state IS NOT NULL ORDER BY m.name`, []);

/** The Verkada person for a member: the one staff picked, or the only one with the same email. */
export function match(m: { verkada: string | null; email: string }, list: Person[]): Person | undefined {
  if (m.verkada) return list.find((p) => p.id === m.verkada);
  const same = list.filter((p) => p.email === m.email);
  return same.length === 1 ? same[0] : undefined;
}

const log = (member: number, what: string) => sql`INSERT INTO door_log (member_id, what) VALUES (${member}, ${what})`;
const said = (e: unknown) => (e instanceof Error ? e.message : String(e)).slice(0, 200);

/** One group failing doesn't stop the others. */
async function each(list: { id: string }[], run: (id: string) => Promise<unknown>) {
  let bad: unknown;
  for (const g of list) await run(g.id).catch((e: unknown) => { bad = e; });
  if (bad) throw bad;
}

async function close(m: DoorMember, list: Person[], all: Group[]) {
  const p = match(m, list);
  if (!p) throw new Error('We can’t tell who they are in Verkada. Pick them below.');
  const inside = all.filter((g) => g.users.includes(p.id));
  // Anything written down on an earlier try stays, so a half-done lockout still goes all the way back.
  const kept = [...m.groups, ...inside.filter((g) => !m.groups.some((k) => k.id === g.id)).map(({ id, name }) => ({ id, name }))];
  if (!kept.length) throw new Error('They aren’t in any Verkada group, so there was nothing to turn off. Look at them in Verkada.');
  await sql`UPDATE door_access SET groups = ${JSON.stringify(kept)}::jsonb, verkada = ${p.id} WHERE member_id = ${m.id}`;
  await each(inside, (g) => takeOut(g, p.id));
}

async function open(m: DoorMember) {
  const [d] = await sql<{ verkada: string | null }>`SELECT verkada FROM door_access WHERE member_id = ${m.id}`;
  if (d?.verkada) await each(m.groups, (g) => addTo(g, d.verkada!));
  return d?.verkada ?? null;
}

/** Makes the doors match who has paid. Safe to run as often as you like. */
export async function syncDoors(): Promise<number> {
  if (!verkadaReady()) return 0;
  // Writes go through their own connection, so what we did is kept even if a later step fails.
  return withLock('doors', async () => {
    const on = await doorSetting();
    for (const m of await doorMembers()) {
      const owes = m.paused && !m.staff && m.active;
      if (!m.state && owes && on && LOCKS.includes(m.plan)) await sql`INSERT INTO door_access (member_id, state) VALUES (${m.id}, 'closing')`;
      else if (m.state === 'on' && !owes) await sql`DELETE FROM door_access WHERE member_id = ${m.id}`;
      // Paid, or an owner let them back in. Someone whose membership ended stays out.
      else if ((m.state === 'off' || m.state === 'closing') && !m.hand && !m.paused && m.active) await sql`UPDATE door_access SET state = 'opening', error = '' WHERE member_id = ${m.id}`;
    }
    const work = (await doorMembers()).filter((m) => m.state === 'closing' || m.state === 'opening');
    if (!work.length) return 0;
    const fail = (id: number, e: unknown) => sql`UPDATE door_access SET error = ${said(e)} WHERE member_id = ${id}`;
    let list: Person[], all: Group[];
    try { [list, all] = await Promise.all([people(), groups()]); } catch (e) { for (const m of work) await fail(m.id, e); throw e; }
    const tried: { m: DoorMember; user: string | null }[] = [];
    for (const m of work) {
      try {
        if (m.state === 'closing') { await close(m, list, all); tried.push({ m, user: match(m, list)!.id }); } else tried.push({ m, user: await open(m) });
      } catch (e) { console.error('[doors]', m.id, said(e)); await fail(m.id, e); }
    }
    if (!tried.length) return 0;
    // Look again, so "off" means Verkada says it's off.
    const now = await groups();
    let done = 0;
    for (const { m, user } of tried) {
      const inside = user ? now.filter((g) => g.users.includes(user)).map((g) => g.id) : [];
      if (m.state === 'closing') {
        if (inside.length) { await fail(m.id, new Error('Verkada still has them in a group. Trying again.')); continue; }
        await sql`UPDATE door_access SET state = 'off', error = '', at = now() WHERE member_id = ${m.id}`;
        await log(m.id, 'Doors turned off');
      } else {
        if (user && !m.groups.every((g) => inside.includes(g.id))) { await fail(m.id, new Error('Verkada hasn’t put them back in every group. Trying again.')); continue; }
        // Let in by hand while they still owe: left alone until they've paid.
        if (m.paused && m.hand) await sql`UPDATE door_access SET state = 'on', groups = '[]', error = '', at = now() WHERE member_id = ${m.id}`;
        else await sql`DELETE FROM door_access WHERE member_id = ${m.id}`;
        if (user) await log(m.id, 'Doors turned back on');
      }
      done++;
    }
    return done;
  });
}

/** What we need from anyone before they get a way into the building (Jim, December 22, 2026). */
export const passHold = (p: Profile, deal: boolean, signed: boolean, plan: PlanId): string[] => [
  ...(p.answers.emergencyName && p.answers.emergencyPhone ? [] : ['an emergency contact and phone number']),
  ...(p.answers.allergies ? [] : ['any food allergies']),
  ...(deal && !signed && plan !== 'staff' ? ['their signed agreement'] : []),
];

/** Has Verkada email someone the invitation to its Pass app. Null when it went. */
export async function emailPass(id: number): Promise<string | null> {
  if (!verkadaReady()) return 'Passes only go out from the live site.';
  const m = (await doorMembers()).find((x) => x.id === id && x.active);
  if (!m) return 'That login is turned off.';
  if (!(await getMemberships())[m.plan].access) return 'Their membership doesn’t come with building access.';
  const [p, deal, signed] = await Promise.all([getProfile(id), approved(), signedBy(id)]);
  const hold = passHold(p, Boolean(deal), signed.some((a) => a.version === deal?.version), m.plan);
  if (hold.length) return `Before we send it, we need ${hold.join(', ')}.`;
  if (m.state && m.state !== 'on') return 'Their doors are turned off right now.';
  try {
    const [list, all] = await Promise.all([people(), groups()]);
    const who = match(m, list);
    if (!who) return 'They aren’t in Verkada yet. Add them there with this same email, then come back.';
    if (!who.email) return 'Verkada has no email for them. Add it there first.';
    if (!all.some((g) => g.users.includes(who.id))) return 'They’re in Verkada, but not in a group, so the pass wouldn’t open anything. Put them in a group there first.';
    await sendPass(who.id);
  } catch (e) { return `${said(e)} Nothing was sent.`; }
  await log(id, 'Door pass emailed');
  return null;
}
