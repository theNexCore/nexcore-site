import Link from 'next/link';
import { Section } from '@/components/Section';
import { Button } from '@/components/Button';
import { Bar } from '@/components/staff/Bar';
import { billingSetting, comingUp } from '@/lib/billing';
import { usd } from '@/lib/money';
import { requireOwner } from '@/lib/staff/auth';
import { sql } from '@/lib/staff/db';
import { chargeAction, setBilling } from './actions';

const STATE: Record<string, string> = { new: 'Going out next', sending: 'Charging now', paid: 'Paid', declined: 'Card declined, trying again tomorrow', billed: 'Bill sent, not paid yet', stuck: 'Needs you', canceled: 'Canceled' };
const day = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString('en-US', { timeZone: 'UTC', month: 'long', day: 'numeric' });
type Charge = { id: number; client: number; name: string; place: string; what: string; cents: number; due: string; state: string; note: string; paused: boolean; forgiven: boolean };

export default async function Billing() {
  const me = await requireOwner();
  const get = (open: boolean) => sql<Charge>`
    SELECT c.id, c.customer_id AS client, coalesce(nullif(p.company, ''), p.name) AS name, l.name AS place, c.what, c.cents, to_char(c.due, 'YYYY-MM-DD') AS due, c.state, c.note, c.suspended_at IS NOT NULL AND c.forgiven_at IS NULL AS paused, c.forgiven_at IS NOT NULL AS forgiven
    FROM charges c JOIN customers p ON p.id = c.customer_id JOIN square_locations l ON l.id = c.location_id WHERE (c.state IN ('paid', 'canceled')) = ${!open} ORDER BY c.due DESC, c.id DESC LIMIT 100`;
  const [on, next, open, done] = await Promise.all([billingSetting(), comingUp(31), get(true), get(false)]);
  const list = 'mt-4 divide-y divide-line border-y border-line';
  const b = 'min-h-[48px] text-[17px] font-semibold text-fg underline underline-offset-4';
  const act = (id: number, to: string, t: string) => <form key={to} action={chargeAction}><input type="hidden" name="id" value={id} /><input type="hidden" name="to" value={to} /><button type="submit" className={b}>{t}</button></form>;
  const who = (c: { client: number; name: string }) => <Link href={`/staff/customers/${c.client}`} className="text-[20px] font-semibold text-link underline underline-offset-4">{c.name}</Link>;
  return (
    <>
      <Bar me={me} />
      <Section>
        <h1 className="text-h2sm text-fg">Billing</h1>
        <div className="mt-6 max-w-[760px] border-y border-line py-7">
          <h2 className="text-h2xs text-fg">Automatic billing: {on ? 'on' : 'off'}</h2>
          <p className="mb-5 mt-3 text-[18px]">On each due date, every service you put on auto bill is charged to the client&rsquo;s saved card, and each business gets its own share. No card? Square emails them a bill. If a card is declined, they get a notice and it&rsquo;s tried again for 3 days. Still unpaid, and their membership is paused until they pay. This only runs on the live site.</p>
          <form action={setBilling}><input type="hidden" name="on" value={on ? 'no' : 'yes'} /><Button type="submit" variant={on ? 'ghost' : 'red'}>{on ? 'Turn it off' : 'Turn it on'}</Button></form>
        </div>

        {open.length > 0 && <>
          <h2 className="mt-14 text-h2xs text-fg">Not paid yet</h2>
          <ul className={list}>
            {open.map((c) => (
              <li key={c.id} className="py-5">
                <div className="flex flex-wrap items-baseline justify-between gap-x-6">{who(c)}<strong className="text-[20px] text-fg">{usd(c.cents)}</strong></div>
                <p className="break-words text-[17px]">{c.what}. {c.place}, due {day(c.due)}.</p>
                <p className="text-[17px] text-fg">{STATE[c.state]}.{c.note && ` ${c.note}`}</p>
                {c.paused && <p className="text-[17px] font-semibold text-[#C8000C]">Membership paused.</p>}
                {c.forgiven && <p className="text-[17px] font-semibold text-fg">You let them stay in.</p>}
                <div className="flex flex-wrap gap-x-7">
                  {c.paused && act(c.id, 'restore', 'Let them back in')}
                  {c.forgiven && act(c.id, 'suspend', 'Pause them again')}
                  {(c.state === 'stuck' || c.state === 'declined') && act(c.id, 'retry', 'Try again now')}
                  {['stuck', 'declined', 'billed'].includes(c.state) && act(c.id, 'paid', 'They paid another way')}
                  {['new', 'stuck', 'declined'].includes(c.state) && act(c.id, 'cancel', 'Let it go')}
                </div>
              </li>
            ))}
          </ul>
        </>}

        <h2 className="mt-14 text-h2xs text-fg">Coming up in the next month</h2>
        {next.length === 0 ? <p className="mt-3 text-[18px]">Nothing on auto bill yet. Open a client under <Link href="/staff/customers" className="font-semibold text-link underline underline-offset-4">Customers</Link> and put a service on auto bill.</p> : (
          <ul className={list}>{next.map((c) => <li key={`${c.line}-${c.day}`} className="flex flex-wrap items-baseline justify-between gap-x-6 py-4"><div className="min-w-0">{who(c)}<p className="break-words text-[17px]">{c.what}. {c.place}, due {day(c.day)}.</p></div><strong className="text-[20px] text-fg">{usd(c.value)}</strong></li>)}</ul>
        )}

        {done.length > 0 && <>
          <h2 className="mt-14 text-h2xs text-fg">Done</h2>
          <ul className={list}>{done.map((c) => <li key={c.id} className="flex flex-wrap items-baseline justify-between gap-x-6 py-4"><div className="min-w-0">{who(c)}<p className="break-words text-[17px]">{c.what}. {c.place}, due {day(c.due)}. {STATE[c.state]}.{c.note && ` ${c.note}.`.replace('..', '.')}</p></div><strong className="text-[20px] text-fg">{usd(c.cents)}</strong></li>)}</ul>
        </>}
      </Section>
    </>
  );
}
