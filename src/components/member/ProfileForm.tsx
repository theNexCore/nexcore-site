'use client';

import { Dictate } from './Dictate';
import { startTransition, useActionState, useEffect, useRef, useState } from 'react';
import { Button } from '@/components/Button';
import { Message } from '@/components/staff/Forms';
import { field, label } from '@/components/staff/styles';
import { Companies } from './Companies';
import { groupsFor, MIN_LOGO, MIN_PHOTO } from '@/data/onboarding';

type State = { error?: string; ok?: string } | undefined;

/** Shrinks a big picture so it sends, and checks the size before anyone waits on an upload. */
async function ready(file: File, min: { short: number; long: number; say: string }, keepClear: boolean): Promise<{ file: File } | { error: string }> {
  let bmp: ImageBitmap;
  try { bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch { return { error: 'That isn’t a picture we can use. Try a JPG or PNG.' }; }
  if (Math.min(bmp.width, bmp.height) < min.short || Math.max(bmp.width, bmp.height) < min.long) return { error: `That picture is ${bmp.width.toLocaleString()} by ${bmp.height.toLocaleString()} pixels, which is too small. It needs to be at least ${min.say}.` };
  if (file.size < 1_600_000 && /jpeg|png|webp/.test(file.type)) return { file };
  const k = Math.min(1, 2200 / Math.max(bmp.width, bmp.height), 1);
  // Never shrink below the size we ask for.
  const s = Math.min(1, Math.max(k, min.short / Math.min(bmp.width, bmp.height), min.long / Math.max(bmp.width, bmp.height)));
  const c = document.createElement('canvas');
  c.width = Math.ceil(bmp.width * s);
  c.height = Math.ceil(bmp.height * s);
  const x = c.getContext('2d')!;
  x.imageSmoothingQuality = 'high';
  if (!keepClear) { x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); }
  x.drawImage(bmp, 0, 0, c.width, c.height);
  const type = keepClear && file.type !== 'image/jpeg' ? 'image/webp' : 'image/jpeg';
  const blob = await new Promise<Blob | null>((r) => c.toBlob(r, type, 0.9));
  return blob ? { file: new File([blob], type === 'image/webp' ? 'picture.webp' : 'picture.jpg', { type }) } : { file };
}

export function Picture({ name, title, help, min, now, keepClear = false }: { name: string; title: string; help: string; min: { short: number; long: number; say: string }; now: string | null; keepClear?: boolean }) {
  const [show, setShow] = useState<string | null>(null);
  const [error, setError] = useState('');
  return (
    <div>
      <label className={label}>{title}
        <input name={name} type="file" accept="image/jpeg,image/png,image/webp" className={`${field} file:mr-4 file:rounded-pill file:border-0 file:bg-navy file:px-5 file:py-2 file:text-[16px] file:font-semibold file:text-white`}
          onChange={async (e) => {
            const input = e.target;
            const f = input.files?.[0];
            setError('');
            if (!f) return setShow(null);
            const r = await ready(f, min, keepClear);
            if ('error' in r) { input.value = ''; setShow(null); return setError(r.error); }
            const dt = new DataTransfer();
            dt.items.add(r.file);
            input.files = dt.files;
            setShow(URL.createObjectURL(r.file));
          }} />
      </label>
      <p className="mt-2 text-[16px]">{help && `${help} `}At least {min.say}.</p>
      {error && <p role="alert" className="mt-2 border-l-[5px] border-red pl-4 text-[17px] font-semibold text-fg">{error}</p>}
      {/* eslint-disable-next-line @next/next/no-img-element -- may be a file still on this device */}
      {(show || now) && <img src={show ?? now!} alt={'The picture you picked'} className="mt-4 max-h-[260px] max-w-full rounded-card border border-line bg-white object-contain" />}
    </div>
  );
}

export function ProfileForm({ plan, companies, member, answers, photo, logo, action }: { plan: string; companies: { name: string; what: string; site: string }[]; member?: number; answers: Record<string, string>; photo: string | null; logo: string | null; action: (s: State, f: FormData) => Promise<State> }) {
  const [state, submit, busy] = useActionState(action, undefined);
  const form = useRef<HTMLFormElement>(null);
  const [dirty, setDirty] = useState(false);
  useEffect(() => { if (state) setDirty(false); }, [state]);
  useEffect(() => {
    if (!dirty) return;
    const stop = (e: BeforeUnloadEvent) => e.preventDefault();
    addEventListener('beforeunload', stop);
    return () => removeEventListener('beforeunload', stop);
  }, [dirty]);
  return (
    // onSubmit rather than action, so what they typed stays put after saving.
    <form ref={form} onChange={() => setDirty(true)} onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); setDirty(false); startTransition(() => submit(f)); }} className="space-y-14">
      {member && <input type="hidden" name="member" value={member} />}
      {plan !== 'access' && <fieldset>
        <legend className="text-h2xs text-fg">Photo and logo</legend>
        <div className="mt-5 grid gap-8 lg:grid-cols-2">
          <Picture name="photo" title="A photo of you" help="Head and shoulders, good light, taller than it is wide." min={MIN_PHOTO} now={photo} />
          <Picture name="logo" title="Your business logo" help="A PNG with a clear background is best." min={MIN_LOGO} now={logo} keepClear />
        </div>
      </fieldset>}
      {plan !== 'access' && <Companies now={companies} onChange={() => setDirty(true)} />}
      {groupsFor(plan).map((g) => (
        <fieldset key={g.title}>
          <legend className="text-h2xs text-fg">{g.title}</legend>
          {g.note && <p className="mt-2 text-[18px]">{g.note}</p>}
          <div className="mt-5 grid gap-6 lg:grid-cols-2">
            {g.questions.map((q) => (
              <label key={q.id} className={`${label} ${q.type === 'long' ? 'lg:col-span-2' : ''}`}>{q.ask}
                {q.type === 'long' ? <textarea name={q.id} rows={2} maxLength={1500} defaultValue={answers[q.id]} className={field} />
                  : q.type === 'choice' || q.type === 'yesno' ? <select name={q.id} defaultValue={answers[q.id] ?? ''} className={field}><option value="">Choose one</option>{(q.options ?? ['Yes', 'No']).map((o) => <option key={o}>{o}</option>)}</select>
                    : <input name={q.id} type={q.type === 'tel' ? 'tel' : 'text'} inputMode={q.type === 'url' ? 'url' : undefined} autoCapitalize={q.type === 'url' ? 'none' : undefined} maxLength={300} defaultValue={answers[q.id]} className={field} />}
                {q.help && <span className="mt-1.5 block text-[16px] font-normal text-body">{q.help}</span>}
                {(q.type === 'long' || (!q.type && !['started'].includes(q.id))) && <Dictate target={q.id} />}
              </label>
            ))}
          </div>
        </fieldset>
      ))}
      <div className="sticky bottom-0 z-10 -mx-4 space-y-3 border-t border-line bg-page px-4 py-4"><Message state={state} /><Button type="submit" variant="red" size="lg" disabled={busy} className="w-full sm:w-auto">{busy ? 'Saving…' : 'Save'}</Button></div>
    </form>
  );
}
