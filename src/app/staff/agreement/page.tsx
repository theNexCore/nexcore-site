import Link from 'next/link';
import { Button } from '@/components/Button';
import { Section } from '@/components/Section';
import { Blank } from '@/components/agreement/Paper';
import { Bar } from '@/components/staff/Bar';
import { PrintButton } from '@/components/staff/PrintButton';
import { LETTER, PARTS, VERSION, type Part } from '@/data/agreement';
import { tiers } from '@/data/memberships';
import { approved, isDraft } from '@/lib/agreement';
import { requireOwner } from '@/lib/staff/auth';
import { sql } from '@/lib/staff/db';
import { approveAgreement } from './actions';

const tier = (id: string) => tiers.find((t) => t.id === id)!.includes;
const day = (d: Date | string) => new Date(d).toLocaleDateString('en-US', { timeZone: 'America/Chicago', month: 'long', day: 'numeric' });

/** Stands in for the first page, which is made for each member. */
const SAMPLE: Part = { id: 'membership', title: 'Your Membership', initial: true, lead: 'Their level and their price go here. It renews every month until they cancel.', points: tier('nexcore').map((t) => ({ t })) };

export default async function AgreementPage() {
  const me = await requireOwner();
  const now = await approved();
  const draft = isDraft(now);
  const people = now ? await sql<{ id: number; name: string; signed: Date | null; asked: Date | null }>`
    SELECT m.id, m.name, (SELECT max(signed_at) FROM agreements a WHERE a.member_id = m.id AND a.version = ${now.version}) AS signed, (SELECT sent_at FROM agreement_notices n WHERE n.member_id = m.id AND n.version = ${now.version} AND n.kind = 'start') AS asked
    FROM member_accounts m WHERE m.active AND m.plan <> 'staff' ORDER BY lower(m.name)` : [];
  return (
    <>
      <div className="print:hidden"><Bar me={me} /></div>
      <Section className="print:hidden">
        <h1 className="text-h2sm text-fg">Membership agreement</h1>
        <div className="mt-6 max-w-[760px] border-y border-line py-7">
          <h2 className="text-h2xs text-fg">{!now ? 'Waiting for your OK' : draft ? 'You have a newer version to approve' : 'In use'}</h2>
          <p className="mb-5 mt-3 text-[18px]">{draft ? `Read version ${VERSION} below. Nobody can sign it until you approve it. Once you do, members are asked to accept it, and they have 14 days.` : `Version ${now!.version}, approved by ${now!.by} on ${day(now!.at)}.`} The first notice goes out only once the new site is live.</p>
          {draft && <form action={approveAgreement}><Button type="submit" variant="red" size="lg">Approve version {VERSION}</Button></form>}
        </div>
        {now && <><h2 className="mt-14 text-h2xs text-fg">Who&rsquo;s signed</h2>{people.length ? <ul className="mt-4 max-w-[760px] divide-y divide-line border-y border-line">{people.map((p) => <li key={p.id} className="flex flex-wrap justify-between gap-x-6 py-4 text-[18px]"><Link href={`/staff/members/${p.id}`} className="font-semibold text-link underline underline-offset-4">{p.name}</Link><span>{p.signed ? `Signed ${day(p.signed)}` : p.asked ? `Has until ${day(new Date(p.asked.getTime() + 14 * 86_400_000))}` : 'Not signed'}</span></li>)}</ul> : <p className="mt-3 text-[18px]">No members yet.</p>}</>}
      </Section>
      <Section className="agr-desk print:!bg-white print:!p-0" innerClassName="print:!max-w-none print:!p-0">
        <div className="mb-8 print:hidden"><PrintButton /></div>
        <Blank parts={[SAMPLE, ...PARTS]} letter={LETTER} version={VERSION} />
      </Section>
    </>
  );
}
