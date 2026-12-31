import Link from 'next/link';
import { Section } from '@/components/Section';
import { Button } from '@/components/Button';
import { Bar } from '@/components/staff/Bar';
import { field, label } from '@/components/staff/styles';
import { usd } from '@/lib/money';
import { squareAccounts } from '@/lib/square';
import { requireStaff } from '@/lib/staff/auth';
import { sql } from '@/lib/staff/db';
import { retryCrm, type Submission } from '@/lib/submissions';
import { notSpam, startFromInbox, updateMessage } from './actions';

const VIEWS = { open: 'To do', done: 'Done', all: 'Everything', spam: 'Spam' } as const;
const STATUS = { new: 'New', working: 'Working on it', done: 'Done' } as const;
/** Forms that lead to a Square payment. */
const PAID = ['Day pass', 'Membership signup'];
const nice = (k: string) => k.replace(/_/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, (c) => c.toUpperCase()).replace(/^Sms/, 'Text').replace(/ (Consent)$/, ' messages OK');
const show = (v: unknown) => (v === true ? 'Yes' : v === false ? 'No' : String(v));

export default async function Inbox({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const me = await requireStaff();
  const q = (await searchParams).view;
  const view = q === 'done' || q === 'all' || q === 'spam' ? q : 'open';
  await retryCrm();
  // A payment counts for a form when the email matches and it came within three days after.
  const rows = await sql<Submission & { when: string; by: string | null; paid: number | null; paid_at: string | null }>`
    SELECT m.*, to_char(m.at AT TIME ZONE 'America/Chicago', 'Dy, Mon FMDD, FMHH12:MI AM') AS when, s.name AS by, p.amount AS paid, to_char(p.at AT TIME ZONE 'America/Chicago', 'Mon FMDD, FMHH12:MI AM') AS paid_at
    FROM submissions m LEFT JOIN staff s ON s.id = m.handled_by
    LEFT JOIN LATERAL (
      SELECT amount - refunded AS amount, at FROM square_payments
      WHERE m.email <> '' AND m.form = ANY(${PAID}) AND status = 'COMPLETED' AND at BETWEEN m.at - interval '5 minutes' AND m.at + interval '3 days'
        AND (email = m.email OR square_customer IN (SELECT sc.id FROM square_customers sc JOIN customers c ON c.id = sc.customer_id WHERE lower(c.email) = m.email))
      ORDER BY at LIMIT 1) p ON true
    WHERE (${view} = 'spam') = m.spam AND (${view} IN ('all', 'spam') OR (${view} = 'done') = (m.status = 'done'))
    ORDER BY m.at DESC LIMIT 200`;
  const square = squareAccounts().length > 0;
  return (
    <>
      <Bar me={me} />
      <Section>
        <h1 className="text-h2sm text-fg">Inbox</h1>
        <p className="mt-3 text-[19px]">{view === 'spam' ? 'Sales pitches and bots, kept here instead of the inbox. Nothing here was emailed or sent to the CRM.' : 'Everything people send through the website.'}</p>
        <nav aria-label="Show" className="mt-6 flex flex-wrap gap-3">
          {Object.entries(VIEWS).map(([k, v]) => (
            <Link key={k} href={k === 'open' ? '/staff/inbox' : `/staff/inbox?view=${k}`} aria-current={k === view ? 'page' : undefined} className={`inline-flex min-h-[48px] items-center rounded-pill border-2 border-navy px-6 text-[17px] font-semibold ${k === view ? 'bg-navy text-white' : 'text-navy'}`}>{v}</Link>
          ))}
        </nav>
        {rows.length === 0 ? <p className="mt-10 text-[19px]">Nothing here.</p> : (
          <ul className="mt-8 divide-y divide-line border-y border-line">
            {rows.map((m) => (
              <li key={m.id} className="grid gap-6 py-8 lg:grid-cols-[1fr_340px] lg:gap-12">
                <div className="min-w-0">
                  <p className="text-[17px]"><strong className="text-fg">{m.form}</strong>, {m.when}</p>
                  <p className="mt-1 break-words text-[24px] font-semibold leading-tight text-fg">{m.name || 'No name given'}{m.company && <span className="font-normal">, {m.company}</span>}</p>
                  <p className="mt-2 flex flex-wrap gap-x-6 text-[18px]">
                    {m.email && <a href={`mailto:${m.email}`} className="inline-flex min-h-[44px] items-center break-all font-semibold text-link underline underline-offset-4">{m.email}</a>}
                    {m.phone && <a href={`tel:${m.phone.replace(/[^\d+]/g, '')}`} className="inline-flex min-h-[44px] items-center font-semibold text-link underline underline-offset-4">{m.phone}</a>}
                  </p>
                  {PAID.includes(m.form) && (
                    <p className={`mt-3 border-l-[5px] pl-4 text-[19px] font-semibold text-fg ${m.paid !== null ? 'border-navy' : 'border-red'}`}>
                      {m.paid !== null ? `Paid ${usd(m.paid)} on ${m.paid_at}.` : square ? 'No payment found in Square.' : 'Square isn’t connected, so I can’t tell if this was paid.'}
                    </p>
                  )}
                  <dl className="mt-4 space-y-2 text-[18px]">
                    {Object.entries(m.fields).filter(([, v]) => v !== '').map(([k, v]) => <div key={k}><dt className="inline font-semibold text-fg">{nice(k)}: </dt><dd className="inline whitespace-pre-wrap break-words">{show(v)}</dd></div>)}
                  </dl>
                  {m.spam && (
                    <p className="mt-3 border-l-[5px] border-red pl-4 text-[18px] font-semibold text-fg">
                      Filed as spam: {m.spam_reason || 'looked like a sales pitch'}.
                    </p>
                  )}
                  <p className="mt-4 text-[16px]">
                    {m.spam && m.crm_state !== 'sent' ? 'Not sent to the CRM.' : m.crm_state === 'sent' ? (m.crm_number ? `In the CRM as C-${m.crm_number}.` : 'In the CRM, waiting for review.') : m.crm_state === 'waiting' ? 'Not in the CRM yet. It tries again each time this page opens.' : 'Sent from the preview, so it wasn’t added to the CRM.'}
                  </p>
                </div>
                <div className="space-y-6">
                {m.email && ['Membership signup', 'Office enquiry', 'Tour request', 'Day pass'].includes(m.form) && (
                  <form action={startFromInbox}><input type="hidden" name="id" value={m.id} /><Button type="submit" variant="red" size="lg">Start onboarding →</Button></form>
                )}
                {m.spam && (
                  <form action={notSpam}><input type="hidden" name="id" value={m.id} /><Button type="submit" variant="ghost" size="lg">Not spam: move to inbox</Button></form>
                )}
                <form action={updateMessage} className="space-y-3">
                  <input type="hidden" name="id" value={m.id} />
                  <label className={label}>Status<select name="status" defaultValue={m.status} className={field}>{Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
                  <label className={label}>Notes<textarea name="note" rows={2} maxLength={2000} defaultValue={m.note} className={field} /></label>
                  <Button type="submit" variant="ghost">Save</Button>
                  {m.by && <p className="text-[16px]">Last updated by {m.by}</p>}
                </form>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </>
  );
}
