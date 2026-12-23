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
  const at = (e: { clientX: number; clientY: number }) => {
    const r = box.current!.getBoundingClientRect();
    const c = (v: number, max: number) => Math.max(0, Math.min(max, Math.round(v)));
    return [c(((e.clientX - r.left) / r.width) * 600, 600), c(((e.clientY - r.top) / r.height) * 200, 200)];
  };
  const add = (pts: number[], fresh: boolean) => {
    const all = live.current;
    live.current = fresh ? [...all, pts] : [...all.slice(0, -1), [...all[all.length - 1]!, ...pts]];
    onChange({ strokes: live.current });
  };
  return (
    <div>
      <div className="flex items-end justify-between"><p className="text-[18px] font-semibold text-navy">Your {what}</p>{strokes.length > 0 && <button type="button" onClick={() => onChange(null)} className="min-h-[44px] text-[17px] font-semibold text-navy underline underline-offset-4">Clear</button>}</div>
      <div className="relative mt-1">
        <svg ref={box} viewBox="0 0 600 200" role="img" aria-label={`Draw your ${what} here`} data-pad={what} className="block aspect-[3/1] w-full touch-none select-none rounded-xl border-[3px] border-navy bg-white"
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
        {!strokes.length && <p className="pointer-events-none absolute inset-x-0 top-[12%] px-4 text-center text-[16px] text-body sm:text-[19px]">Write with your finger</p>}
      </div>
    </div>
  );
}

interface Mine { name: string; initials: InkData; signature: InkData }
const lettersOf = (name: string) => name.split(/\s+/).filter(Boolean).map((w) => w[0]!.toUpperCase()).join('').slice(0, 4);

/** Set once, like DocuSign: type it or draw it, then tap each place to put it there. */
function Adopt({ first, had, onDone, onClose }: { first: string; had: Mine | null; onDone: (m: Mine) => void; onClose: () => void }) {
  const [draw, setDraw] = useState(Boolean(had && 'strokes' in had.signature));
  const [name, setName] = useState(had?.name ?? first);
  const [letters, setLetters] = useState(had && 'typed' in had.initials ? had.initials.typed : lettersOf(had?.name ?? first));
  const [edited, setEdited] = useState(false);
  const [sig, setSig] = useState<InkData | null>(had && 'strokes' in had.signature ? had.signature : null);
  const [ini, setIni] = useState<InkData | null>(had && 'strokes' in had.initials ? had.initials : null);
  const full = name.replace(/\s+/g, ' ').trim(), short = letters.trim();
  const mine: Mine | null = full.length < 2 ? null : draw ? (sig && ini ? { name: full, signature: sig, initials: ini } : null) : short ? { name: full, signature: { typed: full.slice(0, 80) }, initials: { typed: short } } : null;
  const input = 'mt-1.5 block min-h-[58px] w-full rounded-xl border-[3px] border-navy bg-white px-4 text-[21px] text-navy';
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (mine) onDone(mine); }}>
      <h2 className="agr-head text-[40px] text-navy">Your signature</h2>
      <p className="mt-1 text-[18px]">Set it once. Then tap each place to put it there.</p>
      <div className="mt-5 grid gap-4 sm:grid-cols-[1fr_170px]">
        <label className="text-[17px] font-semibold text-navy">Full name<input name="full" value={name} maxLength={120} autoComplete="off" onChange={(e) => { setName(e.target.value); if (!edited) setLetters(lettersOf(e.target.value)); }} className={input} /></label>
        {!draw && <label className="text-[17px] font-semibold text-navy">Initials<input name="letters" value={letters} maxLength={6} autoComplete="off" onChange={(e) => { setLetters(e.target.value); setEdited(true); }} className={input} /></label>}
      </div>
      <div role="group" aria-label="Type it or draw it" className="mt-5 flex gap-3">
        {([[false, 'Type it'], [true, 'Draw it']] as const).map(([v, t]) => <button key={t} type="button" aria-pressed={draw === v} onClick={() => setDraw(v)} className={cn('min-h-[52px] rounded-pill border-[3px] border-navy px-6 text-[18px] font-semibold', draw === v ? 'bg-navy text-white' : 'text-navy')}>{t}</button>)}
      </div>
      {draw ? <div className="mt-4 grid gap-4 sm:grid-cols-2"><Pad value={sig} onChange={setSig} what="signature" /><Pad value={ini} onChange={setIni} what="initials" /></div> : (
        <div className="mt-4 grid grid-cols-[1fr_auto] items-end gap-6 rounded-xl border-2 border-[#8fb4f0] bg-[#f4f8fe] px-5 py-3">
          <div className="min-w-0">{full && <Ink ink={{ typed: full.slice(0, 80) }} label="Your signature" className="h-[92px] w-full max-w-[330px]" />}<p className="border-t-2 border-navy pt-1 text-[14px]">Signature</p></div>
          <div className="w-[120px]">{short && <Ink ink={{ typed: short }} label="Your initials" className="h-[92px] w-full" />}<p className="border-t-2 border-navy pt-1 text-[14px]">Initials</p></div>
        </div>
      )}
      <p className="mt-4 text-[15.5px] leading-snug">By choosing Adopt and use, I agree these are my signature and initials, and they count the same as if I wrote them on paper.</p>
      <div className="mt-5 flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
        <button type="button" onClick={onClose} className={cn(big, 'border-[3px] border-navy text-navy')}>Close</button>
        <button type="submit" disabled={!mine} className={cn(big, 'bg-red text-white')}>Adopt and use</button>
      </div>
    </form>
  );
}

