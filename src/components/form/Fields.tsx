'use client';

import { useEffect, useId, useRef } from 'react';
import { cn } from '@/lib/cn';
import { HONEYPOT } from '@/lib/forms';
import { SMS_BRAND, SMS_MESSAGE_TYPES } from '@/data/sms';

const fieldBase =
  'w-full min-h-[52px] rounded-field border bg-white px-4 py-3 font-inter text-[17px] text-fg ' +
  'placeholder:text-soft transition-colors focus:outline-none focus:ring-2 focus:ring-fg ' +
  'focus:ring-offset-2 focus:ring-offset-page';

export function Label({
  htmlFor,
  children,
  required,
}: {
  htmlFor: string;
  children: React.ReactNode;
  required?: boolean;
}) {
  return (
    <label htmlFor={htmlFor} className="mb-2 block font-inter text-[16px] font-medium text-body">
      {children}
      {required && (
        <span className="ml-1 text-link" aria-hidden="true">
          *
        </span>
      )}
    </label>
  );
}

export function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} role="alert" className="mt-1.5 font-inter text-[16px] text-red">
      {message}
    </p>
  );
}

interface BaseProps {
  name: string;
  label: string;
  error?: string;
  required?: boolean;
  className?: string;
}

export function Input({
  name,
  label,
  error,
  required,
  className,
  ...rest
}: BaseProps & React.InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  const errId = `${id}-err`;
  return (
    <div className={className}>
      <Label htmlFor={id} required={required}>
        {label}
      </Label>
      <input
        id={id}
        name={name}
        required={required}
        aria-invalid={!!error}
        aria-describedby={error ? errId : undefined}
        className={cn(fieldBase, error ? 'border-red-bright' : 'border-[#8FA3BA] hover:border-navy')}
        {...rest}
      />
      <FieldError id={errId} message={error} />
    </div>
  );
}

export function Textarea({
  name,
  label,
  error,
  required,
  className,
  rows = 5,
  ...rest
}: BaseProps & React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const id = useId();
  const errId = `${id}-err`;
  return (
    <div className={className}>
      <Label htmlFor={id} required={required}>
        {label}
      </Label>
      <textarea
        id={id}
        name={name}
        rows={rows}
        required={required}
        aria-invalid={!!error}
        aria-describedby={error ? errId : undefined}
        className={cn(
          fieldBase,
          'resize-y',
          error ? 'border-red-bright' : 'border-[#8FA3BA] hover:border-navy',
        )}
        {...rest}
      />
      <FieldError id={errId} message={error} />
    </div>
  );
}

export function Select({
  name,
  label,
  error,
  required,
  className,
  children,
  ...rest
}: BaseProps & React.SelectHTMLAttributes<HTMLSelectElement>) {
  const id = useId();
  const errId = `${id}-err`;
  return (
    <div className={className}>
      <Label htmlFor={id} required={required}>
        {label}
      </Label>
      <select
        id={id}
        name={name}
        required={required}
        aria-invalid={!!error}
        aria-describedby={error ? errId : undefined}
        className={cn(
          fieldBase,
          'bg-white',
          error ? 'border-red-bright' : 'border-[#8FA3BA] hover:border-navy',
        )}
        {...rest}
      >
        {children}
      </select>
      <FieldError id={errId} message={error} />
    </div>
  );
}

export function RadioGroup({
  name,
  label,
  options,
  error,
  onValueChange,
}: {
  name: string;
  label: string;
  options: string[];
  error?: string;
  onValueChange?: (value: string) => void;
}) {
  const id = useId();
  return (
    <fieldset>
      <legend className="mb-2 font-inter text-[16px] font-medium text-body">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((opt) => (
          <label
            key={opt}
            className="cursor-pointer rounded-pill border border-line min-h-[48px] inline-flex items-center px-5 py-2 font-inter text-[16px] text-body transition-colors hover:border-fg has-[:checked]:border-fg has-[:checked]:bg-fg/[0.06] has-[:checked]:text-fg has-[:checked]:font-semibold"
          >
            <input
              type="radio"
              name={name}
              value={opt}
              className="sr-only"
              onChange={onValueChange && ((e) => onValueChange(e.target.value))}
            />
            {opt}
          </label>
        ))}
      </div>
      <FieldError id={`${id}-err`} message={error} />
    </fieldset>
  );
}

/**
 * SMS opt-in, placed after the phone field on every form that collects one.
 *
 * A2P 10DLC carrier approval requires: unchecked by default, never required,
 * and live links to /privacy and /sms-terms.
 *
 * The copy follows GoTo's recommended SMS opt-in disclosure (2026-09-12).
 * Brand name, message types, frequency, STOP/HELP keywords and both links are
 * all required for the form to pass. Brand and message types come from
 * data/sms.ts, shared with /sms-terms and /privacy.
 *
 * Unchecked boxes are omitted from FormData; lib/forms reads absence as false.
 * The links open in a new tab so a half-filled form is not lost.
 */
