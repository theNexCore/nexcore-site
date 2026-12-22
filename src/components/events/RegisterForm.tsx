'use client';

import { useActionState } from 'react';
import { useFormStatus } from 'react-dom';
import { registerForEvent } from '@/app/events/actions';
import { idleState } from '@/lib/forms';
import { Button } from '@/components/Button';
import { BotTrap, Input, Select, SmsConsent } from '@/components/form/Fields';

function Go() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant="red" size="lg" disabled={pending} className="w-full sm:w-auto">
      {pending ? 'One moment…' : 'Register'}
    </Button>
  );
}

export function RegisterForm({ slug, title, when, full }: { slug: string; title: string; when: string; full?: string }) {
  const [state, action] = useActionState(registerForEvent, idleState);
  if (state.status === 'success')
    return (
      <div role="status" className="mt-4">
        <p className="font-sora text-[26px] font-semibold leading-tight text-fg">{state.message ?? 'You’re registered.'}</p>
        <p className="mt-3 text-[18px] leading-relaxed">
          {title}. {when}. Check in at the front door when you get here.
        </p>
      </div>
    );
  // After the success check, so whoever takes the last spot still sees their confirmation.
  if (full) return <p className="mt-3 text-[18px]">{full}</p>;
  const err = state.errors ?? {};
  return (
    <form action={action} noValidate className="relative mt-5 grid gap-4 sm:grid-cols-2">
      <BotTrap />
      <input type="hidden" name="slug" value={slug} />
      {state.status === 'error' && state.message && (
        <p role="alert" className="border-l-[5px] border-red pl-4 text-[17px] font-semibold text-fg sm:col-span-2">{state.message}</p>
      )}
      <Input name="name" label="Your name" required autoComplete="name" error={err.name} />
      <Input name="email" label="Email" type="email" required autoComplete="email" error={err.email} />
      <Input name="company" label="Business (optional)" autoComplete="organization" error={err.company} />
      <Select name="guests" label="Bringing anyone?" defaultValue="0" error={err.guests}>
        <option value="0">Just me</option>
        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
          <option key={n} value={n}>{n} more</option>
        ))}
      </Select>
      <Input name="phone" label="Phone (optional)" type="tel" autoComplete="tel" className="sm:col-span-2" error={err.phone} />
      <SmsConsent className="sm:col-span-2" />
      <div className="sm:col-span-2"><Go /></div>
    </form>
  );
}
