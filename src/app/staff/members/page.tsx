import Link from 'next/link';
import { Section } from '@/components/Section';
import { Bar } from '@/components/staff/Bar';
import { AddMember } from '@/components/staff/MemberForms';
import { members } from '@/data/members';
import { STEPS } from '@/data/onboarding';
import { MAIN_PLANS } from '@/lib/memberships';
import { getRules, PLANS, ROOM_IDS } from '@/lib/rooms';
import { requireStaff } from '@/lib/staff/auth';
import { sql } from '@/lib/staff/db';

/** Sorts by first name, skipping a title: Colonel Ted Hodgson goes under T. */
const TITLE = /^(?:(?:colonel|col|lt\.? col|general|gen|major|maj|captain|capt|sgt|sergeant|lt|lieutenant|dr|doctor|mr|mrs|ms|miss|rev|reverend|pastor|judge|hon|sen|rep|chief)\.?\s+)+/i;
const byName = (a: string, b: string) => a.replace(TITLE, '').localeCompare(b.replace(TITLE, ''), 'en', { sensitivity: 'base' });

const h = (m: number) => Math.round((m / 60) * 100) / 100;

export default async function StaffMembers() {
  const me = await requireStaff();
  const [rows, rules] = await Promise.all([
    sql<{ id: number; name: string; company: string; email: string; plan: keyof typeof PLANS; active: boolean; ready: boolean; booked: number; free: number; steps: number; main: string | null }>`
      SELECT m.id, m.name, m.company, m.email, m.plan, m.active, m.password_hash IS NOT NULL AS ready,
        coalesce(sum(extract(epoch FROM b.ends - b.starts) / 60), 0)::int AS booked, coalesce(sum(b.included_min), 0)::int AS free,
        (SELECT count(*)::int FROM member_profiles p, jsonb_object_keys(p.steps) WHERE p.member_id = m.id) AS steps, (SELECT o.name FROM member_accounts o WHERE o.id = m.under) AS main
      FROM member_accounts m LEFT JOIN room_bookings b ON b.member_id = m.id AND b.canceled_at IS NULL AND b.room = ANY(${[...ROOM_IDS]}) AND date_trunc('month', b.starts AT TIME ZONE 'America/Chicago') = date_trunc('month', now() AT TIME ZONE 'America/Chicago')
      GROUP BY m.id ORDER BY m.active DESC, lower(m.name)`.then((r) => r.sort((a, b) => Number(b.active) - Number(a.active) || byName(a.name, b.name))),
    getRules(),
  ]);
  return (
    <>
      <Bar me={me} />
      <Section>
        <div className="grid gap-14 lg:grid-cols-[minmax(0,420px)_1fr] lg:gap-20">
          <div>
            <h1 className="mb-6 text-h2xs text-fg">Start a new member</h1>
            <AddMember plans={Object.entries(PLANS)} mains={rows.filter((r) => r.active && MAIN_PLANS.includes(r.plan)).map((r) => ({ id: r.id, name: r.name }))} people={members.map((m) => ({ name: `${m.firstName} ${m.lastName}`.trim(), company: m.business })).sort((a, b) => byName(a.name, b.name))} />
          </div>
          <div>
            <h2 className="text-h2xs text-fg">Members</h2>
            {rows.length === 0 && <p className="mt-4 text-[19px]">None yet.</p>}
            <ul className="mt-4 divide-y divide-line border-y border-line empty:hidden">
              {rows.map((m) => (
                <li key={m.id} className="py-5">
                  <p className="break-words text-[21px] font-semibold text-fg">{m.name}{m.company && <span className="font-normal">, {m.company}</span>}</p>
                  <p className="break-words text-[17px]">{PLANS[m.plan]}, {m.email}. {!m.active ? 'Turned off.' : m.ready ? 'Signed up.' : 'Hasn’t set a password yet.'}</p>
                  <p className="text-[18px] text-fg">Rooms this month: <strong>{h(m.booked)} hours</strong> booked, {h(m.free)} {m.main ? `free hours used from ${m.main}` : `of ${rules.plans[m.plan].hours} free hours used`}.</p>
                  <p className="text-[18px]">Onboarding: {m.steps} of {STEPS.flatMap((x) => x.steps).length} steps done.</p>
                  <Link href={`/staff/members/${m.id}`} className="inline-flex min-h-[48px] items-center text-[17px] font-semibold text-link underline underline-offset-4">Open<span className="sr-only"> {m.name}</span></Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </Section>
    </>
  );
}
