import { coldMembers } from '@/lib/cold';
import { Section } from '@/components/Section';
import { Button } from '@/components/Button';
import { Bar } from '@/components/staff/Bar';
import { formatEventDate } from '@/lib/events';
import { requireStaff } from '@/lib/staff/auth';
import { sql } from '@/lib/staff/db';
import { today } from '@/lib/ticker';
import { turnOffTablet, useAsTablet } from './actions';

const KIND: Record<string, string> = { member: 'Member', event: 'Event guest', visitor: 'Visitor' };

export default async function DoorPage({ searchParams }: { searchParams: Promise<{ day?: string }> }) {
  const me = await requireStaff();
  const q = (await searchParams).day;
  const now = today();
  const day = typeof q === 'string' && /^20\d\d-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(q) && !Number.isNaN(Date.parse(q)) && new Date(q).toISOString().startsWith(q) ? q : now;
  const [visits, tablets, cold] = await Promise.all([
    sql<{ id: number; kind: string; name: string; company: string; phone: string; reason: string; seeing: string; t: string; virtual: boolean }>`
      SELECT EXISTS (SELECT 1 FROM member_accounts a WHERE a.active AND a.plan = 'virtual' AND lower(a.name) = lower(visits.name)) AS virtual, id, kind, name, company, phone, reason, seeing, to_char(at AT TIME ZONE 'America/Chicago', 'FMHH12:MI AM') AS t
      FROM visits WHERE (at AT TIME ZONE 'America/Chicago')::date = ${day}::date ORDER BY at DESC, id DESC`,
    sql<{ id: number; label: string; used: string }>`SELECT id, label, to_char(last_used AT TIME ZONE 'America/Chicago', 'FMMonth FMDD, FMHH12:MI AM') AS used FROM kiosks WHERE room IS NULL ORDER BY id`,
    coldMembers(),
  ]);
  const count = (k: string) => visits.filter((v) => v.kind === k).length;
  const field = 'mt-1.5 block min-h-[52px] w-full rounded-lg border-2 border-[#8A97B8] bg-white px-4 text-[18px] text-navy';
  return (
    <>
      <Bar me={me} />
      <Section>
        <div className="grid gap-14 lg:grid-cols-[1fr_360px] lg:gap-20">
          <div>
            <h1 className="text-h2sm text-fg">{day === now ? 'Who’s come in today' : formatEventDate(day)}</h1>
            <p className="mt-3 text-[20px] text-fg"><strong>{visits.length}</strong> checked in: {count('member')} members, {count('event')} event guests, {count('visitor')} visitors.</p>
            {visits.length === 0 ? <p className="mt-8 text-[19px]">Nobody yet.</p> : (
              <ul className="mt-6 divide-y divide-line border-y border-line">
                {visits.map((v) => (
                  <li key={v.id} className="flex gap-6 py-4">
                    <p className="w-[92px] shrink-0 text-[18px] font-semibold text-fg">{v.t}</p>
                    <div className="min-w-0">
                      <p className="break-words text-[20px] font-semibold text-fg">{v.name}</p>
                      <p className="break-words text-[17px]">{[KIND[v.kind], v.company, v.reason, v.seeing && `here to see ${v.seeing}`, v.phone].filter(Boolean).join(', ')}</p>
                      {v.virtual && <p className="text-[17px] font-semibold text-[#C8000C]">Virtual member. No building access without a day pass.</p>}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="space-y-12">
            {cold.length > 0 && (
              <div className="border-l-[5px] border-red pl-5">
                <h2 className="text-[24px] font-semibold text-fg">Could go cold</h2>
                <p className="mt-2 text-[17px]">Coworking members who haven&rsquo;t come in for 14 days or more.</p>
                <ul className="mt-3 divide-y divide-line">{cold.map((m) => <li key={m.slug} className="py-3"><p className="break-words text-[19px] font-semibold text-fg">{m.name}</p><p className="break-words text-[17px]">{m.company !== m.name && `${m.company}. `}{m.last ? `Last here ${m.days} days ago` : `No check-in yet, ${m.days} days and counting`}</p></li>)}</ul>
              </div>
            )}
            <form>
              <label className="block text-[17px] font-semibold text-fg">Look at another day<input type="date" name="day" defaultValue={day} max={now} className={field} /></label>
              <Button type="submit" variant="ghost" className="mt-3">Show</Button>
            </form>
            <div>
              <h2 className="text-[24px] font-semibold text-fg">Front-door tablet</h2>
              <p className="mt-2 text-[17px]">Open this page on the tablet and press the button. The tablet becomes the check-in screen and you&rsquo;re signed out of it.</p>
              <form action={useAsTablet} className="mt-4 space-y-3">
                <label className="block text-[17px] font-semibold text-fg">Name for this tablet<input name="label" defaultValue="Front door" maxLength={60} className={field} /></label>
                <Button type="submit" variant="red">Use this device</Button>
              </form>
              {tablets.length > 0 && (
                <ul className="mt-6 divide-y divide-line border-y border-line">
                  {tablets.map((t) => (
                    <li key={t.id} className="flex items-center justify-between gap-4 py-3">
                      <p className="text-[17px]"><strong className="block text-fg">{t.label}</strong>Last used {t.used}</p>
                      <form action={turnOffTablet}><input type="hidden" name="id" value={t.id} /><button type="submit" className="min-h-[48px] text-[17px] font-semibold text-fg underline underline-offset-4">Turn off<span className="sr-only"> {t.label}</span></button></form>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      </Section>
    </>
  );
}
