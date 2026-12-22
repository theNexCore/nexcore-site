import { Section } from '@/components/Section';
import { Button } from '@/components/Button';
import { Bar } from '@/components/staff/Bar';
import { AddMember, MemberLink } from '@/components/staff/MemberForms';
import { field } from '@/components/staff/styles';
import { members } from '@/data/members';
import { getRules, PLANS } from '@/lib/rooms';
import { requireStaff } from '@/lib/staff/auth';
import { sql } from '@/lib/staff/db';
import { setMemberActive, setPlan } from './actions';

export default async function StaffMembers() {
  const me = await requireStaff();
  const [rows, rules] = await Promise.all([
    sql<{ id: number; name: string; company: string; email: string; plan: keyof typeof PLANS; active: boolean; ready: boolean; booked: number; free: number }>`
      SELECT m.id, m.name, m.company, m.email, m.plan, m.active, m.password_hash IS NOT NULL AS ready,
        coalesce(sum(extract(epoch FROM b.ends - b.starts) / 60), 0)::int AS booked, coalesce(sum(b.included_min), 0)::int AS free
      FROM member_accounts m LEFT JOIN room_bookings b ON b.member_id = m.id AND b.canceled_at IS NULL AND date_trunc('month', b.starts AT TIME ZONE 'America/Chicago') = date_trunc('month', now() AT TIME ZONE 'America/Chicago')
      GROUP BY m.id ORDER BY m.active DESC, lower(m.name)`,
    getRules(),
  ]);
  return (
    <>
      <Bar me={me} />
      <Section>
        <div className="grid gap-14 lg:grid-cols-[minmax(0,420px)_1fr] lg:gap-20">
          <div>
            <h1 className="mb-6 text-h2xs text-fg">Give a member a login</h1>
            <AddMember plans={Object.entries(PLANS)} people={members.map((m) => ({ name: `${m.firstName} ${m.lastName}`.trim(), company: m.business }))} />
          </div>
          <div>
            <h2 className="text-h2xs text-fg">Member logins</h2>
            {rows.length === 0 && <p className="mt-4 text-[19px]">None yet.</p>}
            <ul className="mt-4 divide-y divide-line border-y border-line empty:hidden">
              {rows.map((m) => (
                <li key={m.id} className="py-5">
                  <p className="break-words text-[21px] font-semibold text-fg">{m.name}{m.company && <span className="font-normal">, {m.company}</span>}</p>
                  <p className="break-words text-[17px]">{m.email}. {!m.active ? 'Turned off.' : m.ready ? 'Signed up.' : 'Hasn’t set a password yet.'}</p>
                  <p className="text-[18px] text-fg">Rooms this month: <strong>{m.booked / 60} hours</strong> booked, {m.free / 60} of {rules.plans[m.plan].hours} free hours used.</p>
                  <form action={setPlan} className="mt-3 flex max-w-[460px] items-end gap-3"><input type="hidden" name="id" value={m.id} /><select name="plan" aria-label={`Membership for ${m.name}`} defaultValue={m.plan} className={field}>{Object.entries(PLANS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select><Button type="submit" variant="ghost">Save</Button></form>
                  <div className="mt-2 flex flex-col gap-x-7 sm:flex-row sm:flex-wrap">
                    {m.active && <MemberLink id={m.id} />}
                    <form action={setMemberActive}><input type="hidden" name="id" value={m.id} /><input type="hidden" name="active" value={String(!m.active)} /><button type="submit" className="min-h-[48px] text-[17px] font-semibold text-fg underline underline-offset-4">{m.active ? 'Turn off their login' : 'Turn it back on'}</button></form>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </Section>
    </>
  );
}
