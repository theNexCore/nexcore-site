import Link from 'next/link';
import { Button } from '@/components/Button';
import { MemberBar } from '@/components/member/MemberBar';
import { Section } from '@/components/Section';
import { approved, dealOf, priceOf, signedBy, stamp } from '@/lib/agreement';
import { getProfile, missing } from '@/lib/profiles';
import { requireMember } from '@/lib/member-auth';
import { signMine } from './actions';

export default async function MyAgreement({ searchParams }: { searchParams: Promise<{ call?: string }> }) {
  const me = await requireMember();
  const [now, mine, q] = await Promise.all([approved(), signedBy(me.id), searchParams]);
  const [deal, price, profile] = await Promise.all([dealOf(me.id), priceOf(me.id), getProfile(me.id)]);
  // New members sign at the end of onboarding, once their answers are in and their price is set.
  const ready = mine.length > 0 || (missing(profile, me.plan).length === 0 && Boolean(deal || price.known));
  const todo = ready && now && !mine.some((a) => a.version === now.version);
  return (
    <>
      <MemberBar at="/member/membership" />
      <Section className="scroll-mt-40">
        <h1 className="text-h2sm text-fg">Your agreement</h1>
        {todo && <div className="mt-8 max-w-[760px] rounded-card bg-navy p-7 text-white sm:p-9"><p className="text-[24px] font-semibold leading-snug">{mine.length ? 'We have a new agreement for you to accept.' : 'You have an agreement to read and sign.'}</p><p className="mt-2 text-[18px]">It takes a few minutes. You can do it right here with your finger.</p>{q.call && <p role="alert" className="mt-4 text-[19px] font-semibold">We need to set your price first. Please call us at 314.433.9330.</p>}<form action={signMine} className="mt-6"><Button type="submit" variant="red" size="lg">Read and sign it</Button></form></div>}
        {mine.length > 0 && <><h2 className="mt-12 text-h2xs text-fg">Your signed copies</h2><ul className="mt-4 max-w-[760px] divide-y divide-line border-y border-line">{mine.map((a) => <li key={a.id}><Link href={`/member/agreement/${a.id}`} className="block py-5"><span className="text-[20px] font-semibold text-link underline underline-offset-4">Membership agreement {a.version}</span><span className="block text-[17px]">Signed {stamp(a.signed_at!)}</span></Link></li>)}</ul></>}
        {!todo && !mine.length && <p className="mt-6 text-[19px]">{ready ? 'Nothing to sign yet.' : 'Your agreement will be here once your onboarding is finished. We’ll go through it with you.'}</p>}
      </Section>
    </>
  );
}
