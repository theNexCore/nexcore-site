'use client';

import { useActionState, useEffect, useRef, useState } from 'react';
import { useFormStatus } from 'react-dom';
import { Button } from '@/components/Button';
import type { EventRecord } from '@/data/events';
import { eventTemplates } from '@/data/event-templates';
import { addGuest, bringIn, pullAttendees, saveEvent, takeOffSite, type EventState } from '@/app/staff/events/actions';
import { Message } from './Forms';
import { field, label } from './styles';

const MAX = 2000;

/** Shrinks a big photo before it's sent, and says when one is too small to look sharp. */
async function prepare(file: File): Promise<{ file: File; note: string }> {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const note = bmp.width < 1200 ? `This picture is only ${bmp.width} pixels wide, so it may look blurry. Use one at least 1,600 wide if you have it.` : '';
  const k = Math.min(1, MAX / Math.max(bmp.width, bmp.height));
  if (k === 1 && file.size < 1_500_000 && /jpeg|png|webp/.test(file.type)) return { file, note };
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k);
  c.height = Math.round(bmp.height * k);
  const x = c.getContext('2d')!;
  x.fillStyle = '#fff';
  x.fillRect(0, 0, c.width, c.height);
  x.imageSmoothingQuality = 'high';
  x.drawImage(bmp, 0, 0, c.width, c.height);
  const blob = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/jpeg', 0.92));
  return { file: blob ? new File([blob], 'event.jpg', { type: 'image/jpeg' }) : file, note };
}

function SaveButtons({ status }: { status: string | null }) {
  const { pending } = useFormStatus();
  return (
    <div className="flex flex-col gap-3 sm:flex-row">
      <Button type="submit" name="intent" value="publish" variant="red" size="lg" disabled={pending}>
        {pending ? 'One moment…' : status === 'published' ? 'Save changes' : 'Put it on the website'}
      </Button>
      <Button type="submit" name="intent" value="draft" variant="ghost" size="lg" disabled={pending}>
        {status === 'published' ? 'Take it back to a draft' : 'Save as a draft'}
      </Button>
    </div>
  );
}

type Values = {
  title: string; date: string; from: string; to: string; doors: string; locationType: string; locationName: string; locationAddress: string;
  summary: string; desc: string; priceLabel: string; capacity: string; link: string; linkLabel: string; repeat: string; until: string; register: boolean;
};

export const valuesOf = (r?: Partial<EventRecord>): Values => ({
  title: r?.title ?? '', date: r?.start?.slice(0, 10) ?? '', from: r?.start?.slice(11, 16) ?? '18:00', to: r?.end?.slice(11, 16) ?? '20:00',
  doors: r?.doors ?? '', locationType: r?.locationType ?? 'nexcore', locationName: r?.locationName ?? '', locationAddress: r?.locationAddress ?? '',
  summary: r?.summary ?? '', desc: r?.desc ?? '', priceLabel: r?.priceLabel ?? 'Free', capacity: r?.capacity ? String(r.capacity) : '',
  link: r?.link ?? '', linkLabel: r?.linkLabel ?? '', repeat: r?.repeat && r.repeat.freq !== 'daily' ? r.repeat.freq : 'no', until: r?.repeat?.until ?? '',
  register: r ? Boolean(r.register) : true,
});

