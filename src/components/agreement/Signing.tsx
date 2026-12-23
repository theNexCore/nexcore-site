'use client';

import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import { finish, putInitial } from '@/app/sign/[token]/actions';
import type { Ink as InkData, Body } from '@/lib/agreement';
import { cn } from '@/lib/cn';
import { Know } from './Icons';
import { Ink } from './Ink';
import './look.css';

const big = 'inline-flex min-h-[64px] items-center justify-center rounded-pill px-9 text-[21px] font-semibold disabled:opacity-50';
const LOST = 'That didn’t save. Check the Wi-Fi and try again.';

/** Draw with a finger, a pen or a mouse. Points are kept in a 600 by 200 box, whatever the screen. */
function Pad({ value, onChange, what }: { value: InkData | null; onChange: (v: InkData | null) => void; what: string }) {
  const box = useRef<SVGSVGElement>(null);
  const drawing = useRef<number | null>(null);
  const strokes = value && 'strokes' in value ? value.strokes : [];
  const live = useRef<number[][]>(strokes);
  if (drawing.current === null) live.current = strokes;
  const typing = value && 'typed' in value;
  const at = (e: { clientX: number; clientY: number }) => {
    const r = box.current!.getBoundingClientRect();
    const c = (v: number, max: number) => Math.max(0, Math.min(max, Math.round(v)));
    return [c(((e.clientX - r.left) / r.width) * 600, 600), c(((e.clientY - r.top) / r.height) * 200, 200)];
  };
  const add = (pts: number[], fresh: boolean) => {
    const all = live.current;
    if (fresh) live.current = [...all, pts];
    else live.current = [...all.slice(0, -1), [...all[all.length - 1]!, ...pts]];
    onChange({ strokes: live.current });
  };
  return (
    <div>
      {typing ? <input autoFocus aria-label={`Type your ${what}`} value={value.typed} maxLength={what === 'initials' ? 6 : 80} onChange={(e) => onChange({ typed: e.target.value })} className="agr-script h-[150px] w-full rounded-card border-[3px] border-navy bg-white text-center text-[60px] text-navy" /> : (
        <div className="relative">
          <svg ref={box} viewBox="0 0 600 200" role="img" aria-label={`Draw your ${what} here`} data-pad className="block aspect-[3/1] w-full touch-none select-none rounded-card border-[3px] border-navy bg-white"
            onPointerDown={(e) => { if (drawing.current !== null || e.button > 0) return; e.preventDefault(); drawing.current = e.pointerId; e.currentTarget.setPointerCapture(e.pointerId); add(at(e), true); }}
            onPointerMove={(e) => {
              if (drawing.current !== e.pointerId) return;
              const list = e.nativeEvent.getCoalescedEvents?.() ?? [];
              add((list.length ? list : [e.nativeEvent]).flatMap(at), false);
            }}
            onPointerUp={(e) => { if (drawing.current === e.pointerId) drawing.current = null; }} onPointerCancel={(e) => { if (drawing.current === e.pointerId) drawing.current = null; }}>
            <line x1="40" x2="560" y1="158" y2="158" stroke="#012269" strokeWidth="2" strokeDasharray="7 7" />
            {strokes.map((s, i) => <polyline key={i} points={(s.length === 2 ? [...s, ...s] : s).join(' ')} fill="none" stroke="#012269" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />)}
          </svg>
          {!strokes.length && <p className="pointer-events-none absolute inset-x-0 top-[12%] px-4 text-center text-[17px] text-body sm:text-[21px]">Write your {what} with your finger</p>}
        </div>
      )}
      <div className="mt-2 flex flex-wrap justify-between gap-x-6">
        <button type="button" onClick={() => onChange(null)} className="min-h-[52px] text-[18px] font-semibold text-navy underline underline-offset-4">Clear it</button>
        <button type="button" onClick={() => onChange(typing ? null : { typed: '' })} className="min-h-[52px] text-[18px] font-semibold text-navy underline underline-offset-4">{typing ? 'Draw it instead' : 'Can’t draw it? Type it'}</button>
      </div>
    </div>
  );
}

