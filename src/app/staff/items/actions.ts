'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { importItems, squareAccounts } from '@/lib/square';
import { requireOwner } from '@/lib/staff/auth';
import { sql } from '@/lib/staff/db';

export type ItemState = { error?: string; ok?: string; at?: number } | undefined;
const fresh = () => revalidatePath('/staff', 'layout');
const idOf = (f: FormData) => z.coerce.number().int().positive().max(2_000_000_000).parse(f.get('id'));

const schema = z.object({
  name: z.string().trim().min(2, 'Give it a name.').max(160),
  about: z.string().trim().max(1000),
  price: z.string().trim().transform((v) => Number(v.replace(/[$,\s]/g, '') || NaN)).refine((n) => Number.isFinite(n) && n >= 0 && n <= 1_000_000, 'Put in a price, like 25.'),
  every: z.enum(['once', 'month', 'year']),
  location: z.string().max(60),
  says: z.string().trim().max(160),
  qty: z.string().trim().regex(/^\d{0,6}$/, 'How many is a whole number.'),
});

export async function saveItem(_: ItemState, f: FormData): Promise<ItemState> {
  const me = await requireOwner();
  const p = schema.safeParse(Object.fromEntries(['name', 'about', 'price', 'every', 'location', 'qty', 'says'].map((k) => [k, String(f.get(k) ?? '')])));
  if (!p.success) return { error: p.error.issues[0]!.message };
  const { name, about, every } = p.data;
  const [l] = await sql<{ id: string }>`SELECT id FROM square_locations WHERE use AND id = ${p.data.location}`;
  if (!l) return { error: 'Pick where the money goes.' };
  const offer = f.get('offer') === 'on';
  const price = Math.round(p.data.price * 100);
  const qty = p.data.qty === '' ? null : Number(p.data.qty);
  if (f.get('id')) await sql`UPDATE items SET name = ${name}, about = ${about}, price = ${price}, every = ${every}, location_id = ${l.id}, qty = ${qty}, says = ${p.data.says}, offer = ${offer}, updated_by = ${me.id}, updated_at = now() WHERE id = ${idOf(f)}`;
  else await sql`INSERT INTO items (name, about, price, every, location_id, qty, says, offer, updated_by) VALUES (${name}, ${about}, ${price}, ${every}, ${l.id}, ${qty}, ${p.data.says}, ${offer}, ${me.id})`;
  fresh();
  return { ok: 'Saved.', at: Date.now() };
}

export async function setItemActive(f: FormData) {
  const me = await requireOwner();
  await sql`UPDATE items SET active = ${f.get('active') === 'true'}, updated_by = ${me.id}, updated_at = now() WHERE id = ${idOf(f)}`;
  fresh();
}

export async function bringItems(_: ItemState, _f: FormData): Promise<ItemState> {
  const me = await requireOwner();
  if (!squareAccounts().length) return { error: 'Square isn’t connected yet.' };
  try {
    const n = await importItems(me.id);
    fresh();
    return { ok: n ? `Added ${n} from Square.` : 'Nothing new in Square.' };
  } catch (e) {
    console.error('[square items]', e instanceof Error ? e.message : e);
    return { error: 'Square didn’t answer properly. Try again in a minute.' };
  }
}