export function SmsConsent({ className }: { className?: string }) {
  const id = useId();
  const link = 'text-link underline underline-offset-2 hover:text-fg break-all';
  return (
    <div className={cn('flex items-start gap-3', className)}>
      <input
        id={id}
        type="checkbox"
        name="smsConsent"
        value="true"
        defaultChecked={false}
        className="mt-1 h-6 w-6 shrink-0 cursor-pointer accent-sky"
      />
      <label htmlFor={id} className="cursor-pointer font-inter text-[16px] leading-relaxed text-soft">
        <span className="block">
          By providing your mobile number and opting in, you agree to receive {SMS_MESSAGE_TYPES}{' '}
          from {SMS_BRAND}.
        </span>
        <span className="block">Message frequency may vary. On average, 1-2 messages per month.</span>
        <span className="block">Message and data rates may apply.</span>
        <span className="block">Reply STOP to opt out at any time.</span>
        <span className="block">Reply HELP for help.</span>
        <span className="block">Consent is not a condition of purchase.</span>
        <span className="block">
          Privacy Policy:{' '}
          <a href="/privacy" target="_blank" rel="noopener noreferrer" className={link}>
            https://www.thenexcore.com/privacy
          </a>
        </span>
        <span className="block">
          Terms and Conditions:{' '}
          <a href="/sms-terms" target="_blank" rel="noopener noreferrer" className={link}>
            https://www.thenexcore.com/sms-terms
          </a>
        </span>
      </label>
    </div>
  );
}

/**
 * Honeypot + timing trap.
 * Hidden from users and assistive tech; bots that fill it are silently dropped.
 */
type Grecaptcha = {
  enterprise: { ready: (cb: () => void) => void; execute: (key: string, o: { action: string }) => Promise<string> };
};

const SITE_KEY = process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY ?? '';
const CAPTCHA_ACTION = 'contact';

/** Loads Google's reCAPTCHA Enterprise script once, only on pages with a form. */
function loadCaptcha(): Promise<Grecaptcha | null> {
  const w = window as unknown as { grecaptcha?: Grecaptcha; __ncCaptcha?: Promise<Grecaptcha | null> };
  if (!SITE_KEY) return Promise.resolve(null);
  w.__ncCaptcha ??= new Promise((resolve) => {
    const s = document.createElement('script');
    s.src = `https://www.google.com/recaptcha/enterprise.js?render=${encodeURIComponent(SITE_KEY)}`;
    s.async = true;
    s.onload = () => (w.grecaptcha ? w.grecaptcha.enterprise.ready(() => resolve(w.grecaptcha!)) : resolve(null));
    s.onerror = () => resolve(null);
    document.head.appendChild(s);
  });
  return w.__ncCaptcha;
}

/**
 * The honeypot, the fill-time stamp and, on the contact and idea forms
 * (`captcha`) when NEXT_PUBLIC_RECAPTCHA_SITE_KEY is set, an invisible
 * reCAPTCHA token: on submit the form pauses for a fresh
 * token, then submits itself. If Google cannot be reached the form still
 * sends; the server files a message with no token in Spam (lib/recaptcha.ts).
 */
export function BotTrap({ captcha: withCaptcha = false }: { captcha?: boolean } = {}) {
  const captcha = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const input = captcha.current;
    const form = input?.form;
    if (!withCaptcha || !SITE_KEY || !input || !form) return;
    loadCaptcha();
    let fresh = false;
    const onSubmit = (e: SubmitEvent) => {
      if (fresh) {
        fresh = false;
        return;
      }
      e.preventDefault();
      e.stopImmediatePropagation();
      const submitter = e.submitter;
      loadCaptcha()
        .then((g) => (g ? g.enterprise.execute(SITE_KEY, { action: CAPTCHA_ACTION }) : ''))
        .catch(() => '')
        .then((token) => {
          input.value = token;
          fresh = true;
          form.requestSubmit(submitter instanceof HTMLElement ? (submitter as HTMLButtonElement) : undefined);
        });
    };
    // Capture phase, so the token is in place before React sends the form.
    form.addEventListener('submit', onSubmit, true);
    return () => form.removeEventListener('submit', onSubmit, true);
  }, [withCaptcha]);

  return (
    <>
      <input ref={captcha} type="hidden" name="_captcha" defaultValue="" />
      <div aria-hidden="true" className="absolute left-[-9999px] top-0 h-0 w-0 overflow-hidden">
        <label htmlFor={HONEYPOT}>Company website</label>
        <input
          id={HONEYPOT}
          type="text"
          name={HONEYPOT}
          tabIndex={-1}
          autoComplete="off"
          defaultValue=""
        />
      </div>
      <input type="hidden" name="_t" value={Date.now()} />
    </>
  );
}
