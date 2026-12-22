import { MemberBar } from '@/components/member/MemberBar';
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
    <><MemberBar at="/member/profile" /><Section className="scroll-mt-40">
      <h1 className="text-h2sm text-fg">Your profile</h1>
      <p className="mb-10 mt-3 text-[20px] text-fg">{need.length ? `Still missing: ${need.join(', ')}.` : 'All set. Thank you.'}</p>
      <ProfileForm answers={p.answers} photo={p.photo} logo={p.logo} action={saveMine} />
    </Section></>
  );
}
