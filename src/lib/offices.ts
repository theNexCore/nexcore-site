import 'server-only';
import { offices, type Office } from '@/data/coworking';
import { dbReady, sql } from './staff/db';

/** Every office, with the availability and price staff have set. Who rents one is never included here. */
export async function getOffices(): Promise<Office[]> {
  if (!dbReady()) return offices;
  try {
    const rows = await sql<{ id: string; available: boolean; price: number }>`SELECT id, available, price FROM office_status`;
    const set = new Map(rows.map((r) => [r.id, r]));
    return offices.map((o) => ({ ...o, ...(set.has(o.id) ? { available: set.get(o.id)!.available, price: set.get(o.id)!.price } : {}) }));
  } catch (e) {
    console.error('[offices]', e instanceof Error ? e.message : e);
    return offices;
  }
}
