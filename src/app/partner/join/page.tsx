import { PartnerJoin } from '@/components/partner/Forms';
import { Section } from '@/components/Section';

export default function PartnerJoinPage() {
  return <Section innerClassName="!max-w-[520px]"><h1 className="text-h2sm text-fg">Your partner account</h1><p className="mb-8 mt-3 text-[19px]">Set your password and you&rsquo;re in.</p><PartnerJoin /></Section>;
}
