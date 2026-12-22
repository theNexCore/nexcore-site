import Link from 'next/link';
import { notFound } from 'next/navigation';
import { InvoiceSheet } from '@/components/InvoiceSheet';
import { Section } from '@/components/Section';
import { Bar } from '@/components/staff/Bar';
import { PrintButton } from '@/components/staff/PrintButton';
import { SendInvoice } from '@/components/staff/SendInvoice';
import { emailReady } from '@/lib/email';
import { getBill, goodMonth, invoicePath } from '@/lib/invoice';
import { monthNow } from '@/lib/money';
import { requireOwner } from '@/lib/staff/auth';

const shift = (m: string, n: number) => { const d = new Date(`${m}-15T00:00:00Z`); d.setUTCMonth(d.getUTCMonth() + n); return d.toISOString().slice(0, 7); };

export default async function ClientInvoice({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ month?: string }> }) {
  const me = await requireOwner();
  const { id } = await params;
  if (!/^\d{1,9}$/.test(id)) notFound();
  const q = (await searchParams).month;
  const month = goodMonth(q) ? q : monthNow();
  const bill = await getBill(Number(id), month);
  if (!bill) notFound();
  const pill = 'inline-flex min-h-[48px] items-center rounded-pill border-2 border-navy px-6 text-[17px] font-semibold text-navy';
  return (
    <>
      <div className="print:hidden"><Bar me={me} /></div>
      <Section className="print:!py-0" innerClassName="!max-w-[900px]">
        <div className="mb-8 flex flex-wrap items-center gap-3 print:hidden">
          <Link href={`/staff/customers/${bill.id}`} className="mr-auto inline-flex min-h-[48px] items-center text-[17px] font-semibold text-link underline underline-offset-4">{bill.name}</Link>
          <Link href={`?month=${shift(month, -1)}`} className={pill}>Month before</Link><Link href={`?month=${shift(month, 1)}`} className={pill}>Next month</Link>
        </div>
        <InvoiceSheet bill={bill} staff />
        <div className="mt-8 flex flex-wrap items-start gap-x-4 gap-y-6 print:hidden"><PrintButton />{bill.lines.length > 0 && <SendInvoice client={bill.id} month={month} email={bill.email} path={await invoicePath(bill.id, month)} canEmail={emailReady()} />}</div>
      </Section>
    </>
  );
}
