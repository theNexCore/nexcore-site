'use client';

import { useActionState, useEffect, useRef, useState } from 'react';
import { useFormStatus } from 'react-dom';
import { Button } from '@/components/Button';
import { addEntry, addStaff, join, login, newLink, removeEntry, updateEntry, type State } from '@/app/staff/actions';

export const field =
  'mt-1.5 block min-h-[52px] w-full rounded-lg border-2 border-[#8A97B8] bg-white px-4 py-3 text-[18px] text-navy focus:border-navy focus:outline-none focus:ring-2 focus:ring-navy/30';
export const label = 'block text-[17px] font-semibold text-fg';

function Submit({ children, className }: { children: React.ReactNode; className?: string }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant="red" size="lg" disabled={pending} className={className ?? 'w-full sm:w-auto'}>
      {pending ? 'One moment…' : children}
    </Button>
  );
}

export function Message({ state }: { state: { error?: string; ok?: string } | undefined }) {
  return (
    <div aria-live="polite">
      {state?.error && <p className="border-l-[5px] border-red pl-4 text-[18px] font-semibold text-fg">{state.error}</p>}
      {state?.ok && <p className="border-l-[5px] border-navy pl-4 text-[18px] font-semibold text-fg">{state.ok}</p>}
    </div>
  );
}

export function LoginForm() {
  const [state, action] = useActionState(login, undefined);
  return (
    <form action={action} className="space-y-5">
      <label className={label}>
        Email
        <input name="email" type="email" autoComplete="username" required className={field} />
      </label>
      <label className={label}>
        Password
        <input name="password" type="password" autoComplete="current-password" required className={field} />
      </label>
      <Message state={state} />
      <Submit className="w-full">Sign in</Submit>
    </form>
  );
}

export function JoinForm() {
  const [state, action] = useActionState(join, undefined);
  const [token, setToken] = useState<string | null>(null);
  useEffect(() => setToken(window.location.hash.slice(1)), []);
  if (token === '') return <p className="text-[19px]">Open the full link you were sent. Part of it is missing.</p>;
  return (
    <form action={action} className="space-y-5">
      <input type="hidden" name="token" value={token ?? ''} />
      <label className={label}>
        New password
        <input name="password" type="password" autoComplete="new-password" minLength={10} required className={field} />
        <span className="mt-1.5 block text-[16px] font-normal text-body">At least 10 characters.</span>
      </label>
      <label className={label}>
        Type it again
        <input name="confirm" type="password" autoComplete="new-password" minLength={10} required className={field} />
      </label>
      <Message state={state} />
      <Submit className="w-full">Save and sign in</Submit>
    </form>
  );
}

export interface EntryValues {
  id: number;
  name: string;
  kind: string;
  started_on: string;
  notes: string;
  counts: boolean;
}

