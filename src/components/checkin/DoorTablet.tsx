'use client';

import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState, useTransition } from 'react';
import { cn } from '@/lib/cn';
import { findGuest, guestIn, memberIn, visitorIn, walkInTo, type Done } from '@/app/checkin/actions';

type Ev = { slug: string; title: string; time: string };
type Mem = { slug: string; name: string; business: string; photo: string | null };
type Screen = { at: 'home' } | { at: 'member' } | { at: 'unlisted' } | { at: 'visitor' } | { at: 'events' } | { at: 'event'; ev: Ev } | { at: 'walkin'; ev: Ev } | { at: 'done'; name: string };

const IDLE_MS = 60_000;
const REASONS = ['A tour', 'A meeting', 'A day pass', 'A delivery', 'Something else'];

const input = 'block min-h-[64px] w-full rounded-xl border-2 border-[#8A97B8] bg-white px-5 text-[22px] text-navy focus:border-navy focus:outline-none focus:ring-4 focus:ring-navy/25';
const big = 'min-h-[76px] w-full rounded-pill bg-red px-8 text-[24px] font-semibold text-white active:scale-[0.99] disabled:opacity-60';

function Field({ name, label, ...rest }: { name: string; label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return <label className="block text-[20px] font-semibold text-navy">{label}<input name={name} autoComplete="off" autoCorrect="off" className={cn(input, 'mt-2 font-normal')} {...rest} /></label>;
}

/**
 * The front-door screen. It covers the whole page, forgets everything between
 * people, and goes back to the start when someone walks away mid-way.
 */
export function DoorTablet({ events, members }: { events: Ev[]; members: Mem[] }) {
  const router = useRouter();
  const [screen, setScreen] = useState<Screen>({ at: 'home' });
  const [error, setError] = useState('');
  const [busy, start] = useTransition();
  const top = useRef<HTMLDivElement>(null);

  const go = useCallback((s: Screen) => {
    setError('');
    setScreen(s);
    top.current?.scrollTo({ top: 0 });
  }, []);

  // Everything typed is dropped after a minute without a touch, or 6 seconds after check-in.
  useEffect(() => {
    if (screen.at === 'home') return;
    let t: ReturnType<typeof setTimeout>;
    const arm = () => {
      clearTimeout(t);
      t = setTimeout(() => go({ at: 'home' }), screen.at === 'done' ? 6000 : IDLE_MS);
    };
    arm();
    if (screen.at === 'done') return () => clearTimeout(t);
    window.addEventListener('pointerdown', arm);
    window.addEventListener('keydown', arm);
    return () => {
      clearTimeout(t);
      window.removeEventListener('pointerdown', arm);
      window.removeEventListener('keydown', arm);
    };
  }, [screen, go]);

  // Picks up new events and members, only while nobody is using it.
  useEffect(() => {
    if (screen.at !== 'home') return;
    const t = setInterval(() => router.refresh(), 5 * 60_000);
    return () => clearInterval(t);
  }, [screen.at, router]);

  // Keeps the tablet from going to sleep where the browser allows it.
  useEffect(() => {
    let lock: { release(): Promise<void> } | undefined;
    const hold = () => {
      if (document.visibilityState === 'visible') navigator.wakeLock?.request('screen').then((l) => (lock = l), () => {});
    };
    hold();
    document.addEventListener('visibilitychange', hold);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('visibilitychange', hold);
      document.body.style.overflow = '';
      void lock?.release();
    };
  }, []);

  const run = (job: () => Promise<Done>) =>
    start(async () => {
      setError('');
      let r: Done;
      try {
        r = await job();
      } catch {
        r = { ok: false, error: 'The internet dropped out. Please try once more.' };
      }
      if (r.ok) go({ at: 'done', name: r.name });
      else setError(r.error);
    });

  const home = screen.at === 'home' || screen.at === 'done';
  return (
    <div ref={top} role="dialog" aria-modal="true" aria-label="Front-door check-in" className={cn('fixed inset-0 z-[200] overflow-y-auto', home ? 'on-navy vivid' : 'on-light bg-white')}>
      <div className="mx-auto flex min-h-full w-full max-w-[1040px] flex-col px-6 py-8 sm:px-10">
        <div className="flex items-center justify-between gap-4">
          <span className="rounded-2xl bg-white px-5 py-3">
            <Image src="/logo/nexcore-wordmark-alt.svg" alt="NexCore" width={10517} height={3307} priority className="h-[52px] w-auto" />
          </span>
          {!home && <button type="button" onClick={() => go({ at: 'home' })} className="min-h-[60px] rounded-pill border-2 border-navy px-8 text-[20px] font-semibold text-navy">Start over</button>}
        </div>

        <div className="flex flex-1 flex-col justify-center py-8">
          {screen.at === 'home' && (
            <>
              <h1 className="font-sora text-[clamp(44px,7vw,76px)] font-semibold leading-[1.02] tracking-[-0.03em] text-white">Welcome to NexCore</h1>
              <p className="mt-4 text-[26px] text-white">Everyone checks in. It takes a few seconds.</p>
              <div className="mt-10 grid gap-5">
                <Choice onClick={() => go({ at: 'member' })} tone="red">I&rsquo;m a member</Choice>
                {events.length > 0 && <Choice onClick={() => go(events.length === 1 ? { at: 'event', ev: events[0]! } : { at: 'events' })} tone="white">I&rsquo;m here for an event</Choice>}
                <Choice onClick={() => go({ at: 'visitor' })} tone="white">I&rsquo;m visiting</Choice>
              </div>
            </>
          )}
          {screen.at === 'done' && (
            <div role="status" className="text-center">
              <p className="font-sora text-[clamp(52px,9vw,96px)] font-semibold leading-none tracking-[-0.03em] text-white">Welcome, {screen.name}</p>
              <p className="mt-6 text-[30px] text-white">You&rsquo;re checked in. Come on in.</p>
              <button type="button" onClick={() => go({ at: 'home' })} className="mt-12 min-h-[72px] rounded-pill bg-white px-12 text-[24px] font-semibold text-navy">Next person</button>
            </div>
          )}
          {error && <p role="alert" className="mb-6 border-l-[6px] border-red pl-5 text-[22px] font-semibold text-navy">{error}</p>}
          {screen.at === 'member' && <Members members={members} busy={busy} onPick={(m) => run(() => memberIn(m.slug))} onMissing={() => go({ at: 'unlisted' })} />}
          {screen.at === 'unlisted' && (
            <Form title="Member check-in" busy={busy} onSend={(d) => run(() => visitorIn({ ...d, member: true, reason: 'Member, not on the list yet' }))}>
              <Field name="name" label="Your name" autoFocus required maxLength={120} />
              <Field name="company" label="Your business" maxLength={120} />
            </Form>
          )}
          {screen.at === 'visitor' && (
            <Form title="Glad you’re here" busy={busy} onSend={(d) => run(() => visitorIn(d))}>
              <Field name="name" label="Your name" autoFocus required maxLength={120} />
              <Field name="company" label="Business (optional)" maxLength={120} />
              <fieldset>
                <legend className="text-[20px] font-semibold text-navy">What brings you in? (optional)</legend>
                <div className="mt-3 flex flex-wrap gap-3">
                  {REASONS.map((r) => (
                    <label key={r} className="inline-flex min-h-[60px] cursor-pointer items-center rounded-pill border-2 border-[#8A97B8] px-7 text-[20px] text-navy has-[:checked]:border-navy has-[:checked]:bg-navy has-[:checked]:text-white has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-navy/30">
                      <input type="radio" name="reason" value={r} className="sr-only" />{r}
                    </label>
                  ))}
                </div>
              </fieldset>
              <Field name="seeing" label="Who are you here to see? (optional)" maxLength={120} />
              <Field name="phone" label="Phone (optional)" type="tel" inputMode="tel" maxLength={40} />
            </Form>
          )}
          {screen.at === 'events' && (
            <>
              <h1 className="font-sora text-[44px] font-semibold leading-tight text-navy">Which event?</h1>
              <div className="mt-8 grid gap-4">
                {events.map((ev) => (
                  <button key={ev.slug} type="button" onClick={() => go({ at: 'event', ev })} className="min-h-[92px] rounded-2xl border-2 border-navy px-7 py-4 text-left text-navy active:bg-navy active:text-white">
                    <span className="block font-sora text-[26px] font-semibold leading-tight">{ev.title}</span><span className="text-[20px]">{ev.time}</span>
                  </button>
                ))}
              </div>
            </>
          )}
          {screen.at === 'event' && <Guests ev={screen.ev} busy={busy} onPick={(id) => run(() => guestIn(screen.ev.slug, id))} onMissing={() => go({ at: 'walkin', ev: screen.ev })} />}
          {screen.at === 'walkin' && (
            <Form title={screen.ev.title} busy={busy} onSend={(d) => run(() => walkInTo(screen.ev.slug, d))}>
              <Field name="name" label="Your name" autoFocus required maxLength={120} />
              <Field name="email" label="Email (optional)" type="email" inputMode="email" maxLength={160} />
              <Field name="company" label="Business (optional)" maxLength={120} />
              <Field name="phone" label="Phone (optional)" type="tel" inputMode="tel" maxLength={40} />
            </Form>
          )}
        </div>
      </div>
    </div>
  );
}

