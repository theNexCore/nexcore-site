'use client';

import Image from 'next/image';
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from 'react';
import { bookHere, findMember, type WallResult } from '@/app/room-screen/actions';
import { cn } from '@/lib/cn';

type Slot = { starts: number; ends: number };
type Live = { now: number; version: string; taken: Slot[] };
type Screen = { at: 'home' } | { at: 'time' } | { at: 'who'; starts: number; minutes: number } | { at: 'guest' } | { at: 'done'; name: string; when: string };

const MIN = 60_000;
const STEP = 5 * MIN;
const LENGTHS = [15, 30, 45, 60, 90, 120, 180, 240];
const IDLE_MS = 60_000;

const clock = (t: number) => new Date(t).toLocaleTimeString('en-US', { timeZone: 'America/Chicago', hour: 'numeric', minute: '2-digit' });
const dayOf = (t: number) => new Date(t).toLocaleDateString('en-US', { timeZone: 'America/Chicago', weekday: 'long', month: 'long', day: 'numeric' });
const long = (m: number) => (m < 60 ? `${m} minutes` : m % 60 ? `${Math.floor(m / 60)}½ hours` : `${m / 60} ${m === 60 ? 'hour' : 'hours'}`);

const chip = 'min-h-[68px] rounded-2xl border-2 px-6 text-[22px] font-semibold';
const input = 'mt-2 block min-h-[68px] w-full rounded-xl border-2 border-[#8A97B8] bg-white px-5 text-[24px] font-normal text-navy focus:border-navy focus:outline-none focus:ring-4 focus:ring-navy/25';

