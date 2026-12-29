import { MemberBar } from '@/components/member/MemberBar';
import { ButtonLink } from '@/components/Button';
import { Section } from '@/components/Section';
import { getBill, invoicePath } from '@/lib/invoice';
import { requireMember } from '@/lib/member-auth';
import { clientOf, getMemberships } from '@/lib/memberships';
import { monthName, monthNow, usd } from '@/lib/money';
import { getRules, PLANS, poolOf } from '@/lib/rooms';
import { offices as allOffices } from '@/data/coworking';
import { sql } from '@/lib/staff/db';

const PER = { once: '', month: ' a month', year: ' a year' } as Record<string, string>;

export default async function MyMembership() {
  const me = await requireMember();
  const month = monthNow();
  const [all, rules, pool, client] = await Promise.all([getMemberships(), getRules(), poolOf(me.id), clientOf(me.email)]);
  const bill = client ? await getBill(client, month) : null;
  const m = all[me.plan];
  const hours = rules.plans[pool?.plan ?? me.plan].hours;
  const [door] = await sql<{ code: string; ai_wanted: boolean | null; ai_email: string }>`SELECT door_code AS code, ai_wanted, ai_email FROM member_accounts WHERE id = ${me.id}`;
  const rooms = await sql<{ id: string; room_name: string }>`SELECT id, room_name FROM office_status WHERE member_id = ${me.id} ORDER BY id`;
  const mine = rooms.map((o) => allOffices.find((x) => x.id === o.id)?.name ?? o.id);
  const link = bill?.lines.length ? await invoicePath(bill.id, month) : null;
  return (
    <>
      <MemberBar at="/member/membership" />
      <Section className="scroll-mt-40">
        <p className="text-[19px]">Your membership</p>
        <h1 className="mt-1 text-h2sm text-fg">{PLANS[me.plan]}</h1>
        <ButtonLink href="/member/agreement" variant="ghost" className="mt-5">See my agreement</ButtonLink>
        <dl className="mt-8 grid gap-8 border-y border-line py-8 sm:grid-cols-2">
          <div><dt className="text-[17px]">Building access</dt><dd className="mt-1 font-sora text-[30px] font-semibold leading-tight text-fg">{m.access ? '24 hours a day, every day' : 'Not included'}</dd></div>
          <div><dt className="text-[17px]">Free room time each month</dt><dd className="mt-1 font-sora text-[30px] font-semibold leading-tight text-fg">{hours ? `${hours} hours` : 'None'}</dd>{me.plan === 'addon' && <dd className="text-[17px]">Shared with your main member</dd>}</div>
        </dl>
        {mine.length > 0 && <div className="mt-8 rounded-card bg-navy p-7 text-white"><p className="text-[19px]">Your office{mine.length > 1 ? 's' : ''}: {mine.join(' and ')}</p><p className="mt-2 text-[19px]">Door code</p><p className="font-sora text-[40px] font-semibold tracking-[0.2em]">{door?.code || 'Not set yet'}</p><p className="mt-2 text-[17px]">Press the Yale button, type your code, then press the check mark.</p>{rooms.some((r) => r.room_name) && <><p className="mt-5 text-[19px]">Google Home names</p><ul className="mt-1 text-[19px]">{rooms.map((r, i) => r.room_name && <li key={r.id}>{mine[i]}: <strong>“{r.room_name}”</strong></li>)}</ul><p className="mt-2 text-[17px]">Say the name so it only changes your office, like “turn off the lights in {rooms.find((r) => r.room_name)!.room_name}”. “Turn off all the lights” turns off the whole building.</p></>}</div>}
        {door?.ai_wanted && door.ai_email && <div className="mt-8 rounded-card border-2 border-navy p-7"><p className="text-[19px]">Your AI assistant</p><a href={`mailto:${door.ai_email}`} className="font-sora text-[26px] font-semibold text-link underline underline-offset-4 break-all">{door.ai_email}</a><p className="mt-2 text-[17px]">Email it whatever you need done.</p></div>}
        <div className="mt-12 grid gap-14 lg:grid-cols-2 lg:gap-20">
          {m.includes.length > 0 && (
            <div>
              <h2 className="text-h2xs text-fg">What you get</h2>
              <ul className="mt-4 divide-y divide-line border-y border-line">{m.includes.map((x) => <li key={x} className="break-words py-4 text-[19px] text-fg">{x}</li>)}</ul>
            </div>
          )}
          <div>
            <h2 className="text-h2xs text-fg">Your services in {monthName(month)}</h2>
            {!bill?.lines.length ? <p className="mt-4 text-[19px]">Nothing listed yet.</p> : (
              <>
                <ul className="mt-4 divide-y divide-line border-y border-line">
                  {bill.lines.map((l) => <li key={l.id} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 py-4"><div className="min-w-0"><p className="break-words text-[20px] font-semibold text-fg">{l.what}</p><p className="text-[17px]">{l.says || `Service provided by ${l.place ?? 'NexCore'}`}</p></div><p className="text-[19px] font-semibold text-fg">{l.comped ? 'Comped' : `${usd(l.value)}${PER[l.every] ?? ''}`}</p></li>)}
                </ul>
                {link && <ButtonLink href={link} variant="ghost" className="mt-6">See my invoice</ButtonLink>}
              </>
            )}
          </div>
        </div>
      </Section>
    </>
  );
}
