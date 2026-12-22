import { Section } from '@/components/Section';
import { JoinForm } from '@/components/staff/Forms';

export default function JoinPage() {
  return (
    <Section innerClassName="!max-w-[520px]">
      <h1 className="text-h2sm text-fg">Set your password</h1>
      <p className="mb-8 mt-3 text-[19px]">Then you&rsquo;re in the NexCore back office.</p>
      <JoinForm />
    </Section>
  );
}
