'use client';

import { useEffect, useRef, useState } from 'react';
import { chargeHere } from '@/app/staff/members/actions';

type Card = { attach: (s: string) => Promise<void>; tokenize: (o?: unknown) => Promise<{ status: string; token?: string; errors?: { message: string }[] }>; destroy: () => Promise<void> };
type Ach = Card & { addEventListener: (e: string, f: (ev: { detail: { tokenResult: { status: string; token?: string } } }) => void) => void };
type Payments = { card: () => Promise<Card>; ach: (o?: unknown) => Promise<Ach> };
declare global { interface Window { Square?: { payments: (app: string, loc: string) => Payments } } }

let loading: Promise<void> | null = null;
const load = () => (loading ??= new Promise((ok, no) => {
  if (window.Square) return ok();
  const s = document.createElement('script');
  s.src = 'https://web.squarecdn.com/v1/square.js';
  s.onload = () => ok();
  s.onerror = () => no(new Error('Square didn’t load.'));
  document.head.appendChild(s);
}));

const field = 'mt-2 block w-full rounded-xl border-2 border-line px-4 py-3 text-[19px]';

/** Card and bank (ACH) right on this page. Square keeps the numbers; we only get a one-time token. */
export interface PayItem { label: string; amount: number; on: boolean }
export function PayHere({ id, title, intro, items, app, location, who }: { id: number; title: string; intro: string; items: PayItem[]; app: string; location: string; who: string }) {
  const [picked, setPicked] = useState(items.map((i) => i.on));
  const sum = (p: boolean[]) => items.reduce((t, it, i) => t + (p[i] ? it.amount : 0), 0);
  const name = (p: boolean[]) => items.filter((_, i) => p[i]).map((it) => it.label).join(' + ').slice(0, 120);
  const [desc, setDesc] = useState(name(picked));
  const [amt, setAmt] = useState(String(sum(picked)));
  const toggle = (i: number) => { const p = picked.map((v, j) => (j === i ? !v : v)); setPicked(p); setDesc(name(p)); setAmt(String(sum(p))); };
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);
  const [bank, setBank] = useState(false);
  const [save, setSave] = useState(false);
  const card = useRef<Card | null>(null);
  const ach = useRef<Ach | null>(null);
  const box = `card-${title.replace(/\W/g, '')}`;
  const cents = () => Math.round(Number(amt.replace(/[$,\s]/g, '')) * 100);

  const pay = async (token: string, card = false) => {
    const r = await chargeHere({ id, cents: cents(), what: desc, token, save: card && save });
    setMsg({ ok: r.ok, text: r.msg });
    setBusy(false);
  };

  useEffect(() => {
    let gone = false;
    load().then(async () => {
      if (gone || !window.Square) return;
      const p = window.Square.payments(app, location);
      const c = await p.card();
      await c.attach(`#${box}`);
      card.current = c;
      setReady(true);
      try {
        const a = await p.ach({ redirectURI: window.location.href, transactionId: `m${id}-${Date.now()}` });
        a.addEventListener('ontokenization', (ev) => {
          const t = ev.detail.tokenResult;
          if (t.status === 'OK' && t.token) void pay(t.token);
          else { setBusy(false); setMsg({ ok: false, text: 'The bank step didn’t finish. Try again.' }); }
        });
        ach.current = a;
        setBank(true);
      } catch (e) { console.error('[pay] ach', e); }
    }).catch((e: unknown) => { console.error('[pay]', e); setMsg({ ok: false, text: `Square’s payment form didn’t load: ${e instanceof Error ? e.message : String(e)}` }); });
    return () => { gone = true; void card.current?.destroy(); card.current = null; ach.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [app, location]);

  const check = () => {
    if (!(cents() >= 100)) { setMsg({ ok: false, text: 'Put in an amount of at least $1.' }); return false; }
    setMsg(null); setBusy(true); return true;
  };
  const byCard = async () => {
    if (!card.current || !check()) return;
    const t = await card.current.tokenize();
    if (t.status === 'OK' && t.token) await pay(t.token, true);
    else { setBusy(false); setMsg({ ok: false, text: t.errors?.[0]?.message ?? 'Check the card details.' }); }
  };
  const byBank = async () => {
    if (!ach.current || !check()) return;
    try { await ach.current.tokenize({ accountHolderName: who, intent: 'CHARGE', total: { amount: cents(), currencyCode: 'USD' } }); }
    catch { setBusy(false); setMsg({ ok: false, text: 'The bank step didn’t open.' }); }
  };

  return (
    <div className="mt-6 max-w-[460px] space-y-4 border-t border-line pt-6">
      <h3 className="text-[21px] font-semibold text-fg">{title}</h3>
      <p className="text-[18px]">{intro}</p>
      {items.length > 1 && <div className="space-y-2">{items.map((it, i) => <label key={it.label} className="flex min-h-[48px] items-center gap-3 text-[18px] text-fg"><input type="checkbox" checked={picked[i]} onChange={() => toggle(i)} className="h-6 w-6 shrink-0 accent-[#012269]" />{it.label}: ${it.amount.toLocaleString('en-US')}</label>)}</div>}
      <label className="block text-[18px] font-semibold text-fg">For<input value={desc} onChange={(e) => setDesc(e.target.value)} maxLength={120} className={field} /></label>
      <label className="block text-[18px] font-semibold text-fg">Amount<input value={amt} onChange={(e) => setAmt(e.target.value)} inputMode="decimal" className={field} /></label>
      <div id={box} className="min-h-[90px]" />
      <label className="flex min-h-[48px] items-center gap-3 text-[18px] text-fg"><input type="checkbox" checked={save} onChange={(e) => setSave(e.target.checked)} className="h-6 w-6 shrink-0 accent-[#012269]" />Save this card for monthly autopay</label>
      {msg && <p role="status" className={`border-l-[5px] pl-4 text-[18px] font-semibold text-fg ${msg.ok ? 'border-navy' : 'border-red'}`}>{msg.text}</p>}
      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={byCard} disabled={!ready || busy} className="inline-flex min-h-[56px] items-center rounded-full bg-red px-7 text-[19px] font-semibold text-white disabled:opacity-50">{busy ? 'Working…' : 'Pay by card'}</button>
        <button type="button" onClick={byBank} disabled={!bank || busy} className="inline-flex min-h-[56px] items-center rounded-full border-2 border-navy px-7 text-[19px] font-semibold text-fg disabled:opacity-50">Pay by bank (ACH)</button>
      </div>
    </div>
  );
}
