import { Section } from '@/components/Section';
import { Bar } from '@/components/staff/Bar';
import { BringItems, ItemForm, type Item } from '@/components/staff/ItemForms';
import { usd } from '@/lib/money';
import { requireOwner } from '@/lib/staff/auth';
import { sql } from '@/lib/staff/db';
import { setItemActive } from './actions';

export const maxDuration = 120;
const EVERY = { once: '', month: ' a month', year: ' a year' } as const;

export default async function Items() {
  const me = await requireOwner();
  const [rows, places] = await Promise.all([
    sql<Item>`SELECT i.id, i.name, i.about, i.price, i.every, i.location_id, l.name AS location, i.qty, i.active, i.says, i.offer FROM items i LEFT JOIN square_locations l ON l.id = i.location_id ORDER BY i.active DESC, lower(i.name)`,
    sql<{ id: string; name: string }>`SELECT id, name FROM square_locations WHERE use ORDER BY name`,
  ]);
  const link = 'min-h-[48px] text-[17px] font-semibold text-fg underline underline-offset-4';
  const list = (items: Item[]) => (
    <ul className="mt-4 divide-y divide-line border-y border-line">
      {items.map((i) => (
        <li key={i.id} className="py-5">
          <div className="flex flex-wrap items-baseline justify-between gap-x-6"><p className="min-w-0 break-words text-[20px] font-semibold text-fg">{i.name}</p><p className="text-[20px] text-fg">{i.price ? `${usd(i.price)}${EVERY[i.every]}` : 'No set price'}</p></div>
          <p className="text-[17px]">{i.location ?? <strong className="text-[#C8000C]">Pick where the money goes</strong>}{i.qty !== null && `. ${i.qty} left`}{i.offer && '. Members can ask for it.'}</p>
          {i.about && <p className="mt-1 line-clamp-3 whitespace-pre-wrap break-words text-[17px]">{i.about}</p>}
          <div className="flex flex-wrap items-start gap-x-7"><details className="max-w-full open:w-full"><summary className={`${link} flex cursor-pointer items-center`}>Change it</summary><div className="py-4"><ItemForm item={i} places={places} /></div></details><form action={setItemActive}><input type="hidden" name="id" value={i.id} /><input type="hidden" name="active" value={String(!i.active)} /><button type="submit" className={link}>{i.active ? 'Stop selling it' : 'Sell it again'}</button></form></div>
        </li>
      ))}
    </ul>
  );
  const on = rows.filter((r) => r.active);
  const off = rows.filter((r) => !r.active);
  return (
    <>
      <Bar me={me} />
      <Section>
        <h1 className="text-h2sm text-fg">Items</h1>
        <p className="mt-3 text-[19px]">Everything you sell, with its price and which business gets the money.</p>
        <div className="mt-10 grid gap-14 lg:grid-cols-[1fr_minmax(0,420px)] lg:gap-20">
          <div className="min-w-0"><h2 className="text-h2xs text-fg">For sale: {on.length}</h2>{on.length ? list(on) : <p className="mt-4 text-[19px]">Nothing yet.</p>}{off.length > 0 && <><h2 className="mt-14 text-h2xs text-fg">Not selling now</h2>{list(off)}</>}</div>
          <div className="order-first lg:order-none"><h2 className="mb-6 text-h2xs text-fg">Add an item</h2><ItemForm places={places} /><div className="mt-10 border-t border-line pt-8"><BringItems /></div></div>
        </div>
      </Section>
    </>
  );
}
