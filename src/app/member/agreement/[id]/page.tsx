import { notFound } from 'next/navigation';
import { Sheet } from '@/components/agreement/Paper';
import { MemberBar } from '@/components/member/MemberBar';
import { Section } from '@/components/Section';
import { PrintButton } from '@/components/staff/PrintButton';
import { signedBy } from '@/lib/agreement';
import { requireMember } from '@/lib/member-auth';

export default async function MyCopy({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireMember();
  const { id } = await params;
  const a = (await signedBy(me.id)).find((x) => String(x.id) === id);
  if (!a) notFound();
  return <><div className="print:hidden"><MemberBar at="/member/membership" /></div><Section className="agr-desk print:!bg-white print:!p-0" innerClassName="print:!max-w-none print:!p-0"><div className="mb-10 print:hidden"><PrintButton /></div><Sheet a={a} /></Section></>;
}
