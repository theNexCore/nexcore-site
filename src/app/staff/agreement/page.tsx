import Link from 'next/link';
import { Button } from '@/components/Button';
import { Section } from '@/components/Section';
import '@/components/agreement/look.css';
import { Bar } from '@/components/staff/Bar';
import { ARBITRATION_NOTICE, LETTER, PARTS, VERSION } from '@/data/agreement';
import { approved, isDraft, spots } from '@/lib/agreement';
import { PLANS } from '@/lib/rooms';
import { requireOwner } from '@/lib/staff/auth';
import { sql } from '@/lib/staff/db';
import { approveAgreement } from './actions';

const day = (d: Date | string) => new Date(d).toLocaleDateString('en-US', { timeZone: 'America/Chicago', month: 'long', day: 'numeric' });

export default async function AgreementPage() {
  const me = await requireOwner();
  const now = await approved();
  const draft = isDraft(now);
  const people = now ? await sql<{ id: number; name: string; signed: Date | null; asked: Date | null }>`
    SELECT m.id, m.name, (SELECT max(signed_at) FROM agreements a WHERE a.member_id = m.id AND a.version = ${now.version}) AS signed, (SELECT sent_at FROM agreement_notices n WHERE n.member_id = m.id AND n.version = ${now.version} AND n.kind = 'start') AS asked
    FROM member_accounts m WHERE m.active AND m.plan <> 'staff' ORDER BY lower(m.name)` : [];
  return (
    <>
      <Bar me={me} />
      <Section>
        <h1 className="text-h2sm text-fg">Membership agreement</h1>
        <div className="mt-6 max-w-[760px] border-y border-line py-7">
          <h2 className="text-h2xs text-fg">{!now ? 'Waiting for your OK' : draft ? 'You have a newer version to approve' : 'In use'}</h2>
          <p className="mb-5 mt-3 text-[18px]">{draft ? `Read version ${VERSION} below. Nobody can sign it until you approve it. Once you do, members are asked to accept it, and they have 14 days.` : `Version ${now!.version}, approved by ${now!.by} on ${day(now!.at)}.`} The first notice goes out only once the new site is live.</p>
          {draft && <form action={approveAgreement}><Button type="submit" variant="red" size="lg">Approve version {VERSION}</Button></form>}
        </div>
        {now && <><h2 className="mt-14 text-h2xs text-fg">Who&rsquo;s signed</h2>{people.length ? <ul className="mt-4 max-w-[760px] divide-y divide-line border-y border-line">{people.map((p) => <li key={p.id} className="flex flex-wrap justify-between gap-x-6 py-4 text-[18px]"><Link href={`/staff/members/${p.id}`} className="font-semibold text-link underline underline-offset-4">{p.name}</Link><span>{p.signed ? `Signed ${day(p.signed)}` : p.asked ? `Has until ${day(new Date(p.asked.getTime() + 14 * 86_400_000))}` : 'Not signed'}</span></li>)}</ul> : <p className="mt-3 text-[18px]">No members yet.</p>}</>}
        <h2 className="mt-16 text-h2xs text-fg">What it says</h2>
        <p className="mt-3 max-w-[760px] text-[18px]">The first page is made for each member: their level, their price and what they get. There are {spots(PARTS).length} places to initial after it, or one less without an office.</p>
        <div className="mt-8 max-w-[860px] border-l-[10px] border-red pl-6 sm:pl-10">
          <h3 className="agr-head text-[40px] text-navy">A letter from the founder</h3>
          <details className="mt-3"><summary className="min-h-[48px] cursor-pointer text-[18px] font-semibold text-link">Read your letter</summary><div className="space-y-3 text-[18px]">{LETTER.map((l, i) => <p key={i}>{l}</p>)}</div></details>
          {PARTS.map((p) => (
            <section key={p.id} className="mt-10"><h3 className="agr-head text-[40px] text-navy">{p.title}</h3>{p.plans && <p className="text-[17px]">Only for: {p.plans.map((x) => PLANS[x]).join(', ')}</p>}{p.lead && <p className="mt-2 text-[19px] font-semibold text-fg">{p.lead}</p>}
              <ul className="mt-3 divide-y divide-line border-y border-line">{p.points.map((x, i) => <li key={i} className="py-3 text-[18px] text-fg">{x}{p.each && <strong className="ml-3 whitespace-nowrap text-[#C8000C]">Initials</strong>}</li>)}</ul>{p.initial && <p className="mt-2 text-right text-[18px] font-semibold text-[#C8000C]">Initials</p>}</section>
          ))}
          <section className="mt-10"><h3 className="agr-head text-[40px] text-navy">Sign here.</h3><p className="mt-3 text-[18px] font-bold text-fg">{ARBITRATION_NOTICE}</p><p className="mt-2 text-[18px]">Printed name, signature, date and time.</p></section>
        </div>
      </Section>
    </>
  );
}
