import Link from 'next/link';
import { Section } from '@/components/Section';
import { ProfileForm } from '@/components/member/ProfileForm';
import { requireMember } from '@/lib/member-auth';
import { getProfile, missing } from '@/lib/profiles';
import { saveMine } from '../actions';

export default async function MyProfile() {
  const me = await requireMember();
  const p = await getProfile(me.id);
  const need = missing(p);
  return (
    <Section className="scroll-mt-40">
      <Link href="/member" className="inline-flex min-h-[48px] items-center text-[17px] font-semibold text-link underline underline-offset-4">Back</Link>
      <h1 className="mt-1 text-h2sm text-fg">Your profile</h1>
      <p className="mb-10 mt-3 text-[20px] text-fg">{need.length ? `Still missing: ${need.join(', ')}.` : 'All set. Thank you.'}</p>
      <ProfileForm answers={p.answers} photo={p.photo} logo={p.logo} action={saveMine} />
    </Section>
  );
}
