'use client';

import Image from 'next/image';
import { useEffect, useMemo, useRef, useState } from 'react';
import { finish, putInitial } from '@/app/sign/[token]/actions';
import type { Ink as InkData, Body } from '@/lib/agreement';
import { cn } from '@/lib/cn';
import { DocPage, layout, spotsOn } from './Doc';
import { Ink } from './Ink';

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

export function Signing({ token, body, had, back, signed, version }: { signed: boolean; token: string; body: Body; had: Record<string, InkData>; back: string; version: string }) {
  const pages = useMemo(() => layout(body.parts, body.letter), [body]);
  const last = pages.length - 1;
  const [at, setAt] = useState(0);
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
  useEffect(() => { top.current?.scrollTo(0, 0); head.current?.focus({ preventScroll: true }); }, [at, done]);
  useEffect(() => { const d = dialog.current; if (open && !d?.open) d?.showModal(); if (!open && d?.open) d.close(); }, [open]);
  // The page behind this screen doesn't scroll.
  useEffect(() => { document.documentElement.style.overflow = 'hidden'; return () => { document.documentElement.style.overflow = ''; }; }, []);

  const page = pages[at]!;
  const need = spotsOn(page);
  const missing = need.filter((n) => !marks[n.spot]);
  const go = (n: number) => { setError(''); setInk(null); setAt(n); };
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
    setOpen(need.find((n) => !now[n.spot]) ?? null);
  }
  async function sign() {
    if (!ink || busy) return;
    setBusy(true); setError('');
    const r = await finish(token, JSON.stringify(ink), name).catch(() => LOST);
    setBusy(false);
    if (r) setError(r); else setDone(true);
  }
  const box = (spot: string) => {
    const n = need.find((x) => x.spot === spot);
    return n && (
      <button type="button" onClick={() => ask(n)} data-spot={spot} aria-label={marks[spot] ? 'Your initials. Tap to redo them.' : 'Put your initials here'} className={cn('grid h-[62px] w-[180px] shrink-0 place-items-center rounded-xl border-[3px] bg-white text-[18px] font-semibold', marks[spot] ? 'border-navy' : 'border-dashed border-red text-[#C8000C]')}>
        {marks[spot] ? <Ink ink={marks[spot]!} label="Your initials" className="h-full w-full" /> : 'Initial here'}
      </button>
    );
  };

  return (
    <div role="dialog" aria-modal="true" aria-label="Membership agreement" className="on-light agr-desk fixed inset-0 z-[120] flex flex-col text-body">
      <div ref={top} data-scroll className="flex-1 overflow-y-auto overscroll-contain p-3 sm:p-6">
        {done ? (
          <div className="agr-page items-start justify-center px-8 py-16 sm:px-16">
            <Image src="/logo/nexcore-wordmark-alt.svg" alt="NexCore" width={310} height={98} unoptimized className="h-auto w-[280px]" />
            <h1 ref={head} tabIndex={-1} className="agr-head mt-12 text-[clamp(56px,11vw,96px)] text-navy">Welcome to <span className="text-red">NexCore.</span></h1>
            <p className="mt-7 text-[24px] text-navy">You&rsquo;re all signed. Your copy is in your back office, under Membership.</p>
            <a href={back} className={cn(big, 'mt-10 bg-red text-white')}>Done</a>
          </div>
        ) : (
          <DocPage page={page} n={at + 1} of={pages.length} name={body.name} company={body.company} version={version} heading={head} mark={box} signature={
            <div>
              <label className="block text-[18px] font-semibold text-navy">Your full name<input value={name} onChange={(e) => setName(e.target.value)} maxLength={120} autoComplete="off" className="mb-6 mt-2 block min-h-[60px] w-full rounded-xl border-[3px] border-navy bg-white px-5 text-[22px] text-navy" /></label>
              <Pad value={ink} onChange={setInk} what="signature" />
            </div>} />
        )}
      </div>
      {!done && (
        <div className="border-t-[3px] border-navy bg-white px-4 py-3 sm:px-6">
          <div aria-live="assertive">{error && !open && <p className="mx-auto mb-3 max-w-[816px] border-l-[6px] border-red pl-4 text-[19px] font-semibold text-fg">{error}</p>}</div>
          <div className="mx-auto flex max-w-[816px] items-center justify-between gap-4">
            {at > 0 ? <button type="button" onClick={() => go(at - 1)} className={cn(big, 'border-[3px] border-navy !px-7 text-navy')}>Back</button> : <span />}
            {at < last ? <button type="button" onClick={() => (missing.length ? ask(missing[0]!) : go(at + 1))} className={cn(big, 'bg-red text-white sm:min-w-[250px]')}>{at === 0 ? 'Start' : missing.length ? (missing.length > 1 ? `Initial ${missing.length} places` : 'Initial here') : 'Next page'}</button>
              : <button type="button" onClick={sign} disabled={busy || !ink || name.trim().length < 2} className={cn(big, 'bg-red text-white sm:min-w-[250px]')}>{busy ? 'One moment…' : 'Sign it'}</button>}
          </div>
        </div>
      )}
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