function Choice({ tone, ...rest }: { tone: 'red' | 'white' } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" className={cn('min-h-[112px] w-full rounded-3xl px-9 text-left font-sora text-[34px] font-semibold active:scale-[0.99]', tone === 'red' ? 'bg-red text-white' : 'bg-white text-navy')} {...rest} />;
}

function Form({ title, busy, onSend, children }: { title: string; busy: boolean; onSend: (d: Record<string, string>) => void; children: React.ReactNode }) {
  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        onSend(Object.fromEntries([...new FormData(e.currentTarget)].map(([k, v]) => [k, String(v)])));
      }}
      className="mx-auto w-full max-w-[720px] space-y-6"
    >
      <h1 className="font-sora text-[44px] font-semibold leading-tight text-navy">{title}</h1>
      {children}
      <button type="submit" disabled={busy} className={big}>{busy ? 'One moment…' : 'Check in'}</button>
    </form>
  );
}

function Members({ members, busy, onPick, onMissing }: { members: Mem[]; busy: boolean; onPick: (m: Mem) => void; onMissing: () => void }) {
  const [q, setQ] = useState('');
  const k = q.trim().toLowerCase();
  const found = members.filter((m) => !k || m.name.toLowerCase().includes(k) || m.business.toLowerCase().includes(k));
  return (
    <div className="self-start justify-self-start w-full">
      <h1 className="font-sora text-[44px] font-semibold leading-tight text-navy">Tap your name</h1>
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Or type to find it" aria-label="Find your name" autoComplete="off" autoCorrect="off" className={cn(input, 'mt-5 placeholder:text-[#5A678A]')} />
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        {found.map((m) => (
          <button key={m.slug} type="button" disabled={busy} onClick={() => onPick(m)} className="flex min-h-[96px] items-center gap-5 rounded-2xl border-2 border-line p-3 text-left active:border-navy active:bg-navy active:text-white disabled:opacity-60">
            {m.photo ? <Image src={m.photo} alt="" width={160} height={160} sizes="80px" className="h-[72px] w-[72px] shrink-0 rounded-xl object-cover" /> : <span aria-hidden="true" className="flex h-[72px] w-[72px] shrink-0 items-center justify-center rounded-xl bg-navy font-sora text-[26px] font-semibold text-white">{m.name.replace(/^Colonel /, '').split(/\s+/).map((p) => p[0]).slice(0, 2).join('')}</span>}
            <span className="min-w-0"><span className="block text-[22px] font-semibold leading-tight">{m.name}</span><span className="mt-1 block text-[18px] leading-tight">{m.business}</span></span>
          </button>
        ))}
      </div>
      <button type="button" onClick={onMissing} className="mt-8 min-h-[64px] text-[20px] font-semibold text-navy underline underline-offset-4">I&rsquo;m a member, but my name isn&rsquo;t here</button>
    </div>
  );
}

