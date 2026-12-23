import { Numbers } from '@/components/partner/Numbers';
import { Section } from '@/components/Section';
import { BankForm, PartnerInvite } from '@/components/staff/BankForm';
import { Bar } from '@/components/staff/Bar';
import { usd } from '@/lib/money';
import { partnerNumbers } from '@/lib/partner';
import { requireOwner } from '@/lib/staff/auth';
import { sql } from '@/lib/staff/db';
import { today } from '@/lib/ticker';
import { removeBalance, removePartner } from './actions';

/** What a business partner sees, the bank amount an owner puts in, and who has a login. */
export default async function PartnerView() {
  const me = await requireOwner();
  const [n, rows, partners] = await Promise.all([
    partnerNumbers(),
    sql<{ id: number; amount: string; day: string }>`SELECT id, amount::text, to_char(as_of, 'FMMonth FMDD, YYYY') AS day FROM bank_balances ORDER BY as_of DESC, id DESC LIMIT 24`,
    sql<{ id: number; name: string; email: string; ready: boolean }>`SELECT id, name, email, password_hash IS NOT NULL AS ready FROM partners ORDER BY lower(name)`,
  ]);
  const small = 'min-h-[48px] text-[17px] font-semibold text-fg underline underline-offset-4';
  return (
    <>
      <Bar me={me} />
      <Section>
        <h1 className="text-h2sm text-fg">Partner view</h1>
        <p className="mt-3 max-w-[70ch] text-[18px]">This is all a business partner sees when they sign in at thenexcore.com/partner.</p>
        <Numbers n={n} />
        <h2 className="mb-5 mt-14 text-h2xs text-fg">Put in a new amount</h2>
        <BankForm today={today()} />
        {rows.length > 0 && <ul className="mt-8 max-w-[860px] divide-y divide-line border-y border-line">{rows.map((r) => <li key={r.id} className="flex flex-wrap items-center justify-between gap-x-6 py-2 text-[18px]"><span><strong className="text-fg">{usd(Number(r.amount))}</strong>, {r.day}</span><form action={removeBalance}><input type="hidden" name="id" value={r.id} /><button type="submit" className={small}>Remove</button></form></li>)}</ul>}
        <h2 className="mt-16 text-h2xs text-fg">Partner logins</h2>
        <p className="mb-5 mt-2 max-w-[70ch] text-[18px]">Any email works. We send them an invite and they set their own password. Nobody gets in without one.</p>
        <PartnerInvite>Send the invite</PartnerInvite>
        {partners.length > 0 && (
          <ul className="mt-8 max-w-[860px] divide-y divide-line border-y border-line">
            {partners.map((p) => (
              <li key={p.id} className="py-5">
                <p className="break-words text-[20px] font-semibold text-fg">{p.name}</p>
                <p className="mb-3 break-words text-[17px]">{p.email}. {p.ready ? 'Has joined.' : 'Invited, hasn’t joined yet.'}</p>
                <PartnerInvite name={p.name} email={p.email}>{p.ready ? 'New password link' : 'Send it again'}</PartnerInvite>
                <form action={removePartner}><input type="hidden" name="id" value={p.id} /><button type="submit" className={small}>Take away their login</button></form>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </>
  );
}
