'use client';

import { useEffect, useRef, useState } from 'react';

type Rec = { lang: string; continuous: boolean; interimResults: boolean; start(): void; stop(): void; onresult: ((e: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null; onend: (() => void) | null; onerror: ((e?: unknown) => void) | null };

/** Tap to talk instead of typing: what they say is added to the box named `target`. Hidden where the browser can't listen. */
export function Dictate({ target }: { target: string }) {
  const [ok, setOk] = useState(false);
  const [on, setOn] = useState(false);
  const [err, setErr] = useState('');
  const rec = useRef<Rec | null>(null);
  const btn = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setOk(typeof window !== 'undefined' && Boolean((window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown }).SpeechRecognition || (window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition));
    return () => rec.current?.stop();
  }, []);
  if (!ok) return null;
  const box = () => btn.current?.closest('form')?.querySelector<HTMLInputElement | HTMLTextAreaElement>(`[name="${target}"]`) ?? null;
  const toggle = () => {
    if (on) return rec.current?.stop();
    const W = window as unknown as { SpeechRecognition?: new () => Rec; webkitSpeechRecognition?: new () => Rec };
    const R = W.SpeechRecognition ?? W.webkitSpeechRecognition!;
    const r = new R();
    r.lang = 'en-US';
    r.continuous = true;
    r.interimResults = false;
    r.onresult = (e) => {
      const el = box();
      if (!el) return;
      let said = '';
      for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i]!.isFinal) said += e.results[i]![0].transcript;
      said = said.trim();
      if (!said) return;
      const cur = el.value.trim();
      el.value = (cur ? `${cur} ${said}` : said.charAt(0).toUpperCase() + said.slice(1)).slice(0, el.maxLength > 0 ? el.maxLength : 1500);
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    };
    r.onend = () => setOn(false);
    r.onerror = (e?: unknown) => { setOn(false); const code = (e as { error?: string } | undefined)?.error; setErr(code === 'not-allowed' || code === 'service-not-allowed' ? 'The microphone is blocked. Allow it in the browser’s site settings, then try again.' : code === 'no-speech' ? 'Didn’t hear anything. Try again.' : 'That didn’t work. Try again.'); };
    rec.current = r;
    setErr('');
    try { r.start(); } catch { setErr('That didn’t work. Try again.'); return; }
    setOn(true);
  };
  return (
    <span className="block">
    <button ref={btn} type="button" onClick={toggle} aria-pressed={on} className={`mt-2 inline-flex min-h-[44px] items-center gap-2 rounded-full border-2 px-4 text-[16px] font-semibold ${on ? 'border-red bg-red text-white' : 'border-navy text-navy'}`}>
      {on ? '■ Stop, I’m done' : '🎤 Talk instead'}
    </button>
    {on && <span className="ml-3 text-[16px] font-semibold text-red">Listening…</span>}
    {err && <span className="mt-1 block text-[16px] font-semibold text-red">{err}</span>}
    </span>
  );
}