/** The screen beside a room's door: open or in use, what's next, and a way to book it on the spot. */
export function RoomTablet({ name, capacity, first }: { name: string; capacity: string; first: Live }) {
  const [live, setLive] = useState(first);
  // The tablet's own clock can be wrong, so time comes from our server.
  const [now, setNow] = useState(first.now);
  const skew = useRef(0);
  const [lost, setLost] = useState(false);
  const [screen, setScreen] = useState<Screen>({ at: 'home' });
  const [fail, setFail] = useState<Extract<WallResult, { ok: false }> | null>(null);
  const [busy, start] = useTransition();
  const top = useRef<HTMLDivElement>(null);
  const home = useRef(true);
  home.current = screen.at === 'home';

  const go = useCallback((s: Screen) => {
    setFail(null);
    setScreen(s);
    top.current?.scrollTo({ top: 0 });
  }, []);

  const check = useCallback(async () => {
    try {
      const res = await fetch('/room-screen/status', { cache: 'no-store', signal: AbortSignal.timeout(10_000) });
      if (res.status === 401) return location.reload();
      if (!res.ok) throw new Error();
      const d = (await res.json()) as Live;
      skew.current = d.now - Date.now();
      setNow(d.now);
      setLost(false);
      setLive(d);
      // The site was updated. Pick up the new version while nobody's using it.
      if (d.version !== first.version && home.current) location.reload();
    } catch {
      setLost(true);
    }
  }, [first.version]);

  // Every 15 seconds in the daytime, once a minute overnight.
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>;
    let on = true;
    const loop = async () => {
      await check();
      if (!on) return;
      const hour = Number(new Date(Date.now() + skew.current).toLocaleString('en-US', { timeZone: 'America/Chicago', hour: 'numeric', hourCycle: 'h23' }));
      t = setTimeout(loop, hour >= 6 && hour < 22 ? 15_000 : 60_000);
    };
    void loop();
    const tick = setInterval(() => setNow(Date.now() + skew.current), 1000);
    return () => {
      on = false;
      clearTimeout(t);
      clearInterval(tick);
    };
  }, [check]);

  // Walk away and it goes back to the start.
  useEffect(() => {
    if (screen.at === 'home') return;
    let t: ReturnType<typeof setTimeout>;
    const arm = () => {
      clearTimeout(t);
      t = setTimeout(() => go({ at: 'home' }), screen.at === 'done' ? 8000 : IDLE_MS);
    };
    arm();
    window.addEventListener('pointerdown', arm);
    window.addEventListener('keydown', arm);
    return () => {
      clearTimeout(t);
      window.removeEventListener('pointerdown', arm);
      window.removeEventListener('keydown', arm);
    };
  }, [screen, go]);

  // Keeps the screen lit. Browsers can let go of this, so it's asked for again on every touch and every minute.
  useEffect(() => {
    let lock: WakeLockSentinel | undefined;
    let gone = false;
    const hold = () => {
      if (document.visibilityState !== 'visible' || (lock && !lock.released)) return;
      navigator.wakeLock?.request('screen').then((l) => (gone ? void l.release() : (lock = l)), () => {});
    };
    hold();
    const t = setInterval(hold, 60_000);
    document.addEventListener('visibilitychange', hold);
    window.addEventListener('pointerdown', hold);
    document.body.style.overflow = 'hidden';
    return () => {
      gone = true;
      clearInterval(t);
      document.removeEventListener('visibilitychange', hold);
      window.removeEventListener('pointerdown', hold);
      document.body.style.overflow = '';
      void lock?.release();
    };
  }, []);

  const taken = useMemo(() => live.taken.filter((s) => s.ends > now), [live.taken, now]);
  // Back-to-back bookings read as one stretch.
  let until = now;
  for (const s of taken) if (s.starts <= until) until = Math.max(until, s.ends);
  const inUse = until > now;
  const next = taken.find((s) => s.starts > now);
  const today = taken.filter((s) => dayOf(s.starts) === dayOf(now) || s.starts <= now);

  const send = (member: number, starts: number, minutes: number) =>
    start(async () => {
      setFail(null);
      let r: WallResult;
      try {
        r = await bookHere(member, starts, minutes);
      } catch {
        r = { ok: false, error: 'The internet dropped out. Please try once more.' };
      }
      if (r.ok) go({ at: 'done', name: r.name, when: r.when });
      else {
        if (r.retime) setScreen({ at: 'time' });
        setFail(r);
      }
      void check();
    });

  const plain = screen.at !== 'home' && screen.at !== 'done';
  return (
    <div ref={top} role="dialog" aria-modal="true" aria-label={`${name} booking`} className={cn('fixed inset-0 z-[200] overflow-y-auto', plain ? 'on-light bg-white' : cn('text-white', inUse && screen.at === 'home' ? 'bg-[#A8040E]' : 'bg-navy'))}>
      <div className="mx-auto flex min-h-full w-full max-w-[1200px] flex-col px-6 py-7 sm:px-10">
        <div className="flex items-center justify-between gap-4">
          <span className="rounded-2xl bg-white px-4 py-2"><Image src="/logo/nexcore-wordmark-alt.svg" alt="NexCore" width={10517} height={3307} priority className="h-[44px] w-auto" /></span>
          {plain ? <button type="button" onClick={() => go({ at: 'home' })} className="min-h-[60px] rounded-pill border-2 border-navy px-8 text-[20px] font-semibold text-navy">Start over</button>
            : <p suppressHydrationWarning className="text-right text-[20px] leading-tight"><strong className="block font-sora text-[34px] font-semibold tabular-nums">{clock(now)}</strong>{dayOf(now)}</p>}
        </div>
        {lost && <p role="status" className="mt-5 rounded-xl bg-white px-5 py-3 text-[20px] font-semibold text-[#A8040E]">Not connected to the internet. These times may be out of date.</p>}

        {screen.at === 'home' && (
          <div className="grid flex-1 content-center items-center gap-10 py-6 landscape:grid-cols-[1.35fr_1fr]">
            <div>
              <h1 className="text-[28px] font-semibold">{name}</h1>
              <p aria-live="polite" className="mt-1 font-sora text-[clamp(64px,11vw,128px)] font-semibold leading-[0.98] tracking-[-0.03em]">{inUse ? 'In use' : 'Open'}</p>
              <p suppressHydrationWarning className="mt-4 text-[30px] leading-snug">{inUse ? `Until ${clock(until)}` : next ? (dayOf(next.starts) === dayOf(now) ? `Until ${clock(next.starts)}` : 'For the rest of the day') : 'For the rest of the day'}</p>
              <button type="button" onClick={() => go({ at: 'time' })} className={cn('mt-8 min-h-[88px] w-full max-w-[480px] rounded-pill px-10 text-[28px] font-semibold active:scale-[0.99]', inUse ? 'bg-white text-navy' : 'bg-red text-white')}>{inUse ? 'Book it for later' : 'Book this room'}</button>
            </div>
            <div className="rounded-3xl bg-white p-7 text-navy">
              <h2 className="text-[24px] font-semibold">Booked today</h2>
              {today.length === 0 ? <p className="mt-3 text-[21px]">Nothing else today.</p> : (
                <ul suppressHydrationWarning className="mt-3 divide-y divide-line">{today.slice(0, 6).map((s) => <li key={s.starts} className="py-3 text-[23px] font-semibold tabular-nums">{s.starts <= now ? `Now to ${clock(s.ends)}` : `${clock(s.starts)} to ${clock(s.ends)}`}</li>)}</ul>
              )}
              {today.length > 6 && <p className="text-[20px]">And {today.length - 6} more.</p>}
              <p className="mt-4 text-[19px]">{capacity}</p>
            </div>
          </div>
        )}

        {screen.at === 'done' && (
          <div role="status" className="flex flex-1 flex-col items-center justify-center text-center">
            <p className="font-sora text-[clamp(48px,8vw,88px)] font-semibold leading-none tracking-[-0.03em]">It&rsquo;s yours, {screen.name}</p>
            <p className="mt-6 text-[30px]">{name}. {screen.when}.</p>
            <p className="mt-3 text-[22px]">We emailed you the details.</p>
            <button type="button" onClick={() => go({ at: 'home' })} className="mt-10 min-h-[72px] rounded-pill bg-white px-12 text-[24px] font-semibold text-navy">Done</button>
          </div>
        )}

        {fail && plain && (
          <div role="alert" className="mt-6 flex items-center gap-6 border-l-[6px] border-red pl-5">
            <p className="flex-1 text-[22px] font-semibold text-navy">{fail.error}</p>
            {fail.phone && <Qr src="/qr/member-rooms.svg" alt="Code to scan to book on your phone" />}
          </div>
        )}
        {screen.at === 'time' && <When name={name} now={now} taken={taken} onPick={(starts, minutes) => go({ at: 'who', starts, minutes })} />}
        {screen.at === 'who' && <Who key="who" title={`${name}, ${clock(screen.starts)} to ${clock(screen.starts + screen.minutes * MIN)}`} busy={busy} onBack={() => go({ at: 'time' })} onPick={(id) => send(id, screen.starts, screen.minutes)} onGuest={() => go({ at: 'guest' })} />}
        {screen.at === 'guest' && (
          <div className="flex flex-1 flex-col items-center justify-center py-8 text-center">
            <h1 className="font-sora text-[44px] font-semibold leading-tight text-navy">Book it on your phone</h1>
            <p className="mb-8 mt-4 max-w-[620px] text-[24px] text-navy">Point your phone&rsquo;s camera here to pick your time and pay. One hour is the shortest you can book.</p>
            <Qr big src="/qr/book-a-room.svg" alt="Code to scan to book and pay for a room" />
          </div>
        )}
      </div>
    </div>
  );
}