export function Signing({ token, body, had, notice, back, signed }: { signed: boolean; token: string; body: Body; had: Record<string, InkData>; notice: string; back: string }) {
  const last = body.parts.length + 2;
  const [page, setPage] = useState(0);
  const [marks, setMarks] = useState(had);
  const [open, setOpen] = useState<{ spot: string; text: string } | null>(null);
  const [ink, setInk] = useState<InkData | null>(null);
  const [name, setName] = useState(body.name);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(signed);
  const top = useRef<HTMLDivElement>(null);
  const head = useRef<HTMLHeadingElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { top.current?.scrollTo(0, 0); head.current?.focus({ preventScroll: true }); }, [page, done]);
  useEffect(() => { const d = dialog.current; if (open && !d?.open) d?.showModal(); if (!open && d?.open) d.close(); }, [open]);
  // The page behind this screen doesn't scroll.
  useEffect(() => { document.documentElement.style.overflow = 'hidden'; return () => { document.documentElement.style.overflow = ''; }; }, []);

  const part = page >= 2 && page < last ? body.parts[page - 2]! : null;
  const need = part ? (part.each ? part.points.map((text, i) => ({ spot: `${part.id}-${i + 1}`, text })) : part.initial ? [{ spot: part.id, text: `I’ve read “${part.title}” and I agree.` }] : []) : [];
  const missing = need.filter((n) => !marks[n.spot]);
  const go = (n: number) => { setError(''); setInk(null); setPage(n); };
  const ask = (n: { spot: string; text: string }) => { setError(''); setInk(null); setOpen(n); };

  async function save() {
    if (!open || !ink || busy) return;
    setBusy(true); setError('');
    const r = await putInitial(token, open.spot, JSON.stringify(ink)).catch(() => LOST);
    setBusy(false);
    if (r) return setError(r);
    const now = { ...marks, [open.spot]: ink };
    setMarks(now);
    setInk(null);
    setOpen(part?.each ? need.find((n) => !now[n.spot]) ?? null : null);
  }
  async function sign() {
    if (!ink || busy) return;
    setBusy(true); setError('');
    const r = await finish(token, JSON.stringify(ink), name).catch(() => LOST);
    setBusy(false);
    if (r) setError(r); else setDone(true);
  }
  const Box = ({ n }: { n: { spot: string; text: string } }) => (
    <button type="button" onClick={() => ask(n)} data-spot={n.spot} aria-label={marks[n.spot] ? 'Your initials. Tap to redo them.' : 'Put your initials here'} className={cn('grid h-[68px] w-[204px] shrink-0 place-items-center rounded-xl border-[3px] bg-white text-[19px] font-semibold', marks[n.spot] ? 'border-navy' : 'border-dashed border-red text-[#C8000C]')}>
      {marks[n.spot] ? <Ink ink={marks[n.spot]!} label="Your initials" className="h-full w-full" /> : 'Initial here'}
    </button>
  );
  const h = 'agr-head text-[clamp(50px,8.5vw,92px)] text-navy outline-none';

  return (
    <div ref={top} role="dialog" aria-modal="true" aria-label="Membership agreement" className={cn('on-light fixed inset-0 z-[120] overflow-y-auto overscroll-contain text-body', page === 0 && !done ? 'agr-cover' : 'bg-white')}>
      <div aria-hidden="true" className="fixed inset-y-0 left-0 z-10 w-[12px] bg-red sm:w-[20px]" />
      {page > 0 && !done && <div role="progressbar" aria-label="How far along you are" aria-valuemin={0} aria-valuemax={last} aria-valuenow={page} className="fixed inset-x-0 top-0 z-20 h-[8px] bg-[#dbe2ec]"><div className="h-full bg-[#0a46c2]" style={{ width: `${(page / last) * 100}%` }} /></div>}
      <div className="mx-auto flex min-h-full max-w-[980px] flex-col px-8 pb-10 pt-12 sm:px-16 sm:pt-16">
        {done ? (
          <div className="my-auto">
            <Image src="/logo/nexcore-wordmark-alt.svg" alt="NexCore" width={280} height={88} unoptimized className="h-auto w-[250px]" />
            <h1 ref={head} tabIndex={-1} className={cn(h, 'mt-10')}>Welcome to <span className="text-red">NexCore.</span></h1>
            <div className="agr-rule mt-5" />
            <p className="mt-7 text-[24px] text-fg">You&rsquo;re all signed. Your copy is in your back office, under Membership.</p>
            <a href={back} className={cn(big, 'mt-10 bg-red text-white')}>Done</a>
          </div>
        ) : page === 0 ? (
          <div className="my-auto text-white">
            <Image src="/logo/nexcore-logo-primary.svg" alt="NexCore" width={440} height={111} unoptimized className="h-auto w-full max-w-[440px]" />
            <h1 ref={head} tabIndex={-1} className="agr-head mt-14 text-[clamp(72px,14vw,150px)] outline-none">Membership<br /><span className="text-[#ff2a35]">Agreement</span></h1>
            <p className="mt-8 text-[28px] font-semibold text-sky">{body.name}</p>
            <button type="button" onClick={() => go(1)} className={cn(big, 'mt-12 w-full bg-red text-white sm:w-auto sm:min-w-[260px]')}>Start</button>
          </div>
        ) : page === 1 ? (
          <div className="agr-letter -mx-4 rounded-card py-10 pl-14 pr-6 text-[21px] leading-[1.6] text-[#1d2a44] shadow-[0_14px_50px_-18px_rgba(1,34,105,.45)] sm:mx-0 sm:py-16 sm:pl-28 sm:pr-16">
            <Image src="/logo/nexcore-wordmark-alt.svg" alt="NexCore" width={220} height={69} unoptimized className="h-auto w-[200px]" />
            <h1 ref={head} tabIndex={-1} className="sr-only">A letter from the founder</h1>
            <div className="mt-10 space-y-5">{body.letter.map((l, i) => <p key={i}>{l}</p>)}</div>
            <p className="agr-script mt-10 text-[62px] leading-none text-navy">Jim Shelvy</p>
            <p className="mt-3 text-[19px]">NexCore Founder<br />Believer in Human Potential</p>
          </div>
        ) : part ? (
          <div>
            <h1 ref={head} tabIndex={-1} className={h}>{part.title}</h1>
            <div className="agr-rule mt-5" />
            {part.lead && <p className="mt-6 text-[23px] font-semibold leading-snug text-fg">{part.lead}</p>}
            <ul className="mt-6 divide-y divide-[#c9d6ea] border-y border-[#c9d6ea]">
              {part.points.map((x, i) => part.each ? (
                <li key={i} className="flex flex-col gap-4 py-5 sm:flex-row sm:items-center sm:gap-7"><Know n={i} /><p className="flex-1 text-[20px] leading-snug text-fg"><strong>{x.split(' ').slice(0, 2).join(' ')}</strong> {x.split(' ').slice(2).join(' ')}</p><Box n={need[i]!} /></li>
              ) : <li key={i} className="flex gap-5 py-[18px] text-[21px] leading-snug text-fg"><span aria-hidden="true" className={cn('mt-[9px] h-[13px] w-[13px] shrink-0 rounded-full', ['bg-red', 'bg-[#0a46c2]', 'bg-sky'][i % 3])} />{x}</li>)}
            </ul>
            {part.initial && <div className="mt-8 flex flex-wrap items-center justify-between gap-5"><p className="text-[21px] font-semibold text-fg">I&rsquo;ve read this and I agree.</p><Box n={need[0]!} /></div>}
          </div>
        ) : (
          <div>
            <h1 ref={head} tabIndex={-1} className={h}>Sign <span className="text-red">here.</span></h1>
            <div className="agr-rule mt-5" />
            <p className="mt-6 text-[22px] text-fg">By signing, you&rsquo;re saying you read this agreement, you understand it, and you agree to it.</p>
            <label className="mt-7 block text-[19px] font-semibold text-fg">Your full name<input value={name} onChange={(e) => setName(e.target.value)} maxLength={120} autoComplete="off" className="mt-2 block min-h-[64px] w-full rounded-xl border-[3px] border-navy bg-white px-5 text-[23px] text-navy" /></label>
            <p className="mb-5 mt-8 text-[18px] font-bold leading-snug text-fg">{notice}</p>
            <Pad value={ink} onChange={setInk} what="signature" />
          </div>
        )}
        {!done && page > 0 && (
          <div className="mt-auto pt-10">
            <div aria-live="assertive">{error && !open && <p className="mb-5 border-l-[6px] border-red pl-4 text-[20px] font-semibold text-fg">{error}</p>}</div>
            <div className="flex flex-col-reverse gap-4 sm:flex-row sm:justify-between">
              <button type="button" onClick={() => go(page - 1)} className={cn(big, 'border-[3px] border-navy text-navy')}>Back</button>
              {page < last ? <button type="button" onClick={() => (missing.length ? ask(missing[0]!) : go(page + 1))} className={cn(big, 'bg-red text-white sm:min-w-[260px]')}>{missing.length ? (need.length > 1 ? `Initial ${missing.length} more` : 'Initial this page') : 'Next'}</button>
                : <button type="button" onClick={sign} disabled={busy || !ink || name.trim().length < 2} className={cn(big, 'bg-red text-white sm:min-w-[260px]')}>{busy ? 'One moment…' : 'Sign it'}</button>}
            </div>
          </div>
        )}
      </div>
      <dialog ref={dialog} onClose={() => setOpen(null)} aria-label="Your initials" className="w-[min(760px,calc(100vw-24px))] rounded-[24px] border-0 bg-white p-6 text-body shadow-2xl backdrop:bg-[#001018]/70 sm:p-9">
        {open && <>
          <p className="mb-5 text-[20px] leading-snug text-fg">{open.text}</p>
          <Pad key={open.spot} value={ink} onChange={setInk} what="initials" />
          <div aria-live="assertive">{error && <p className="mt-2 border-l-[6px] border-red pl-4 text-[19px] font-semibold text-fg">{error}</p>}</div>
          <div className="mt-4 flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
            <button type="button" onClick={() => setOpen(null)} className={cn(big, 'border-[3px] border-navy text-navy')}>Close</button>
            <button type="button" onClick={save} disabled={busy || !ink} className={cn(big, 'bg-red text-white')}>{busy ? 'Saving…' : 'I agree'}</button>
          </div>
        </>}
      </dialog>
    </div>
  );
}
