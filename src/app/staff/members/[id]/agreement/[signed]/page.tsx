import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Sheet } from '@/components/agreement/Paper';
import { Section } from '@/components/Section';
import { Bar } from '@/components/staff/Bar';
import { PrintButton } from '@/components/staff/PrintButton';
import { signedBy } from '@/lib/agreement';
import { requireStaff } from '@/lib/staff/auth';

export default async function Copy({ params }: { params: Promise<{ id: string; signed: string }> }) {
  const me = await requireStaff();
  const { id, signed } = await params;
  const a = /^\d{1,9}$/.test(id) ? (await signedBy(Number(id))).find((x) => String(x.id) === signed) : null;
  if (!a) notFound();
  return <><div className="print:hidden"><Bar me={me} /></div><Section className="agr-desk print:!bg-white print:!p-0" innerClassName="print:!max-w-none print:!p-0"><div className="mb-10 flex flex-wrap items-center gap-6 print:hidden"><PrintButton /><Link href={`/staff/members/${id}`} className="inline-flex min-h-[48px] items-center text-[17px] font-semibold text-link underline underline-offset-4">Back to {a.body.name}</Link></div><Sheet a={a} /></Section></>;
}