function Qr({ src, alt, big }: { src: string; alt: string; big?: boolean }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt={alt} className={cn('shrink-0 bg-white', big ? 'h-[280px] w-[280px]' : 'h-[150px] w-[150px]')} />;
}

function When({ name, now, taken, onPick }: { name: string; now: number; taken: Slot[]; onPick: (starts: number, minutes: number) => void }) {
  const base = Math.floor(now / STEP) * STEP;
  const room = (t: number) => {
    if (taken.some((s) => s.starts <= t && s.ends > t)) return 0;
    const n = taken.find((s) => s.starts > t);
    return n ? Math.floor((n.starts - t) / MIN) : Infinity;
  };
  const half = 30 * MIN;
  const starts = [base, ...Array.from({ length: 47 }, (_, i) => (Math.floor(base / half) + 1 + i) * half)];
  // The moment a booking ends is worth offering too, when it isn't on the half hour.
  for (const s of taken) if (s.ends > base && s.ends % half && s.ends < base + 23 * 60 * MIN) starts.push(s.ends);
  const open = [...new Set(starts)].sort((a, b) => a - b).filter((t) => room(t) >= LENGTHS[0]! && (t === base || dayOf(t) === dayOf(now)));
  const [picked, setPicked] = useState<number | null>(null);
  // "Now" moves along while they're deciding.
  const isNow = (t: number) => t === base;
  const at = picked !== null && open.includes(picked) ? picked : picked !== null && picked < base && open.includes(base) ? base : (open[0] ?? null);
  const lengths = at === null ? [] : LENGTHS.filter((l) => l <= room(at));
  return (
    <div className="flex flex-1 flex-col justify-center py-8 text-navy">
      {at === null ? <><h1 className="font-sora text-[44px] font-semibold leading-tight">{name} is full for the rest of today</h1><p className="mt-4 text-[24px]">You can book another day on your phone.</p></> : (
        <>
          <h1 className="font-sora text-[40px] font-semibold leading-tight">When do you need it?</h1>
          <div className="mt-6 flex max-h-[236px] flex-wrap gap-3 overflow-y-auto">
            {open.map((t) => <button key={t} type="button" aria-pressed={t === at} onClick={() => setPicked(t)} className={cn(chip, t === at ? 'border-navy bg-navy text-white' : 'border-[#8A97B8] text-navy')}>{isNow(t) ? 'Now' : clock(t)}</button>)}
          </div>
          <h2 className="mt-9 font-sora text-[34px] font-semibold leading-tight">For how long?</h2>
          <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-4">
            {lengths.map((l) => <button key={l} type="button" onClick={() => onPick(at, l)} className="min-h-[92px] rounded-2xl bg-red px-4 text-white active:scale-[0.99]"><strong className="block text-[25px] font-semibold leading-tight">{long(l)}</strong><span className="text-[19px]">until {clock(at + l * MIN)}</span></button>)}
          </div>
        </>
      )}
    </div>
  );
}

