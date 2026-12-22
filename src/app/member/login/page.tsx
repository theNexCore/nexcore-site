import { redirect } from 'next/navigation';
import { Section } from '@/components/Section';
import { MemberLogin } from '@/components/member/Forms';
import { site } from '@/data/site';
import { currentMember } from '@/lib/member-auth';
import { dbReady } from '@/lib/staff/db';

export const dynamic = 'force-dynamic';

export default async function MemberLoginPage() {
  if (await currentMember()) redirect('/member');
  return (
    <Section innerClassName="!max-w-[520px]">
      <h1 className="text-h2sm text-fg">Member sign in</h1>
      <p className="mb-8 mt-3 text-[19px]">Book rooms and see your hours.</p>
      {dbReady() ? <MemberLogin /> : <p className="border-l-[5px] border-red pl-4 text-[19px] text-fg">Member sign-in isn&rsquo;t open yet.</p>}
      <p className="mt-8 text-[17px]">Need a login or a new password? Call <a href={`tel:${site.phones[0].tel}`} className="font-semibold text-link underline underline-offset-4">{site.phones[0].number}</a>.</p>
    </Section>
  );
}
