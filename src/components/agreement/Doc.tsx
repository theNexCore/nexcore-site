import { BadgeCheck, Bell, CalendarDays, Camera, Check, CircleDollarSign, CircleX, Clock, Cpu, DoorClosed, DoorOpen, FileText, Handshake, House, KeyRound, Landmark, Laptop, Link, Lock, type LucideIcon, Mail, MapPin, Megaphone, MessageCircle, Mic, PenLine, Scale, ShieldCheck, Sparkles, Tablet, TriangleAlert, Trophy, UserPlus, UserRound, Users, Wrench } from 'lucide-react';
import Image from 'next/image';
import { ARBITRATION_NOTICE, type Part, type Point } from '@/data/agreement';
import { cn } from '@/lib/cn';
import './look.css';

/** The agreement as letter-size pages. The same pages are read on screen, signed on the tablet and printed. */
const ICONS: Record<string, LucideIcon> = { BadgeCheck, Bell, CalendarDays, Camera, Check, CircleDollarSign, CircleX, Clock, Cpu, DoorClosed, DoorOpen, FileText, Handshake, House, KeyRound, Landmark, Laptop, Link, Lock, Mail, MapPin, Megaphone, MessageCircle, Mic, PenLine, Scale, ShieldCheck, Sparkles, Tablet, TriangleAlert, Trophy, UserPlus, UserRound, Users, Wrench };

export type Page = { kind: 'cover' } | { kind: 'letter'; lines: string[]; first: boolean; last: boolean } | { kind: 'part'; part: Part; from: number; to: number; section: number; more: boolean } | { kind: 'sign' };

/** How the parts fall onto pages. The twelve questions take two. */
export function layout(parts: Part[], letter: string[]): Page[] {
  const pages: Page[] = [{ kind: 'cover' }];
  const size = letter.map((l) => Math.ceil(l.length / 74) * 26 + 11);
  let run: string[] = [], tall = 0;
  const sheets: string[][] = [];
  letter.forEach((l, i) => { if (tall + size[i]! > (sheets.length ? 885 : 800)) { sheets.push(run); run = []; tall = 0; } run.push(l); tall += size[i]!; });
  if (run.length) sheets.push(run);
  sheets.forEach((lines, i) => pages.push({ kind: 'letter', lines, first: i === 0, last: i === sheets.length - 1 }));
  parts.forEach((part, i) => {
    // Five on the first page, because one of them is long, and the rest on the next.
    const cuts = part.each && part.points.length > 7 ? [0, 5, part.points.length] : [0, part.points.length];
    cuts.slice(1).forEach((to, k) => pages.push({ kind: 'part', part, from: cuts[k]!, to, section: i + 1, more: k > 0 }));
  });
  pages.push({ kind: 'sign' });
  return pages;
}
/** The places to initial on one page. */
export const spotsOn = (p: Page): { spot: string; text: string }[] => {
  if (p.kind !== 'part') return [];
  if (p.part.each) return p.part.points.slice(p.from, p.to).map((x, i) => ({ spot: `${p.part.id}-${p.from + i + 1}`, text: x.t }));
  return p.part.initial ? [{ spot: p.part.id, text: `I’ve read “${p.part.title}” and I agree.` }] : [];
};

const Badge = ({ name, light }: { name?: string; light?: boolean }) => {
  const I = ICONS[name ?? ''] ?? Check;
  return light ? <span aria-hidden="true" className="grid h-[54px] w-[54px] shrink-0 place-items-center rounded-full border-[2.5px] border-[#0a46c2] bg-white text-[#0a46c2]"><I size={28} strokeWidth={1.8} /></span>
    : <span aria-hidden="true" className="grid h-[62px] w-[62px] shrink-0 place-items-center rounded-full bg-navy text-white shadow-[inset_0_0_0_3px_#012269,inset_0_0_0_4.5px_#8fb4f0]"><I size={31} strokeWidth={1.7} /></span>;
};
const Wordmark = ({ className }: { className?: string }) => <Image src="/logo/nexcore-wordmark-alt.svg" alt="NexCore. The Starting Point For It All" width={330} height={104} unoptimized className={cn('h-auto w-[220px] sm:w-[270px]', className)} />;
const Foot = ({ n, of }: { n: number; of: number }) => (
  <div className="mt-auto pt-5"><div className="flex items-center justify-between border-t-[3px] border-navy pt-3 text-[13px] font-semibold text-navy"><span className="tracking-[0.12em] sm:tracking-[0.34em]">POWERING WHAT&rsquo;S NEXT</span><span className="whitespace-nowrap">Page {n} of {of}</span></div></div>
);
/** Angled bands in the brand colors, where the Energy Core used to be. */
const Corner = ({ section }: { section: number }) => (
  <div aria-hidden="true" className="agr-corner hidden sm:block print:block">
    <svg viewBox="0 0 310 250" className="h-full w-full" preserveAspectRatio="xMaxYMin slice"><path d="M118 0H310V250z" fill="#012269" /><path d="M74 0h28L310 226v30z" fill="#27aae2" /><path d="M46 0h14L310 272v15z" fill="#e20713" /></svg>
    <span className="agr-head absolute right-[26px] top-[22px] text-[92px] text-white">{section}</span>
  </div>
);
const Item = ({ x, n, tight }: { x: Point; n: number; tight?: boolean }) => (
  <li className={cn('flex items-start gap-5', tight ? 'py-[9px]' : 'py-[15px]')}>
    <Badge name={x.i} />
    <div className={cn('min-w-0', !tight && 'border-l-2 border-[#8fb4f0] pl-5')}>{x.h && <h3 className="agr-head text-[27px] text-navy">{n}. {x.h}</h3>}<p className="mt-1 text-[17px] leading-[1.42]">{x.t}</p></div>
  </li>
);

