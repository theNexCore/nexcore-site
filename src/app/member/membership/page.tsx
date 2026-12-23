import { MemberBar } from '@/components/member/MemberBar';
import { ButtonLink } from '@/components/Button';
import { Section } from '@/components/Section';
import { getBill, invoicePath } from '@/lib/invoice';
import { requireMember } from '@/lib/member-auth';
import { clientOf, getMemberships } from '@/lib/memberships';
import { monthName, monthNow, usd } from '@/lib/money';
import { getRules, PLANS, poolOf } from '@/lib/rooms';

const PER = { once: '', month: ' a month', year: ' a year' } as Record<string, string>;

export default async function MyMembership() {
  const me = await requireMember();
  const month = monthNow();
  const [all, rules, pool, client] = await Promise.all([getMemberships(), getRules(), poolOf(me.id), clientOf(me.email)]);
  const bill = client ? await getBill(client, month) : null;
  const m = all[me.plan];
  const hours = rules.plans[pool?.plan ?? me.plan].hours;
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
