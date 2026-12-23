import { Numbers } from '@/components/partner/Numbers';
import { Section } from '@/components/Section';
import { partnerNumbers, requirePartner } from '@/lib/partner';
import { partnerLogout } from './actions';

export default async function PartnerHome() {
  const me = await requirePartner();
  return (
    <Section>
      <div className="flex flex-wrap items-baseline justify-between gap-x-8"><h1 className="text-h2sm text-fg">NexCore today</h1><form action={partnerLogout}><button type="submit" className="min-h-[48px] text-[18px] font-semibold text-fg underline underline-offset-4">Sign out {me.name.split(' ')[0]}</button></form></div>
      <Numbers n={await partnerNumbers()} />
    </Section>
  );
}