export function EventForm({ record, slug, status, img, templates, clearDate }: { record?: Partial<EventRecord>; slug?: string; status: string | null; img?: string; templates?: boolean; clearDate?: boolean }) {
  const [state, action] = useActionState(saveEvent, undefined);
  const [v, setV] = useState(() => (clearDate ? { ...valuesOf(record), date: '', until: '' } : valuesOf(record)));
  const [picked, setPicked] = useState<{ url: string; note: string } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const set = (k: keyof Values) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setV((o) => ({ ...o, [k]: e.target.value }));

  async function choose(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return setPicked(null);
    try {
      const p = await prepare(f);
      const dt = new DataTransfer();
      dt.items.add(p.file);
      e.target.files = dt.files;
      setPicked({ url: URL.createObjectURL(p.file), note: p.note });
    } catch {
      e.target.value = '';
      setPicked({ url: '', note: 'That file isn’t a picture we can use. Try a JPG or PNG.' });
    }
  }
  const shown = picked?.url || img;

  return (
    <form action={action} className="grid gap-6 sm:grid-cols-2">
      {slug && <input type="hidden" name="slug" value={slug} />}
      {!slug && img && <input type="hidden" name="keepImg" value={img} />}
      {templates && (
        <label className={`${label} sm:col-span-2`}>
          Start from a template
          <select
            className={field}
            defaultValue="blank"
            onChange={(e) => {
              const t = eventTemplates.find((x) => x.id === e.target.value)!;
              const { from, to, ...fill } = t.fill;
              setV((o) => ({ ...valuesOf({ ...fill, register: true }), title: o.title, date: o.date, from, to }));
            }}
          >
            {eventTemplates.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        </label>
      )}
      <label className={`${label} sm:col-span-2`}>Title<input name="title" required maxLength={140} value={v.title} onChange={set('title')} className={field} /></label>
      <label className={label}>Date<input name="date" type="date" required value={v.date} onChange={set('date')} className={field} /></label>
      <label className={label}>Doors open <span className="font-normal text-body">(optional)</span><input name="doors" placeholder="5:30 PM" maxLength={20} value={v.doors} onChange={set('doors')} className={field} /></label>
      <label className={label}>Starts<input name="from" type="time" required value={v.from} onChange={set('from')} className={field} /></label>
      <label className={label}>Ends<input name="to" type="time" required value={v.to} onChange={set('to')} className={field} /></label>
      <label className={label}>
        Repeats
        <select name="repeat" value={v.repeat} onChange={set('repeat')} className={field}>
          <option value="no">Doesn’t repeat</option>
          <option value="weekly">Every week, same day</option>
          <option value="monthly">Every month, same week and day</option>
        </select>
      </label>
      {v.repeat === 'no' ? <input type="hidden" name="until" value="" /> : (
        <label className={label}>Last date <span className="font-normal text-body">(optional)</span><input name="until" type="date" min={v.date} value={v.until} onChange={set('until')} className={field} /></label>
      )}
      <label className={`${label} ${v.repeat === 'no' ? '' : 'sm:col-span-2'}`}>
        Where
        <select name="locationType" value={v.locationType} onChange={set('locationType')} className={field}>
          <option value="nexcore">NexCore</option>
          <option value="plaza">Plaza 21, out front</option>
          <option value="online">Online</option>
          <option value="offsite">Somewhere else</option>
        </select>
      </label>
      {v.locationType === 'offsite' && (
        <>
          <label className={label}>Place name<input name="locationName" maxLength={120} value={v.locationName} onChange={set('locationName')} className={field} /></label>
          <label className={label}>Address<input name="locationAddress" maxLength={200} value={v.locationAddress} onChange={set('locationAddress')} className={field} /></label>
        </>
      )}
      <div className="sm:col-span-2">
        <label className={label}>
          Picture
          <input ref={fileRef} name="image" type="file" accept="image/jpeg,image/png,image/webp" onChange={choose} className={`${field} file:mr-4 file:rounded-pill file:border-0 file:bg-navy file:px-5 file:py-2 file:text-[16px] file:font-semibold file:text-white`} />
        </label>
        <p className="mt-2 text-[16px]">Wide pictures work best, 1,600 pixels or more across.</p>
        {picked?.note && <p role="alert" className="mt-2 border-l-[5px] border-red pl-4 text-[17px] font-semibold text-fg">{picked.note}</p>}
        {/* eslint-disable-next-line @next/next/no-img-element -- a preview of a file still on this device */}
        {shown && <img src={shown} alt="The picture for this event" className="mt-4 aspect-[16/9] w-full max-w-[520px] rounded-card object-cover" />}
      </div>
      <label className={`${label} sm:col-span-2`}>Short description <span className="font-normal text-body">(one or two sentences, shown on the card)</span><textarea name="summary" rows={2} maxLength={300} value={v.summary} onChange={set('summary')} className={field} /></label>
      <label className={`${label} sm:col-span-2`}>Full description<textarea name="desc" required rows={12} maxLength={8000} value={v.desc} onChange={set('desc')} className={field} /></label>
      <label className={label}>Price<input name="priceLabel" maxLength={60} value={v.priceLabel} onChange={set('priceLabel')} className={field} /></label>
      <label className={label}>Most people <span className="font-normal text-body">(blank for no limit)</span><input name="capacity" type="number" inputMode="numeric" min={1} max={5000} value={v.capacity} onChange={set('capacity')} className={field} /></label>
      <label className="flex min-h-[48px] items-start gap-3 text-[17px] text-fg sm:col-span-2">
        <input name="register" type="checkbox" checked={v.register} onChange={(e) => setV({ ...v, register: e.target.checked })} className="mt-0.5 h-6 w-6 shrink-0 accent-[#012269]" />
        <span><strong>Take registration on our website.</strong> Free events only for now.</span>
      </label>
      <label className={label}>Another link <span className="font-normal text-body">(Eventbrite, for example)</span><input name="link" type="url" placeholder="https://" maxLength={500} value={v.link} onChange={set('link')} className={field} /></label>
      <label className={label}>What that button says<input name="linkLabel" maxLength={40} placeholder="Also on Eventbrite" value={v.linkLabel} onChange={set('linkLabel')} className={field} /></label>
      <div className="space-y-4 sm:col-span-2">
        <Message state={state} />
        <SaveButtons status={status} />
      </div>
    </form>
  );
}

export function TakeOff({ slug }: { slug: string }) {
  const [sure, setSure] = useState(false);
  if (!sure) return <button type="button" onClick={() => setSure(true)} className="min-h-[48px] text-[17px] font-semibold text-fg underline underline-offset-4">Take it off the website</button>;
  return (
    <form action={takeOffSite} className="space-y-4">
      <input type="hidden" name="slug" value={slug} />
      <p className="text-[18px] text-fg">Take this off the website? The guest list is kept, and you can put it back.</p>
      <div className="flex flex-col gap-3 sm:flex-row">
        <Button type="submit" variant="red" size="lg">Yes, take it off</Button>
        <Button type="button" variant="ghost" size="lg" onClick={() => setSure(false)}>Leave it up</Button>
      </div>
    </form>
  );
}

function Small({ children }: { children: React.ReactNode }) {
  const { pending } = useFormStatus();
  return <Button type="submit" variant="ghost" disabled={pending}>{pending ? 'One moment…' : children}</Button>;
}

export function BringIn({ id }: { id: string }) {
  const [state, action] = useActionState(bringIn, undefined);
  return <form action={action}><input type="hidden" name="id" value={id} /><Small>Bring it in</Small><Message state={state} /></form>;
}

export function PullAttendees({ slug }: { slug: string }) {
  const [state, action] = useActionState(pullAttendees, undefined);
  return <form action={action} className="space-y-3"><input type="hidden" name="slug" value={slug} /><Small>Get the Eventbrite list</Small><Message state={state} /></form>;
}

export function AddGuest({ slug }: { slug: string }) {
  const [state, action] = useActionState(addGuest, undefined);
  const ref = useRef<HTMLFormElement>(null);
  const last = useRef<EventState>(undefined);
  useEffect(() => {
    if (state?.at && state !== last.current) ref.current?.reset();
    last.current = state;
  }, [state]);
  return (
    <form ref={ref} action={action} className="grid gap-4 sm:grid-cols-2">
      <input type="hidden" name="slug" value={slug} />
      <label className={label}>Name<input name="name" required maxLength={120} autoComplete="off" className={field} /></label>
      <label className={label}>Business<input name="company" maxLength={120} autoComplete="off" className={field} /></label>
      <label className={label}>Email<input name="email" type="email" maxLength={160} autoComplete="off" className={field} /></label>
      <label className={label}>Phone<input name="phone" type="tel" maxLength={40} autoComplete="off" className={field} /></label>
      <label className="flex min-h-[48px] items-center gap-3 text-[17px] text-fg sm:col-span-2"><input name="here" type="checkbox" className="h-6 w-6 accent-[#012269]" />They’re here now</label>
      <div className="space-y-3 sm:col-span-2"><Message state={state} /><Small>Add to the list</Small></div>
    </form>
  );
}