export function EntryForm({ kinds, today, entry }: { kinds: [string, string][]; today: string; entry?: EntryValues }) {
  const [state, action] = useActionState(entry ? updateEntry : addEntry, undefined);
  const [v, setV] = useState({
    name: entry?.name ?? '',
    kind: entry?.kind ?? 'business',
    started_on: entry?.started_on ?? today,
    notes: entry?.notes ?? '',
    counts: entry?.counts ?? true,
  });
  const nameRef = useRef<HTMLInputElement>(null);
  // Ready for the next one after a save; what was typed stays if there was a problem.
  useEffect(() => {
    if (!state?.at) return;
    setV((o) => ({ ...o, name: '', notes: '' }));
    nameRef.current?.focus();
  }, [state?.at]);

  return (
    <form action={action} className="grid gap-5 sm:grid-cols-2">
      {entry && <input type="hidden" name="id" value={entry.id} />}
      <label className={`${label} sm:col-span-2`}>
        Name
        <input ref={nameRef} name="name" required maxLength={160} autoComplete="off" value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} className={field} />
      </label>
      <label className={label}>
        What it is
        <select name="kind" value={v.kind} onChange={(e) => setV({ ...v, kind: e.target.value })} className={field}>
          {kinds.map(([k, l]) => (
            <option key={k} value={k}>{l}</option>
          ))}
        </select>
      </label>
      <label className={label}>
        Date filed or started
        <input name="started_on" type="date" required max={today} value={v.started_on} onChange={(e) => setV({ ...v, started_on: e.target.value })} className={field} />
      </label>
      <label className={`${label} sm:col-span-2`}>
        Note <span className="font-normal text-body">(only staff see this)</span>
        <textarea name="notes" rows={2} maxLength={1000} value={v.notes} onChange={(e) => setV({ ...v, notes: e.target.value })} className={field} />
      </label>
      <label className="flex min-h-[48px] items-start gap-3 text-[17px] text-fg sm:col-span-2">
        <input name="counts" type="checkbox" checked={v.counts} onChange={(e) => setV({ ...v, counts: e.target.checked })} className="mt-0.5 h-6 w-6 shrink-0 accent-[#012269]" />
        <span>
          <strong>Add it to the count.</strong> Turn this off if the count already includes it.
        </span>
      </label>
      <div className="space-y-4 sm:col-span-2">
        <Message state={state} />
        <Submit>{entry ? 'Save changes' : 'Add to the ticker'}</Submit>
      </div>
    </form>
  );
}

export function RemoveForm({ id, name }: { id: number; name: string }) {
  const [sure, setSure] = useState(false);
  if (!sure)
    return (
      <button type="button" onClick={() => setSure(true)} className="min-h-[48px] text-[17px] font-semibold text-fg underline underline-offset-4">
        Remove from the list
      </button>
    );
  return (
    <form action={removeEntry} className="space-y-4">
      <input type="hidden" name="id" value={id} />
      <p className="text-[18px] text-fg">Remove {name}? If it was counted, the count goes down by one.</p>
      <div className="flex flex-col gap-3 sm:flex-row">
        <Submit>Yes, remove it</Submit>
        <Button type="button" variant="ghost" size="lg" onClick={() => setSure(false)}>Keep it</Button>
      </div>
    </form>
  );
}

function LinkBox({ link }: { link: string }) {
  const [copied, setCopied] = useState(false);
  const [full, setFull] = useState(link);
  useEffect(() => {
    setFull(window.location.origin + link);
    setCopied(false);
  }, [link]);
  return (
    <div className="mt-3 space-y-3">
      <input readOnly value={full} aria-label="One-time link" onFocus={(e) => e.target.select()} className={field} />
      <Button type="button" onClick={() => navigator.clipboard.writeText(full).then(() => setCopied(true), () => {})}>
        {copied ? 'Copied' : 'Copy link'}
      </Button>
    </div>
  );
}

export function AddStaffForm() {
  const [state, action] = useActionState(addStaff, undefined);
  return (
    <form action={action} className="grid gap-5 sm:grid-cols-2">
      <label className={label}>
        Name
        <input name="name" required maxLength={120} autoComplete="off" className={field} />
      </label>
      <label className={label}>
        Email
        <input name="email" type="email" required maxLength={200} autoComplete="off" className={field} />
      </label>
      <label className={`${label} sm:col-span-2`}>
        What they can do
        <select name="role" defaultValue="staff" className={field}>
          <option value="staff">Staff: add and update businesses</option>
          <option value="owner">Owner: all of that, plus manage staff logins</option>
        </select>
      </label>
      <div className="space-y-4 sm:col-span-2">
        <Message state={state} />
        {state?.link && <LinkBox link={state.link} />}
        <Submit>Create their login</Submit>
      </div>
    </form>
  );
}

export function NewLinkForm({ id }: { id: number }) {
  const [state, action] = useActionState(newLink, undefined);
  return (
    <form action={action}>
      <input type="hidden" name="id" value={id} />
      <button type="submit" className="min-h-[48px] text-left text-[17px] font-semibold text-link underline underline-offset-4">
        New password link
      </button>
      <Message state={state} />
      {state?.link && <LinkBox link={state.link} />}
    </form>
  );
}
