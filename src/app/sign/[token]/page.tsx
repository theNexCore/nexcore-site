import type { Metadata } from 'next';
import { Section } from '@/components/Section';
import { Signing } from '@/components/agreement/Signing';
import { ARBITRATION_NOTICE } from '@/data/agreement';
import { openByKey } from '@/lib/agreement';
import { dbReady } from '@/lib/staff/db';

export const metadata: Metadata = { title: 'Membership agreement', robots: { index: false, follow: false }, referrer: 'no-referrer' };
export const dynamic = 'force-dynamic';

export default async function Sign({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const a = dbReady() ? await openByKey(token) : null;
  if (!a) return <Section><h1 className="text-h2sm text-fg">This link has expired.</h1><p className="mt-4 text-[20px]">Ask us to open it again, or sign in and open it from your back office.</p></Section>;
  return <Signing signed={Boolean(a.signed_at)} token={token} body={a.body} had={Object.fromEntries(Object.entries(a.initials).map(([k, m]) => [k, m.ink]))} notice={ARBITRATION_NOTICE} back={a.with_staff ? `/staff/members/${a.member_id}` : '/member/agreement'} />;
}
