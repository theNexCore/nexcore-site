import type { Part } from '@/data/agreement';
import { stamp, type Agreement } from '@/lib/agreement';
import { DocPage, layout } from './Doc';
import { Ink } from './Ink';

const time = (at: string) => new Date(at).toLocaleString('en-US', { timeZone: 'America/Chicago', month: 'numeric', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit', second: '2-digit' });
const blank = 'grid h-[56px] w-[168px] shrink-0 place-items-center border-b-2 border-navy text-[13px] text-[#4b5768]';

/** The signed copy, page by page: every word, every set of initials with its time, and the signature. */
export function Sheet({ a }: { a: Agreement }) {
  const pages = layout(a.body.parts, a.body.letter);
  return (
    <div className="space-y-8 print:space-y-0">
      {pages.map((page, i) => <DocPage key={i} page={page} n={i + 1} of={pages.length} name={a.body.name} company={a.body.company} version={a.version}
        mark={(s) => { const m = a.initials[s]; return m ? <span className="flex w-[168px] shrink-0 flex-col items-center"><Ink ink={m.ink} label="Initials" className="h-[52px] w-[156px] border-b-2 border-navy" /><time dateTime={m.at} className="mt-1 text-[12px] text-[#33415f]">{time(m.at)}</time></span> : <span className={blank} />; }}
        signature={a.signature && a.signed_at && <div>
          <Ink ink={a.signature} label={`Signature of ${a.signed_name}`} className="h-[130px] w-full max-w-[420px] border-b-2 border-navy" />
          <p className="mt-3 text-[21px] font-semibold text-navy">{a.signed_name}</p>
          <p className="mt-1 text-[17px]">Signed electronically {stamp(a.signed_at)}</p>
          {a.with_staff && <p className="text-[17px]">With {a.with_staff}, NexCore</p>}
          <p className="mt-3 break-all text-[12px] text-[#33415f]">Record {a.id}. Fingerprint {a.seal}</p>
        </div>} />)}
    </div>
  );
}

/** The same document before anyone signs it. */
export function Blank({ parts, letter, version }: { parts: Part[]; letter: string[]; version: string }) {
  const pages = layout(parts, letter);
  const line = (t: string, w: string) => <div className={w}><div className="h-[74px] border-b-2 border-navy" /><p className="mt-2 text-[15px]">{t}</p></div>;
  return (
    <div className="space-y-8 print:space-y-0">
      {pages.map((page, i) => <DocPage key={i} page={page} n={i + 1} of={pages.length} name="Member’s name" company="Their business" version={version} mark={() => <span className={blank}>Initials</span>}
        signature={<div className="flex flex-wrap gap-x-8">{line('Member signature', 'min-w-[260px] flex-1')}{line('Date and time', 'w-[220px]')}{line('Printed name', 'w-full')}</div>} />)}
    </div>
  );
}
