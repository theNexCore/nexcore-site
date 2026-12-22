'use client';

import { useActionState } from 'react';
import { Button } from '@/components/Button';
import { Message } from '@/components/staff/Forms';

/** Books an office for the day. They don't choose which one; staff set them up when they come in. */
export function OfficeDayForm({ day, cents, pay = false, auto = false, action, children }: {
  /** The page says it's charged automatically. */
  auto?: boolean;
  day: string;
  /** Null when staff are booking. */
  cents: number | null; pay?: boolean;
  action: (s: { error: string; at: number } | undefined, f: FormData) => Promise<{ error: string; at: number } | undefined>;
  children?: React.ReactNode;
}) {
  const [state, submit, busy] = useActionState(action, undefined);
  const price = cents === null ? '' : `$${cents / 100}`;
  return (
    <form action={submit} className="max-w-[760px] space-y-6">
      <input type="hidden" name="day" value={day} />
      <input type="hidden" name="charge" value={cents ?? ''} />
      {auto && <input type="hidden" name="auto" value="1" />}
      {children && <div className="grid gap-5 sm:grid-cols-2">{children}</div>}
      <Message state={state} />
      <Button type="submit" variant="red" size="lg" disabled={busy} className="w-full sm:w-auto">{busy ? 'Booking…' : cents === null ? 'Book an office' : pay ? `Pay ${price}` : `Book it for ${price}`}</Button>
    </form>
  );
}
