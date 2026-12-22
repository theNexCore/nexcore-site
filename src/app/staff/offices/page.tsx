import { Section } from '@/components/Section';
import { Bar } from '@/components/staff/Bar';
import { OfficeRow } from '@/components/staff/OfficeRow';
import { getOffices } from '@/lib/offices';
import { requireStaff } from '@/lib/staff/auth';
import { sql } from '@/lib/staff/db';

export default async function StaffOffices() {
  const me = await requireStaff();
  const [offices, tenants] = await Promise.all([getOffices(), sql<{ id: string; tenant: string }>`SELECT id, tenant FROM office_status`]);
  const who = new Map(tenants.map((t) => [t.id, t.tenant]));
  const open = offices.filter((o) => o.available);
  const dollars = (n: number) => `$${n.toLocaleString('en-US')}`;
  return (
    <>
      <Bar me={me} />
      <Section>
        <h1 className="text-h2sm text-fg">Offices</h1>
        <p className="mt-3 text-[20px] text-fg"><strong>{open.length}</strong> of {offices.length} available. Open ones are worth {dollars(open.reduce((t, o) => t + o.price, 0))} a month at list price.</p>
        <p className="mt-2 text-[18px]">Changes show on the website right away. Who rents an office is only shown here.</p>
        <div className="mt-6 divide-y divide-line border-y border-line">
          {offices.map((o) => <OfficeRow key={`${o.id}-${o.available}-${o.price}`} id={o.id} name={o.name} available={o.available} price={o.price} tenant={who.get(o.id) ?? ''} />)}
        </div>
      </Section>
    </>
  );
}
