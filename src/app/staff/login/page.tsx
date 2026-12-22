import { redirect } from 'next/navigation';
import { Section } from '@/components/Section';
import { LoginForm } from '@/components/staff/Forms';
import { currentStaff } from '@/lib/staff/auth';
import { dbReady } from '@/lib/staff/db';

export const dynamic = 'force-dynamic';

export default async function LoginPage() {
  if (await currentStaff()) redirect('/staff');
  return (
    <Section innerClassName="!max-w-[520px]">
      <h1 className="text-h2sm text-fg">Staff sign in</h1>
      <p className="mb-8 mt-3 text-[19px]">For the NexCore team.</p>
      {dbReady() ? <LoginForm /> : <p className="border-l-[5px] border-red pl-4 text-[19px] text-fg">The staff login is built, but its database isn&rsquo;t connected yet.</p>}
    </Section>
  );
}
