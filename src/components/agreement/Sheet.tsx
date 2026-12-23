import Image from 'next/image';
import { ARBITRATION_NOTICE } from '@/data/agreement';
import { stamp, type Agreement } from '@/lib/agreement';
import { Ink } from './Ink';
import './look.css';

/** The signed copy: every word, every set of initials with its time, and the signature. */
export function Sheet({ a }: { a: Agreement }) {
  const mark = (spot: string) => {
    const m = a.initials[spot];
    return m && <span className="flex shrink-0 flex-col items-start print:items-end sm:items-end"><Ink ink={m.ink} label="Initials" className="h-[52px] w-[156px] rounded-lg border border-line bg-white" /><time dateTime={m.at} className="mt-1 text-[14px] text-body">{stamp(m.at)}</time></span>;
  };
  return (
    <article className="border-l-[10px] border-red pl-5 text-[17px] text-body sm:pl-10">
      <Image src="/logo/nexcore-wordmark-alt.svg" alt="NexCore" width={240} height={76} unoptimized className="h-auto w-[220px]" />
      <h1 className="agr-head mt-8 text-[clamp(48px,8vw,80px)] text-navy">Membership <span className="text-red">Agreement</span></h1>
      <div className="agr-rule mt-4" />
      <p className="mt-5 text-[20px] text-fg">{[a.body.name, a.body.company, a.body.plan].filter(Boolean).join(', ')}</p>
      {a.body.parts.map((p) => (
        <section key={p.id} className="mt-10 break-inside-avoid-page">
          <h2 className="agr-head text-[36px] text-navy">{p.title}</h2>
          {p.lead && <p className="mt-2 text-[18px] font-semibold text-fg">{p.lead}</p>}
          <ul className="mt-3 divide-y divide-line border-y border-line">{p.points.map((x, i) => <li key={i} className="flex break-inside-avoid flex-col justify-between gap-3 py-3 sm:flex-row sm:gap-8 print:flex-row print:gap-8"><span>{x}</span>{p.each && mark(`${p.id}-${i + 1}`)}</li>)}</ul>
          {p.initial && <div className="mt-3 flex sm:justify-end print:justify-end">{mark(p.id)}</div>}
        </section>
      ))}
      <section className="mt-12 break-inside-avoid border-t-[5px] border-navy pt-6">
        <p className="text-[17px] font-bold text-fg">{ARBITRATION_NOTICE}</p>
        {a.signature && a.signed_at && <>
          <Ink ink={a.signature} label={`Signature of ${a.signed_name}`} className="mt-5 h-[150px] w-full max-w-[450px] border-b-2 border-navy" />
          <p className="mt-3 text-[20px] font-semibold text-fg">{a.signed_name}</p>
          <p>Signed electronically {stamp(a.signed_at)}</p>
          {a.with_staff && <p>With {a.with_staff}, NexCore</p>}
          <p className="mt-4 break-all text-[14px]">Agreement {a.version}, record {a.id}. Fingerprint {a.seal}</p>
        </>}
      </section>
    </article>
  );
}
