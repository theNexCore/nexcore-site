import 'server-only';
import { PAUSED } from './billing';
import { getMemberships } from './memberships';
import { approved, signedBy, UNSIGNED } from './agreement';
import { getProfile, type Profile } from './profiles';
import type { PlanId } from './rooms';
import { sql, withLock } from './staff/db';
import { addPerson, addTo, allowPhone, groups, people, sendPass, takeOut, verkadaReady, type Group, type Person } from './verkada';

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
const LOCKS: PlanId[] = ['nexcore', 'founding', 'nonprofit', 'office', 'addon', 'elevate', 'ignite', 'access'];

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

/**
 * New people get in by themselves (Jim, December 22, 2026: "the minute they're a member, it's done").
 * Off until an owner picks the groups. Then, once someone has access in their membership,
 * their emergency details in and the agreement signed, the site adds them to Verkada, puts
 * them in those groups and has Verkada email the pass. Anyone Verkada already knows is left
 * alone here, so turning this on changes nothing for the people who are in today.
 */
export async function newDoors(): Promise<{ on: boolean; groups: string[] }> {
  const v = (await sql<{ value: { on?: boolean; groups?: string[] } }>`SELECT value FROM settings WHERE key = 'new-doors'`)[0]?.value;
  return { on: v?.on === true && Boolean(v.groups?.length), groups: v?.groups ?? [] };
}

/** Null when everything's in and nothing is in the way. */
async function holdUp(m: DoorMember): Promise<string | null> {
  if (!m.active) return 'That login is turned off.';
  if (!(await getMemberships())[m.plan].access) return 'Their membership doesn’t come with building access.';
  const [p, deal, signed] = await Promise.all([getProfile(m.id), approved(), signedBy(m.id)]);
  const hold = passHold(p, Boolean(deal), signed.some((a) => a.version === deal?.version), m.plan);
  if (hold.length) return `Before they can get in, we need ${hold.join(', ')}.`;
  if ((m.paused && !m.staff) || (m.state && m.state !== 'on')) return 'Their doors are turned off right now.';
  return null;
}

/** Each step is saved as it's done, so trying again picks up where it stopped. */
async function setUp(m: DoorMember, want: string[], list: Person[]): Promise<string | null> {
  let who = match(m, list)?.id ?? m.verkada;
  if (!who) {
    if (list.some((p) => p.email === m.email)) throw new Error('More than one person in Verkada has this email. Pick the right one under Door access.');
    who = await addPerson({ name: m.name, email: m.email, ref: `nexcore-member-${m.id}` });
    await sql`UPDATE member_accounts SET verkada_id = ${who} WHERE id = ${m.id}`;
    await log(m.id, 'Added to Verkada');
  }
  for (const g of want) await addTo(g, who);
  // Before the pass goes out, so Unlock works the first time they open the app.
  // If it won't turn on they still get their pass, and staff see what's left to do.
  const note = await allowPhone(who).then(() => '', (e: unknown) => { console.error('[pass] mobile unlock', m.id, said(e)); return 'The pass went out, but mobile unlock didn’t turn on. Turn it on for them in Verkada.'; });
  await sendPass(who);
  await sql`UPDATE door_setup SET state = 'done', error = ${note} WHERE member_id = ${m.id}`;
  await log(m.id, 'Door pass emailed');
  return note || null;
}

const TRIES = 6;
async function attempt(m: DoorMember, want: string[], list: Person[]): Promise<string | null> {
  try { return await setUp(m, want, list); } catch (e) {
    console.error('[pass]', m.id, said(e));
    await sql`UPDATE door_setup SET error = ${said(e)}, tries = tries + 1 WHERE member_id = ${m.id}`;
    return said(e);
  }
}

/** An owner pressing the button. Also sends the pass again. */
export async function setUpDoors(id: number, want: string[]): Promise<string | null> {
  if (!verkadaReady()) return 'Passes only go out from the live site.';
  return withLock('doors', async () => {
    const m = (await doorMembers()).find((x) => x.id === id);
    if (!m) return 'That login is turned off.';
    const no = await holdUp(m);
    if (no) return no;
    try {
      const [list, all] = await Promise.all([people(), groups()]);
      const good = want.filter((g) => all.some((x) => x.id === g));
      const who = match(m, list);
      if (!good.length && !(who && all.some((g) => g.users.includes(who.id)))) return 'Pick at least one door group.';
      await sql`INSERT INTO door_setup (member_id, groups) VALUES (${id}, ${JSON.stringify(good)}::jsonb) ON CONFLICT (member_id) DO UPDATE SET groups = excluded.groups, state = 'working', tries = 0, error = ''`;
      return await attempt(m, good, list);
    } catch (e) { return said(e); }
  });
}

/** Runs with the reminder job on the live site (lib/cron-times.ts). */
export async function welcomeDoors(): Promise<number> {
  const s = await newDoors();
  if (!verkadaReady() || !s.on || !(await approved())) return 0;
  return withLock('doors', async () => {
    const rows = await sql<{ member_id: number; groups: string[]; state: string; tries: number }>`SELECT member_id, groups, state, tries FROM door_setup`;
    const at = new Map(rows.map((r) => [r.member_id, r]));
    const todo: DoorMember[] = [];
    for (const m of await doorMembers()) {
      const r = at.get(m.id);
      if (r ? r.state === 'done' || r.tries >= TRIES : Boolean(m.verkada)) continue;
      if (!(await holdUp(m))) todo.push(m);
    }
    if (!todo.length) return 0;
    const list = await people();
    let done = 0;
    for (const m of todo) {
      const r = at.get(m.id);
      if (!r) {
        // Verkada knew them before we did: whoever set that up decides their doors.
        if (list.some((p) => p.email === m.email)) continue;
        await sql`INSERT INTO door_setup (member_id, groups) VALUES (${m.id}, ${JSON.stringify(s.groups)}::jsonb) ON CONFLICT DO NOTHING`;
      }
      if (!(await attempt(m, r?.groups ?? s.groups, list))) done++;
    }
    return done;
  });
}
