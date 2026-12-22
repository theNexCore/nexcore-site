import { Section } from '@/components/Section';
import { Bar } from '@/components/staff/Bar';
import { OfficeRow } from '@/components/staff/OfficeRow';
import { getOffices } from '@/lib/offices';
import { requireStaff } from '@/lib/staff/auth';
import { sql } from '@/lib/staff/db';

export default async function StaffOffices() {
  const me = await requireStaff();
  const [offices, tenants] = await Promise.all([getOffices(), sql<{ id: string; tenant: string; kind: 'rented' | 'comped' | 'occupied' }>`SELECT id, tenant, kind FROM office_status`]);
  const who = new Map(tenants.map((t) => [t.id, t.tenant]));
  const kind = new Map(tenants.map((t) => [t.id, t.kind]));
  const kindOf = (id: string) => kind.get(id) ?? 'occupied';
  const taken = (k: string) => offices.filter((o) => !o.available && kindOf(o.id) === k);
  const open = offices.filter((o) => o.available);
  const dollars = (n: number) => `$${n.toLocaleString('en-US')}`;
  return (
    <>
      <Bar me={me} />
      <Section>
        <h1 className="text-h2sm text-fg">Offices</h1>
        <dl className="mt-6 grid grid-cols-2 gap-6 border-y border-line py-6 lg:grid-cols-4">
          {([['Rented', taken('rented')], ['Comped', taken('comped')], ['Occupied, not rented', taken('occupied')], ['Available', open]] as const).map(([t, l]) => <div key={t}><dt className="text-[17px]">{t}</dt><dd className="font-sora text-[36px] font-semibold leading-tight text-fg">{l.length}</dd><dd className="text-[17px]">{dollars(l.reduce((s, o) => s + o.price, 0))} a month at list price</dd></div>)}
        </dl>
        <p className="mt-2 text-[18px]">Changes show on the website right away. Who rents an office is only shown here.</p>
        <div className="mt-6 divide-y divide-line border-y border-line">
          {offices.map((o) => <OfficeRow key={`${o.id}-${o.available}-${kindOf(o.id)}-${o.price}`} kind={kindOf(o.id)} id={o.id} name={o.name} available={o.available} price={o.price} tenant={who.get(o.id) ?? ''} />)}
        </div>
      </Section>
    </>
  );
}
