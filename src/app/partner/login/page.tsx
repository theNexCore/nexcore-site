import { redirect } from 'next/navigation';
import { PartnerLogin } from '@/components/partner/Forms';
import { Section } from '@/components/Section';
import { site } from '@/data/site';
import { currentPartner } from '@/lib/partner';

export const dynamic = 'force-dynamic';

export default async function PartnerLoginPage() {
  if (await currentPartner()) redirect('/partner');
  return (
    <Section innerClassName="!max-w-[520px]">
      <h1 className="mb-8 text-h2sm text-fg">Partner sign in</h1>
      <PartnerLogin />
      <p className="mt-8 text-[18px]">Partner logins are by invitation. Forgot your password? Call <a href={`tel:${site.phones[0].tel}`} className="font-semibold text-link underline underline-offset-4">{site.phones[0].number}</a> for a new link.</p>
    </Section>
  );
}
