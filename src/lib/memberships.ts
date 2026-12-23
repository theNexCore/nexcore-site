import 'server-only';
import { tiers } from '@/data/memberships';
import { PLANS, type PlanId } from './rooms';
import { sql } from './staff/db';

export interface Membership { /** Cents a month. Null when it isn't one set price. */ price: number | null; /** 24/7 building access. */ access: boolean; includes: string[] }

/** Memberships an add-on can be under (Jim, December 22, 2026). */
export const MAIN_PLANS: PlanId[] = ['nexcore', 'founding', 'nonprofit', 'office', 'elevate', 'ignite'];

const tier = (id: string) => tiers.find((t) => t.id === id)!;
const virtual = tier('virtual').includes;
const nexcore = [...virtual, ...tier('nexcore').includes.slice(1)];

/** Virtual members have no building access. Everyone else has it 24/7 (Jim, December 22, 2026). */
const DEFAULTS: Record<PlanId, Membership> = {
  virtual: { price: tier('virtual').price * 100, access: false, includes: virtual },
  nexcore: { price: tier('nexcore').price * 100, access: true, includes: nexcore },
  founding: { price: tier('founding').price * 100, access: true, includes: [...nexcore, ...tier('founding').includes] },
  nonprofit: { price: tier('nonprofit').price * 100, access: true, includes: nexcore },
  office: { price: null, access: true, includes: ['Your own private office', ...nexcore.map((x) => (/^Six hours/.test(x) ? 'Ten hours of Conference Room usage each month' : x))] },
  addon: { price: 14900, access: true, includes: ['24/7 building access', 'All member amenities', 'Shares the main member’s Conference Room hours', 'Member pricing on rentable spaces', 'Access to member events'] },
  // Jim, December 22 and 23, 2026.
  elevate: { price: 49900, access: true, includes: ['Social media scheduling tools', 'Social media management', 'A dedicated AI agent'] },
  ignite: { price: 79900, access: true, includes: ['Everything in Elevate', 'A live team to get your phone calls', 'Appointments scheduled for you', 'Custom automations built for your business'] },
  // Someone who can get in but isn't a paying member (Jim, December 22, 2026). Same rules, same emergency details.
  access: { price: 0, access: true, includes: ['24/7 building access'] },
  staff: { price: 0, access: true, includes: ['24/7 building access', 'All member amenities', 'Access to member events'] },
};

export async function getMemberships(): Promise<Record<PlanId, Membership>> {
  const [r] = await sql<{ value: Partial<Record<PlanId, Membership>> }>`SELECT value FROM settings WHERE key = 'memberships'`;
  return Object.fromEntries((Object.keys(PLANS) as PlanId[]).map((p) => [p, { ...DEFAULTS[p], ...r?.value[p] }])) as Record<PlanId, Membership>;
}

/** The client record with a member's email, where their invoice lives. */
export async function clientOf(email: string): Promise<number | null> {
  return (await sql<{ id: number }>`SELECT id FROM customers WHERE lower(email) = ${email.toLowerCase()} ORDER BY id LIMIT 1`)[0]?.id ?? null;
}

/** Founding spots left (Jim, December 22, 2026: one). At zero the nonprofit membership takes its place on the website. */
export async function foundingLeft(): Promise<number> {
  const [r] = await sql<{ value: { left?: number } }>`SELECT value FROM settings WHERE key = 'founding'`;
  return r?.value.left ?? 1;
}

/** Elevate and Ignite go on the website once they have a price and at least one thing they include. */
export async function publicExtras(): Promise<{ id: string; name: string; price: number | null; includes: string[] }[]> {
  const all = await getMemberships();
  return (['elevate', 'ignite'] as const).map((id) => ({ id, name: `${id === 'elevate' ? 'Elevate' : 'Ignite'} Membership`, price: all[id].includes.length ? all[id].price : null, includes: all[id].includes }));
}