export function Signing({ token, body, had, back, signed, version }: { signed: boolean; token: string; body: Body; had: Record<string, InkData>; back: string; version: string }) {
  const pages = useMemo(() => layout(body.parts, body.letter), [body]);
  const last = pages.length - 1;
  const [at, setAt] = useState(0);
  const [marks, setMarks] = useState(had);
  const [mine, setMine] = useState<Mine | null>(null);
  /** The place waiting for their signature or initials to be set up. 'none' is the first time, from the cover. */
  const [setup, setSetup] = useState<string | null>(null);
  const [placed, setPlaced] = useState(false);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState(signed);
  const top = useRef<HTMLDivElement>(null);
  const head = useRef<HTMLHeadingElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { top.current?.scrollTo(0, 0); head.current?.focus({ preventScroll: true }); }, [at, done]);
  useEffect(() => { const d = dialog.current; if (setup && !d?.open) d?.showModal(); if (!setup && d?.open) d.close(); }, [setup]);
  // The page behind this screen doesn't scroll.
  useEffect(() => { document.documentElement.style.overflow = 'hidden'; return () => { document.documentElement.style.overflow = ''; }; }, []);

  const page = pages[at]!;
  const need = spotsOn(page);
  const missing = need.filter((n) => !marks[n.spot]);
  const go = (n: number) => { setError(''); setAt(n); };

  /** Puts their initials on one place. Saved right then, with the time from our own clock. */
  async function stamp(spot: string, who: Mine | null = mine) {
    if (busy) return;
    if (!who) return setSetup(spot);
    setBusy(spot); setError('');
    const r = await putInitial(token, spot, JSON.stringify(who.initials)).catch(() => LOST);
    setBusy('');
    if (r) setError(r); else setMarks((m) => ({ ...m, [spot]: who.initials }));
  }
  const adopt = (m: Mine) => {
    const spot = setup;
    setMine(m); setSetup(null);
    if (spot === 'sign') setPlaced(true);
    else if (spot === 'none') go(1);
    else if (spot) void stamp(spot, m);
  };
  async function sign() {
    if (!mine || busy) return;
    setBusy('sign'); setError('');
    const r = await finish(token, JSON.stringify(mine.signature), mine.name).catch(() => LOST);
    setBusy('');
    if (r) setError(r); else setDone(true);
  }
  /** Takes them to the next place that's still empty. */
  const find = (spot: string) => { const b = top.current?.querySelector<HTMLElement>(`[data-spot="${spot}"]`); b?.scrollIntoView({ block: 'center', behavior: 'smooth' }); b?.focus({ preventScroll: true }); };
  const tag = 'grid shrink-0 place-items-center rounded-lg text-[18px] font-bold';
  const box = (spot: string) => marks[spot] ? (
    <button type="button" onClick={() => setSetup(spot)} data-spot={spot} aria-label="Your initials. Tap to change them." className={cn(tag, 'h-[62px] w-[168px] border-b-[3px] border-navy bg-[#f4f8fe]')}><Ink ink={marks[spot]!} label="Your initials" className="h-full w-full" /></button>
  ) : (
    <button type="button" onClick={() => stamp(spot)} disabled={busy === spot} data-spot={spot} className={cn(tag, 'h-[62px] w-[168px] bg-[#ffd84d] text-navy shadow-[0_3px_0_#d9a900] focus-visible:ring-4')}>{busy === spot ? 'One moment…' : 'Initial here'}</button>
  );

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
              {mine && placed ? (
                <button type="button" onClick={() => setSetup('sign')} data-spot="sign" aria-label="Your signature. Tap to change it." className="block h-[130px] w-full max-w-[440px] rounded-t-lg border-b-[3px] border-navy bg-[#f4f8fe]"><Ink ink={mine.signature} label="Your signature" className="h-full w-full" /></button>
              ) : <button type="button" onClick={() => (mine ? setPlaced(true) : setSetup('sign'))} data-spot="sign" className={cn(tag, 'h-[104px] w-full max-w-[440px] bg-[#ffd84d] text-[26px] text-navy shadow-[0_4px_0_#d9a900]')}>Sign here</button>}
              <p className="mt-3 text-[20px] font-semibold text-navy">{mine?.name ?? body.name}</p>
              <p className="mt-1 text-[16px]">The date and time go on when you press Finish.</p>
            </div>} />
        )}
      </div>
      {!done && (
        <div className="border-t-[3px] border-navy bg-white px-4 py-3 sm:px-6">
          <div aria-live="assertive">{error && <p className="mx-auto mb-3 max-w-[816px] border-l-[6px] border-red pl-4 text-[19px] font-semibold text-fg">{error}</p>}</div>
          <div className="mx-auto flex max-w-[816px] items-center justify-between gap-4">
            {at > 0 ? <button type="button" onClick={() => go(at - 1)} className={cn(big, 'border-[3px] border-navy !px-7 text-navy')}>Back</button> : <span />}
            {at === 0 ? <button type="button" onClick={() => (mine ? go(1) : setSetup('none'))} className={cn(big, 'bg-red text-white sm:min-w-[250px]')}>Start</button>
              : at < last ? <button type="button" onClick={() => (missing.length ? find(missing[0]!.spot) : go(at + 1))} className={cn(big, 'bg-red text-white sm:min-w-[250px]')}>{missing.length ? `${missing.length} to initial` : 'Next page'}</button>
                : placed ? <button type="button" onClick={sign} disabled={Boolean(busy)} className={cn(big, 'bg-red text-white sm:min-w-[250px]')}>{busy ? 'One moment…' : 'Finish'}</button>
                  : <button type="button" onClick={() => find('sign')} className={cn(big, 'bg-red text-white sm:min-w-[250px]')}>Next: sign</button>}
          </div>
        </div>
      )}
      <dialog ref={dialog} onClose={() => setSetup(null)} aria-label="Your signature and initials" className="max-h-[calc(100dvh-24px)] w-[min(760px,calc(100vw-24px))] overflow-y-auto rounded-[24px] border-0 bg-white p-6 text-body shadow-2xl backdrop:bg-[#001018]/70 sm:p-9">
        {setup && <Adopt first={body.name} had={mine} onDone={adopt} onClose={() => setSetup(null)} />}
      </dialog>
    </div>
  );
}
