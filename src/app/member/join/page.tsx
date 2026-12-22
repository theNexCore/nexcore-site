import { Section } from '@/components/Section';
import { MemberJoin } from '@/components/member/Forms';

export default function MemberJoinPage() {
  return (
    <Section innerClassName="!max-w-[520px]">
      <h1 className="text-h2sm text-fg">Welcome to NexCore</h1>
      <p className="mb-8 mt-3 text-[19px]">Set your password and you&rsquo;re in.</p>
      <MemberJoin />
    </Section>
  );
}