function Who({ title, busy, onBack, onPick, onGuest }: { title: string; busy: boolean; onBack: () => void; onPick: (id: number) => void; onGuest: () => void }) {
  const [q, setQ] = useState('');
  const [hits, setHits] = useState<{ id: number; label: string; company: string }[] | null>(null);
  useEffect(() => {
    if (q.trim().length < 2) return setHits(null);
    let on = true;
    const t = setTimeout(() => {
      findMember(q).then((r) => on && setHits(r), () => on && setHits([]));
    }, 250);
    return () => {
      on = false;
      clearTimeout(t);
    };
  }, [q]);
  return (
    <div className="mx-auto w-full max-w-[820px] py-7 text-navy">
      <h1 className="font-sora text-[38px] font-semibold leading-tight">{title}</h1>
      <button type="button" onClick={onBack} className="min-h-[52px] text-[20px] font-semibold underline underline-offset-4">Change the time</button>
      <label className="mt-3 block text-[22px] font-semibold">Type your name, then tap it<input autoFocus value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" autoCorrect="off" spellCheck={false} maxLength={60} className={input} /></label>
      <div aria-live="polite" className="mt-4 grid gap-3 sm:grid-cols-2">
        {hits?.map((h) => <button key={h.id} type="button" disabled={busy} onClick={() => onPick(h.id)} className="min-h-[80px] rounded-2xl border-2 border-navy px-6 text-left active:bg-navy active:text-white disabled:opacity-60"><strong className="block text-[24px] font-semibold leading-tight">{h.label}</strong><span className="text-[18px]">{h.company}</span></button>)}
        {hits?.length === 0 && <p className="text-[21px]">No member by that name.</p>}
      </div>
      <button type="button" onClick={onGuest} className="mt-6 min-h-[68px] w-full rounded-pill border-2 border-navy px-8 text-[22px] font-semibold">I&rsquo;m not a member</button>
    </div>
  );
}
