import { Section } from '@/components/Section';
import { MemberBar } from '@/components/member/MemberBar';
import { ShareForm } from '@/components/member/ShareForm';
import { requireMember } from '@/lib/member-auth';
import { today } from '@/lib/ticker';

export default async function Share({ searchParams }: { searchParams: Promise<{ kind?: string }> }) {
  await requireMember();
  const kind = (await searchParams).kind === 'event' ? 'event' : 'win';
  return (
    <>
      <MemberBar at={kind === 'win' ? '/member/wins' : '/member/events'} />
      <Section className="scroll-mt-40" innerClassName="!max-w-[760px]">
        <h1 className="mb-8 text-h2sm text-fg">{kind === 'win' ? 'Share a win' : 'Send us your event'}</h1>
        <ShareForm kind={kind} today={today()} />
      </Section>
    </>
  );
}
