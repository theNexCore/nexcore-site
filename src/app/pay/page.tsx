import { ButtonLink } from '@/components/Button';
import { Section } from '@/components/Section';
import { site } from '@/data/site';
import { usd } from '@/lib/money';
import { accountsFor, requirePayer } from '@/lib/payer';
import { payLogout } from './actions';

export const maxDuration = 60;
const day = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString('en-US', { timeZone: 'UTC', month: 'long', day: 'numeric' });

export default async function Pay() {
  const me = await requirePayer();
  const all = await accountsFor(me.id);
  return (
    <Section innerClassName="!max-w-[860px]">
      <div className="flex flex-wrap items-baseline justify-between gap-x-8"><h1 className="text-h2sm text-fg">Hi, {me.name.split(' ')[0]}</h1><form action={payLogout}><button type="submit" className="min-h-[48px] text-[17px] font-semibold text-fg underline underline-offset-4">Sign out</button></form></div>
      {all.map((a) => (
        <div key={a.id} className="mt-12">
          <h2 className="break-words text-h2xs text-fg">{a.name}</h2>
          {a.paused && <p role="status" className="mt-5 rounded-card bg-red p-6 text-[20px] font-semibold leading-snug text-white">This membership is paused because a bill wasn&rsquo;t paid. Pay what&rsquo;s past due and it comes back on.</p>}
          {a.bills.length === 0 ? <p className="mt-4 text-[20px]">Nothing to pay right now.</p> : (
            <ul className="mt-4 divide-y divide-line border-y border-line">
              {a.bills.map((b) => (
                <li key={b.id} className="flex flex-wrap items-center justify-between gap-x-8 gap-y-4 py-6">
                  <div className="min-w-0 flex-1 basis-[280px]"><p className="font-sora text-[32px] font-semibold leading-tight text-fg">{usd(b.owed)}</p><p className="mt-1 break-words text-[18px] text-fg">{b.title}</p><p className={b.late ? 'text-[17px] font-semibold text-[#C8000C]' : 'text-[17px]'}>{[b.place, b.due && (b.late ? `was due ${day(b.due)}` : `due ${day(b.due)}`)].filter(Boolean).join(', ')}</p></div>
                  {b.link ? <ButtonLink href={b.link} external variant="red" size="lg">Pay {usd(b.owed)}</ButtonLink> : <p className="text-[17px]">Pay it from the email Square sent you.</p>}
                </li>
              ))}
            </ul>
          )}
          <ButtonLink href={a.invoice} variant="ghost" className="mt-6">See this month&rsquo;s invoice</ButtonLink>
        </div>
      ))}
      <p className="mt-14 text-[17px]">You pay on Square&rsquo;s secure page. Questions? Call <a href={`tel:${site.phones[0].tel}`} className="font-semibold text-link underline underline-offset-4">{site.phones[0].number}</a>.</p>
    </Section>
  );
}
