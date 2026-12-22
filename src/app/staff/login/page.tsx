import { redirect } from 'next/navigation';
import { Section } from '@/components/Section';
import { LoginForm } from '@/components/staff/Forms';
import { currentStaff } from '@/lib/staff/auth';
import { googleReady } from '@/lib/staff/google';
import { dbReady } from '@/lib/staff/db';

export const dynamic = 'force-dynamic';

const NO: Record<string, string> = { google: 'That didn’t work. Use your thenexcore.com Google account.', list: 'You’re not on the staff list yet. Ask Jim to add you.' };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ no?: string }> }) {
  if (await currentStaff()) redirect('/staff');
  const no = NO[(await searchParams).no ?? ''];
  return (
    <Section innerClassName="!max-w-[520px]">
      <h1 className="text-h2sm text-fg">Staff sign in</h1>
      <p className="mb-8 mt-3 text-[19px]">For the NexCore team.</p>
      {no && <p role="alert" className="mb-6 border-l-[5px] border-red pl-4 text-[19px] font-semibold text-fg">{no}</p>}
      {dbReady() && googleReady() ? <a href="/staff/google" className="flex min-h-[60px] w-full items-center justify-center rounded-pill bg-red px-8 text-[19px] font-semibold text-white">Sign in with Google</a> : dbReady() ? <LoginForm /> : <p className="border-l-[5px] border-red pl-4 text-[19px] text-fg">The staff login is built, but its database isn&rsquo;t connected yet.</p>}
    </Section>
  );
}
