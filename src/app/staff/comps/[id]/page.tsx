import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Section } from '@/components/Section';
import { Bar } from '@/components/staff/Bar';
import { PrintButton } from '@/components/staff/PrintButton';
import { formattedAddress, site } from '@/data/site';
import { usd } from '@/lib/money';
import { requireOwner } from '@/lib/staff/auth';
import { sql } from '@/lib/staff/db';

/** Shows what they'd have paid and that they owe nothing. For the record; it isn't in Square. */
export default async function CompInvoice({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireOwner();
  const { id } = await params;
  if (!/^\d{1,9}$/.test(id)) notFound();
  const [c] = await sql<{ id: number; name: string; what: string; value: number; months: number; every: 'once' | 'month' | 'year'; says: string; person: string | null; email: string | null; today: string }>`
    SELECT p.id, p.name, p.what, p.value, comp_times(p.every, p.since, p.ended, p.since) AS months, p.every, p.says, c.name AS person, c.email, to_char(now() AT TIME ZONE 'America/Chicago', 'FMMonth FMDD, YYYY') AS today
    FROM comps p LEFT JOIN customers c ON c.id = p.customer_id WHERE p.id = ${Number(id)}`;
  if (!c) notFound();
  const lines = await sql<{ n: number; month: string }>`SELECT n, to_char(p.since + CASE WHEN p.every = 'year' THEN make_interval(years => n) ELSE make_interval(months => n) END, 'FMMonth YYYY') AS month FROM comps p, generate_series(0, ${c.months - 1}::int) n WHERE p.id = ${c.id} ORDER BY n`;
  const total = c.value * c.months;
  const cell = 'py-3 text-right tabular-nums';
  return (
    <>
      <div className="print:hidden"><Bar me={me} /></div>
      <Section className="print:!py-0" innerClassName="!max-w-[860px]">
        <div className="mb-10 flex flex-wrap items-center justify-between gap-4 print:hidden"><Link href="/staff/comps" className="inline-flex min-h-[48px] items-center text-[17px] font-semibold text-link underline underline-offset-4">Comped</Link><PrintButton /></div>
        <div className="flex flex-wrap items-start justify-between gap-8">
          <div><Image src="/logo/nexcore-wordmark-alt.svg" alt="NexCore" width={220} height={60} unoptimized className="h-auto w-[220px]" /><p className="mt-4 text-[17px]">{formattedAddress}<br />{site.phones[0].number}</p></div>
          <div className="sm:text-right"><h1 className="text-h2sm text-fg">Comped invoice</h1><p className="mt-2 text-[17px]">{c.today}<br />COMP-{String(c.id).padStart(4, '0')}</p></div>
        </div>
        <p className="mt-10 text-[22px] font-semibold text-fg">{c.name}</p>
        {(c.person || c.email) && <p className="break-words text-[17px]">{[c.person !== c.name && c.person, c.email].filter(Boolean).join(', ')}</p>}
        <table className="mt-8 w-full text-[18px]">
          <thead><tr className="border-b-2 border-navy text-fg"><th scope="col" className="py-3 text-left">{c.what}</th><th scope="col" className={cell}>Value</th><th scope="col" className={cell}>Comped</th></tr></thead>
          <tbody>{lines.map((l) => <tr key={l.n} className="border-b border-line"><th scope="row" className="py-3 text-left font-normal">{l.month}</th><td className={cell}>{usd(c.value)}</td><td className={cell}>&minus;{usd(c.value)}</td></tr>)}</tbody>
          <tfoot className="text-fg"><tr><th scope="row" className="pt-5 text-left">Total comped by NexCore</th><td /><td className="pt-5 text-right text-[20px] font-semibold tabular-nums">{usd(total)}</td></tr><tr><th scope="row" className="py-2 text-left text-[24px]">Amount due</th><td /><td className="py-2 text-right text-[24px] font-semibold tabular-nums">$0.00</td></tr></tfoot>
        </table>
        {c.says && <p className="mt-6 text-[17px]">{c.says}</p>}
      </Section>
    </>
  );
}
