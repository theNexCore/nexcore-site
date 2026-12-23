import { Section } from '@/components/Section';
import { BankForm } from '@/components/staff/BankForm';
import { Bar } from '@/components/staff/Bar';
import { usd } from '@/lib/money';
import { requireBank } from '@/lib/staff/auth';
import { sql } from '@/lib/staff/db';
import { today } from '@/lib/ticker';
import { removeBalance } from './actions';

/** Money in the bank, as of a date. Owners put it in; a viewer sees the latest one and nothing else. */
export default async function Bank() {
  const me = await requireBank();
  const owner = me.role === 'owner';
  const rows = await sql<{ id: number; amount: string; day: string }>`SELECT id, amount::text, to_char(as_of, 'FMMonth FMDD, YYYY') AS day FROM bank_balances ORDER BY as_of DESC, id DESC LIMIT ${owner ? 24 : 1}`;
  const now = rows[0];
  return (
    <>
      <Bar me={me} />
      <Section>
        <h1 className="text-h2sm text-fg">Money in the bank</h1>
        {now ? <><p className="mt-6 break-words font-sora text-[clamp(44px,9vw,84px)] font-semibold leading-none text-fg">{usd(Number(now.amount))}</p><p className="mt-4 text-[22px]">As of {now.day}</p></> : <p className="mt-6 text-[20px]">Nothing has been put in yet.</p>}
        {owner && (
          <>
            <h2 className="mb-5 mt-14 text-h2xs text-fg">Put in a new amount</h2>
            <BankForm today={today()} />
            {rows.length > 0 && <><h2 className="mt-14 text-h2xs text-fg">What you&rsquo;ve put in</h2>
              <ul className="mt-4 max-w-[860px] divide-y divide-line border-y border-line">{rows.map((r) => <li key={r.id} className="flex flex-wrap items-center justify-between gap-x-6 py-2 text-[18px]"><span><strong className="text-fg">{usd(Number(r.amount))}</strong>, {r.day}</span><form action={removeBalance}><input type="hidden" name="id" value={r.id} /><button type="submit" className="min-h-[48px] text-[17px] font-semibold text-fg underline underline-offset-4">Remove</button></form></li>)}</ul></>}
          </>
        )}
      </Section>
    </>
  );
}
