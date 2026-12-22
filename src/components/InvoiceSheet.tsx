import Image from 'next/image';
import { formattedAddress, site } from '@/data/site';
import type { ClientBill } from '@/lib/invoice';
import { monthName, usd } from '@/lib/money';

/** One invoice, whoever provides each service. */
export function InvoiceSheet({ bill, staff = false }: { bill: ClientBill; staff?: boolean }) {
  const billed = bill.lines.filter((l) => !l.comped);
  const comped = bill.lines.filter((l) => l.comped).reduce((t, l) => t + l.value, 0);
  const due = billed.reduce((t, l) => t + l.value, 0);
  const places = [...new Set(billed.filter((l) => l.value).map((l) => l.place ?? 'NexCore'))];
  return (
    <article className="overflow-hidden rounded-card border border-line bg-page print:rounded-none print:border-0">
      <div aria-hidden="true" className="flex h-3 print:[print-color-adjust:exact]"><span className="w-3/4 bg-navy" /><span className="w-1/4 bg-red" /></div>
      <div className="p-6 sm:p-12 print:p-0 print:pt-6">
        <div className="flex flex-wrap items-start justify-between gap-8">
          <Image src="/logo/nexcore-wordmark-alt.svg" alt="NexCore" width={240} height={66} unoptimized className="h-auto w-[240px]" />
          <div className="sm:text-right"><h1 className="text-h2sm text-fg">Invoice</h1><p className="mt-1 text-[19px] text-fg">{monthName(bill.month)}</p></div>
        </div>
        <div className="mt-10 print:mt-6 grid gap-8 sm:grid-cols-2">
          <div className="min-w-0"><p className="text-[16px]">For</p><p className="break-words text-[22px] font-semibold leading-snug text-fg">{bill.company || bill.name}</p><p className="break-words text-[17px]">{[bill.company && bill.name, bill.email].filter(Boolean).join(', ')}{bill.number && <><br />Customer C-{bill.number}</>}</p></div>
          <div className="rounded-lg bg-navy p-6 text-white print:[print-color-adjust:exact]"><p className="text-[17px]">Amount due</p><p className="font-sora text-[40px] font-semibold leading-tight tabular-nums">{usd(due)}</p></div>
        </div>
        {bill.lines.length === 0 ? <p className="mt-10 print:mt-6 text-[19px]">Nothing for this month.</p> : (
          <table className="mt-10 print:mt-6 w-full text-[18px]">
            <thead><tr className="border-b-2 border-navy text-fg"><th scope="col" className="pb-3 text-left">Service</th><th scope="col" className="pb-3 pl-4 text-right">Price</th><th scope="col" className="pb-3 pl-4 text-right">You pay</th></tr></thead>
            <tbody>
              {bill.lines.map((l) => (
                <tr key={l.id} className="border-b border-line align-top">
                  <th scope="row" className="py-5 print:py-3 text-left font-normal"><strong className="break-words text-[19px] text-fg">{l.what}</strong><span className="mt-0.5 block text-[16px]">{l.says || `Service provided by ${l.place ?? 'NexCore'}`}</span></th>
                  <td className="py-5 print:py-3 pl-4 text-right tabular-nums">{l.value ? usd(l.value) : staff ? <span className="text-[#C8000C] print:hidden">Price needed</span> : null}</td>
                  <td className="py-5 print:py-3 pl-4 text-right font-semibold tabular-nums text-fg">{l.comped ? 'Comped' : usd(l.value)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot className="text-fg">
              {comped > 0 && <tr><th scope="row" colSpan={2} className="pt-5 text-left font-normal">Comped by NexCore</th><td className="pt-5 text-right tabular-nums">{usd(comped)}</td></tr>}
              {places.length > 1 && places.map((p) => <tr key={p}><th scope="row" colSpan={2} className="pt-2 text-left font-normal">Charged by {p}</th><td className="pt-2 text-right tabular-nums">{usd(billed.filter((l) => (l.place ?? 'NexCore') === p).reduce((t, l) => t + l.value, 0))}</td></tr>)}
              <tr><th scope="row" colSpan={2} className="pt-4 text-left text-[22px]">Amount due</th><td className="pt-4 text-right text-[22px] font-semibold tabular-nums">{usd(due)}</td></tr>
            </tfoot>
          </table>
        )}
        <p className="mt-12 border-t border-line pt-6 print:mt-6 print:pt-4 text-[17px]">Questions? Call {site.phones[0].number} or email {site.email}.<br />{formattedAddress}</p>
      </div>
    </article>
  );
}
