import { Section } from '@/components/Section';
import { Bar } from '@/components/staff/Bar';
import { MembershipForm } from '@/components/staff/MembershipForm';
import { Button } from '@/components/Button';
import { field, label } from '@/components/staff/styles';
import { setFounding } from './actions';
import { foundingLeft, getMemberships } from '@/lib/memberships';
import { usd } from '@/lib/money';
import { getRules, PLANS, type PlanId } from '@/lib/rooms';
import { requireOwner } from '@/lib/staff/auth';

export default async function Memberships() {
  const me = await requireOwner();
  const [all, rules, left] = await Promise.all([getMemberships(), getRules(), foundingLeft()]);
  return (
    <>
      <Bar me={me} />
      <Section>
        <h1 className="text-h2sm text-fg">Memberships</h1>
        <p className="mt-3 max-w-[70ch] text-[19px]">What each membership costs and what comes with it. Members see their own list when they sign in. The public website keeps its own wording, except Elevate and Ignite: each one goes on the website when it has a price and at least one thing it includes.</p>
        <form action={setFounding} className="mt-7 flex max-w-[640px] flex-wrap items-end gap-4"><label className={`${label} w-[220px]`}>Founding spots left<input key={left} name="left" type="number" min={0} max={100} required defaultValue={left} className={field} /></label><Button type="submit" variant="ghost">Save</Button><p className="w-full text-[17px]">{left ? 'At zero, the $149 Nonprofit Membership takes its place on the website.' : 'Founding is sold out. The Nonprofit Membership is on the website.'}</p></form>
        <div className="mt-8 divide-y divide-line border-y border-line">
          {(Object.keys(PLANS) as PlanId[]).map((p) => {
            const m = all[p], r = rules.plans[p];
            return (
              <details key={p}>
                <summary className="flex min-h-[76px] cursor-pointer flex-wrap items-center justify-between gap-x-8 gap-y-1 py-4"><span className="text-[22px] font-semibold text-fg">{PLANS[p]}</span><span className="text-[18px]">{[m.price === null ? 'No set price' : m.price ? `${usd(m.price)} a month` : 'Free', m.access ? '24/7 access' : 'No building access', p === 'addon' ? 'shares hours' : `${r.hours} free hours`].join(', ')}</span></summary>
                <MembershipForm key={JSON.stringify([m, r])} id={p} name={PLANS[p]} {...m} hours={r.hours} rate={r.memberRate} />
              </details>
            );
          })}
        </div>
      </Section>
    </>
  );
}
