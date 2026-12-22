import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { InvoiceSheet } from '@/components/InvoiceSheet';
import { Section } from '@/components/Section';
import { PrintButton } from '@/components/staff/PrintButton';
import { openInvoice } from '@/lib/invoice';
import { dbReady } from '@/lib/staff/db';

export const metadata: Metadata = { title: 'Your invoice', robots: { index: false, follow: false }, referrer: 'no-referrer' };
export const dynamic = 'force-dynamic';

export default async function Invoice({ params }: { params: Promise<{ key: string }> }) {
  const bill = dbReady() ? await openInvoice(decodeURIComponent((await params).key)) : null;
  if (!bill) notFound();
  return <Section className="print:!py-0" innerClassName="!max-w-[900px]"><InvoiceSheet bill={bill} /><div className="mt-8 print:hidden"><PrintButton /></div></Section>;
}
