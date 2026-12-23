import Link from 'next/link';
import { redirect } from 'next/navigation';
import { PayLogin } from '@/components/pay/Forms';
import { Section } from '@/components/Section';
import { site } from '@/data/site';
import { currentPayer } from '@/lib/payer';

export const dynamic = 'force-dynamic';

export default async function PayLoginPage() {
  if (await currentPayer()) redirect('/pay');
  return (
    <Section innerClassName="!max-w-[520px]">
      <h1 className="text-h2sm text-fg">Pay a bill</h1>
      <p className="mb-8 mt-3 text-[19px]">For the person who pays the bill for a member. Are you the member? <Link href="/member/login" className="font-semibold text-link underline underline-offset-4">Sign in here</Link>.</p>
      <PayLogin />
      <p className="mt-8 text-[17px]">Need a login or a new password? Call <a href={`tel:${site.phones[0].tel}`} className="font-semibold text-link underline underline-offset-4">{site.phones[0].number}</a>.</p>
    </Section>
  );
}
