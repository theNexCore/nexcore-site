'use client';

import { useActionState, useState } from 'react';
import { emailInvoice } from '@/app/staff/customers/[id]/lines';
import { Button } from '@/components/Button';
import { Message } from './Forms';

export function SendInvoice({ client, month, email, path, canEmail }: { client: number; month: string; email: string; path: string; canEmail: boolean }) {
  const [state, action, busy] = useActionState(emailInvoice, undefined);
  const [copied, setCopied] = useState(false);
  return (
    <>
      <Button type="button" variant="ghost" onClick={() => navigator.clipboard.writeText(location.origin + path).then(() => setCopied(true), () => {})}>{copied ? 'Copied' : 'Copy their link'}</Button>
      {email && (canEmail ? <form action={action} className="space-y-3"><input type="hidden" name="client" value={client} /><input type="hidden" name="month" value={month} /><Button type="submit" variant="red" disabled={busy}>{busy ? 'Sending…' : `Email it to ${email}`}</Button><Message state={state} /></form> : <p className="basis-full text-[17px]">Emailing it from here starts when the new site is live. For now, copy the link or save it as a PDF.</p>)}
    </>
  );
}
