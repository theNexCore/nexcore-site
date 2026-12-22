'use client';

import { startTransition, useActionState } from 'react';
import { sharePost } from '@/app/member/actions';
import { Button } from '@/components/Button';
import { Message } from '@/components/staff/Forms';
import { field, label } from '@/components/staff/styles';
import { MIN_POST } from '@/data/onboarding';
import { Picture } from './ProfileForm';

const optional = <span className="font-normal text-body">(optional)</span>;

export function ShareForm({ kind, today }: { kind: 'win' | 'event'; today: string }) {
  const [state, submit, busy] = useActionState(sharePost, undefined);
  return (
    <form onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); startTransition(() => submit(f)); }} className="space-y-6">
      <input type="hidden" name="kind" value={kind} />
      <label className={label}>{kind === 'win' ? 'What happened?' : 'What’s it called?'}<input name="title" required maxLength={120} className={field} />{kind === 'win' && <span className="mt-1.5 block text-[16px] font-normal text-body">A new client, a new hire, your first sale. Big or small.</span>}</label>
      {kind === 'event' && (
        <>
          <div className="grid gap-6 sm:grid-cols-3">
            <label className={label}>Date<input name="day" type="date" required min={today} className={field} /></label>
            <label className={label}>Starts<input name="from" type="time" required className={field} /></label>
            <label className={label}>Ends {optional}<input name="to" type="time" className={field} /></label>
          </div>
          <label className={label}>Where<input name="place" required maxLength={160} className={field} /></label>
          <label className={label}>Link {optional}<input name="link" inputMode="url" autoCapitalize="none" maxLength={300} className={field} /></label>
        </>
      )}
      <label className={label}>{kind === 'win' ? <>Tell us more {optional}</> : <>What should people know? {optional}</>}<textarea name="body" rows={4} maxLength={1500} className={field} /></label>
      <Picture name="photo" title="A picture, if you have one" help="" min={MIN_POST} now={null} />
      <Message state={state} />
      <Button type="submit" variant="red" size="lg" disabled={busy} className="w-full sm:w-auto">{busy ? 'Sending…' : 'Send it'}</Button>
    </form>
  );
}