function Guests({ ev, busy, onPick, onMissing }: { ev: Ev; busy: boolean; onPick: (id: number) => void; onMissing: () => void }) {
  const [q, setQ] = useState('');
  const [hits, setHits] = useState<{ id: number; label: string }[]>([]);
  useEffect(() => {
    if (q.trim().length < 2) return setHits([]);
    let live = true;
    const t = setTimeout(() => {
      findGuest(ev.slug, q).then((r) => live && setHits(Array.isArray(r) ? r : []), () => live && setHits([]));
    }, 250);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [q, ev.slug]);
  return (
    <div className="mx-auto w-full max-w-[720px]">
      <h1 className="font-sora text-[44px] font-semibold leading-tight text-navy">{ev.title}</h1>
      <p className="mt-2 text-[22px]">{ev.time}</p>
      <label className="mt-7 block text-[20px] font-semibold text-navy">Type your name<input autoFocus value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" autoCorrect="off" className={cn(input, 'mt-2 font-normal')} /></label>
      <div aria-live="polite" className="mt-5 grid gap-3">
        {hits.map((h) => <button key={h.id} type="button" disabled={busy} onClick={() => onPick(h.id)} className="min-h-[76px] rounded-2xl border-2 border-navy px-7 text-left text-[24px] font-semibold text-navy active:bg-navy active:text-white disabled:opacity-60">{h.label}</button>)}
      </div>
      <button type="button" onClick={onMissing} className="mt-8 min-h-[72px] w-full rounded-pill border-2 border-navy px-8 text-[22px] font-semibold text-navy">I haven&rsquo;t registered yet</button>
    </div>
  );
}