export interface DocProps {
  page: Page; n: number; of: number; name: string; company: string;
  /** The initials, or the empty place for them. */
  mark: (spot: string) => React.ReactNode;
  /** The name, signature and date. */
  signature: React.ReactNode;
  version: string;
  heading?: React.Ref<HTMLHeadingElement>;
}
export function DocPage({ page, n, of, name, company, mark, signature, version, heading }: DocProps) {
  const h = { ref: heading, tabIndex: -1 };
  if (page.kind === 'cover') return (
    <section className="agr-page agr-cover" aria-label={`Page ${n}`}>
      <div aria-hidden="true" className="absolute left-0 top-0 h-[210px] w-[14px] bg-red" />
      <div className="relative z-10 px-8 pt-14 sm:px-14"><Image src="/logo/nexcore-logo-primary.svg" alt="NexCore" width={460} height={116} unoptimized className="h-auto w-full max-w-[440px]" /></div>
      <div className="relative mt-10 flex-1">
        <div aria-hidden="true" className="absolute bottom-0 right-0 h-[58%] w-[72%] bg-cover bg-[position:50%_30%]" style={{ backgroundImage: 'linear-gradient(180deg, #00081f 0%, transparent 20%, transparent 78%, #00081f 100%), linear-gradient(90deg, #00081f 0%, transparent 24%), url(/agreement/building.jpg)' }} />
        <div className="relative min-h-[620px] px-8 pt-6 sm:min-h-[740px] sm:px-14 sm:pt-6">
          <h1 {...h} className="agr-head text-[clamp(70px,15vw,128px)]">Membership<br /><span className="text-[#ff1f2d]">Agreement</span></h1>
          <div aria-hidden="true" className="mt-7 h-[5px] w-[230px] bg-[linear-gradient(90deg,#27aae2_50%,#e20713_50%)]" />
          <p className="mt-9 break-words text-[27px] font-semibold text-white">{name}</p>
          {company && <p className="mt-1 break-words text-[20px] text-[#8fd3f4]">{company}</p>}
        </div>
      </div>
      <div className="relative flex items-end justify-between px-8 pb-10 pt-8 text-[15px] font-semibold tracking-[0.22em] sm:px-14"><span>THENEXCORE.COM</span><span className="text-[13px] tracking-normal text-[#c4d4f0]">Version {version}</span></div>
    </section>
  );
  if (page.kind === 'letter') return (
    <section className="agr-page agr-letter px-8 pb-8 pt-10 sm:pl-[104px] sm:pr-16 sm:pt-12" aria-label={`Page ${n}`}>
      <div aria-hidden="true" className="absolute inset-y-0 left-[18px] w-[2px] bg-red/60 sm:left-[74px]" />
      {page.first ? <><Wordmark className="!w-[230px]" /><h1 {...h} className="sr-only">A letter from the founder</h1></> : <h1 {...h} className="sr-only">The letter, continued</h1>}
      <div className={cn('space-y-[11px] text-[17px] leading-[26px] text-[#1d2a44]', page.first && 'mt-7')}>{page.lines.map((l, i) => <p key={i}>{l}</p>)}</div>
      {page.last && <><p className="agr-script mt-6 text-[56px] leading-none text-navy">Jim Shelvy</p><p className="mt-3 text-[17px] leading-snug">NexCore Founder<br />Believer in Human Potential</p></>}
      <Foot n={n} of={of} />
    </section>
  );
  if (page.kind === 'sign') return (
    <section className="agr-page px-7 pb-8 pt-10 sm:px-14 sm:pt-12" aria-label={`Page ${n}`}>
      <Wordmark />
      <h1 {...h} className="agr-head mt-9 text-[clamp(52px,10vw,84px)] text-navy">Agreed &amp; <span className="text-red">Accepted</span></h1>
      <Line />
      <p className="mt-6 text-[19px] leading-relaxed">By signing below, you acknowledge that you have read, understood, and agree to the terms of this Membership Agreement.</p>
      <p className="mt-8 rounded-[14px] border-2 border-navy p-5 text-[17px] font-bold leading-snug text-navy">{ARBITRATION_NOTICE}</p>
      <div className="mt-8">{signature}</div>
      <div className="agr-band mt-10 rounded-[18px] px-7 py-6"><p className="agr-head text-[30px] text-[#6cc8f3]">Welcome to NexCore.</p><p className="mt-1 text-[18px]">Let&rsquo;s build what&rsquo;s next. Together.</p></div>
      <Foot n={n} of={of} />
    </section>
  );
  const { part } = page;
  const points = part.points.slice(page.from, page.to);
  const plain = part.id === 'membership';
  return (
    <section className="agr-page px-7 pb-8 pt-10 sm:px-14 sm:pt-9" aria-label={`Page ${n}`}>
      <Corner section={page.section} />
      <Wordmark className="relative" />
      <p className="agr-head relative mt-5 text-[29px] text-sky">Section {page.section}{page.more && ', continued'}</p>
      <h1 {...h} className={cn('agr-head relative mt-1 text-navy sm:max-w-[80%]', part.title.length > 16 ? 'text-[clamp(44px,9vw,62px)]' : 'text-[clamp(50px,10vw,76px)]')}>{part.title}</h1>
      <Line />
      {part.lead && !page.more && <p className="relative mt-5 text-[19px] font-semibold leading-snug text-navy sm:max-w-[86%]">{part.lead}</p>}
      {part.each ? (
        <ul className="mt-5 divide-y divide-[#8fb4f0] border-b border-[#8fb4f0]">
          {points.map((x, i) => <li key={i} className="flex flex-col gap-3 py-[10px] sm:flex-row sm:items-center sm:gap-5 print:flex-row print:items-center print:gap-5"><Badge name={x.i} light /><p className="flex-1 text-[16.5px] leading-[1.4]"><strong className="text-navy">{x.t.split(' ').slice(0, 2).join(' ')}</strong> {x.t.split(' ').slice(2).join(' ')}</p>{mark(`${part.id}-${page.from + i + 1}`)}</li>)}
        </ul>
      ) : plain ? (<>
        <dl className="mt-4 grid gap-x-6 gap-y-2.5 rounded-[18px] bg-navy px-6 py-4 text-white sm:grid-cols-3 print:grid-cols-3">{part.facts?.map((f) => <div key={f.k}><dt className="text-[14px] text-[#9fd8f5]">{f.k}</dt><dd className="break-words text-[17px] font-semibold leading-snug">{f.v}</dd></div>)}</dl>
        {points.length > 0 && <div className="mt-4 rounded-[18px] border-2 border-navy p-5 sm:px-7 sm:py-3"><h2 className="agr-head text-[28px] leading-none text-navy">What you get</h2><ul className="mt-2 gap-x-8 sm:columns-2 print:columns-2">{points.map((x, i) => <li key={i} className="flex break-inside-avoid gap-3 py-[2px] text-[16px] leading-[1.3]"><Check aria-hidden="true" size={23} strokeWidth={3} className="-mt-px shrink-0 text-red" />{x.t}</li>)}</ul></div>}
      </>) : part.cols ? (
        <ul className="mt-5 grid gap-x-9 border-t border-[#8fb4f0] sm:grid-cols-2 print:grid-cols-2">{points.map((x, i) => <div key={i} className="contents"><div className="border-b border-[#8fb4f0]"><Item x={x} n={i + 1} tight /></div></div>)}</ul>
      ) : <ul className="mt-6 divide-y divide-[#8fb4f0] border-y border-[#8fb4f0]">{points.map((x, i) => <Item key={i} x={x} n={i + 1} />)}</ul>}
      {part.band && <div className="agr-band mt-5 rounded-[18px] px-7 py-4"><p className="agr-head text-[32px] text-[#6cc8f3]">{part.band.h}</p><p className="mt-1 text-[19px]">{part.band.t}</p></div>}
      {part.initial && <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-[18px] border-2 border-navy px-6 py-3"><p className="text-[18px] font-semibold text-navy">I&rsquo;ve read this and I agree.</p>{mark(part.id)}</div>}
      <Foot n={n} of={of} />
    </section>
  );
}
const Line = () => <div aria-hidden="true" className="relative mt-4 flex items-center"><i className="h-[13px] w-[13px] rounded-full bg-navy" /><i className="h-[3px] w-[min(430px,70%)] bg-navy" /></div>;
