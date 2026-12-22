'use client';

import { useEffect, useState } from 'react';
import { Button } from '@/components/Button';

type S = 'checking' | 'off' | 'on' | 'blocked' | 'install' | 'none';

/** Room reminders on this phone. iPhones only allow it once the site is on the home screen. */
export function Reminders() {
  const [s, setS] = useState<S>('checking');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    (async () => {
      if (!('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window)) return setS(/iPhone|iPad/.test(navigator.userAgent) ? 'install' : 'none');
      if (Notification.permission === 'denied') return setS('blocked');
      const r = await navigator.serviceWorker.getRegistration('/member');
      setS((await r?.pushManager.getSubscription()) ? 'on' : 'off');
    })().catch(() => setS('none'));
  }, []);
  async function turn(on: boolean) {
    setBusy(true);
    setError('');
    try {
      if (on) {
        if ((await Notification.requestPermission()) !== 'granted') return setS(Notification.permission === 'denied' ? 'blocked' : 'off');
        const r = await navigator.serviceWorker.register('/member-sw.js', { scope: '/member' });
        for (let i = 0; !r.active && i < 50; i++) await new Promise((x) => setTimeout(x, 100));
        const { key } = await (await fetch('/member/push')).json();
        const sub = await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
        const ok = (await fetch('/member/push', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(sub) })).ok;
        if (!ok) { await sub.unsubscribe(); throw new Error(); }
        setS('on');
      } else {
        const sub = await (await navigator.serviceWorker.getRegistration('/member'))?.pushManager.getSubscription();
        if (sub) {
          await fetch('/member/push', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ endpoint: sub.endpoint, off: true }) });
          await sub.unsubscribe();
        }
        setS('off');
      }
    } catch {
      setError('That didn’t work. Try again in a minute.');
    } finally {
      setBusy(false);
    }
  }
  if (s === 'checking' || s === 'none') return null;
  return (
    <div className="mt-12 border-t border-line pt-8">
      <h2 className="text-h2xs text-fg">Room reminders</h2>
      <p className="mb-5 mt-2 text-[18px]">{{ off: 'Get a reminder on this phone 30 minutes before your room.', on: 'On for this phone. We’ll remind you 30 minutes before your room.', blocked: 'Notifications are blocked for this site. Turn them on in your phone’s settings.', install: 'To get reminders on an iPhone, tap Share, then Add to Home Screen. Open NexCore from there and turn them on.' }[s]}</p>
      {(s === 'on' || s === 'off') && <Button type="button" variant={s === 'on' ? 'ghost' : 'primary'} disabled={busy} onClick={() => turn(s === 'off')}>{s === 'on' ? 'Turn off' : 'Remind me'}</Button>}
      {error && <p role="alert" className="mt-3 text-[17px] font-semibold text-fg">{error}</p>}
    </div>
  );
}
