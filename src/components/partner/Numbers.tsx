import { usd } from '@/lib/money';
import type { Numbers as N } from '@/lib/partner';

export function Numbers({ n }: { n: N }) {
  return (
    <>
      <dl className="mt-8 grid gap-x-10 gap-y-8 border-y border-line py-8 sm:grid-cols-3">
        {([['Offices rented', `${n.rented} of ${n.offices}`], ['Coworking members', String(n.coworking)], ['All members', String(n.members)]] as const).map(([k, v]) => <div key={k}><dt className="text-[20px]">{k}</dt><dd className="mt-1 font-sora text-[52px] font-semibold leading-tight text-fg">{v}</dd></div>)}
      </dl>
      <h2 className="mt-10 text-h2xs text-fg">Money in the bank</h2>
      {n.bank ? <><p className="mt-5 break-words font-sora text-[clamp(48px,9vw,84px)] font-semibold leading-none text-fg">{usd(n.bank.cents)}</p><p className="mt-4 text-[22px]">As of {n.bank.day}</p></> : <p className="mt-5 text-[20px]">Nothing has been put in yet.</p>}
    </>
  );
}
