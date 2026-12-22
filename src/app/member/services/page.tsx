import { Section } from '@/components/Section';
import { Button } from '@/components/Button';
import { MemberBar } from '@/components/member/MemberBar';
import { requireMember } from '@/lib/member-auth';
import { usd } from '@/lib/money';
import { sql } from '@/lib/staff/db';
import { askFor } from '../actions';

const PER = { once: '', month: ' a month', year: ' a year' } as const;

export default async function Services({ searchParams }: { searchParams: Promise<{ asked?: string }> }) {
  const me = await requireMember();
  const asked = (await searchParams).asked === '1';
  const items = await sql<{ id: number; name: string; about: string; price: number; every: 'once' | 'month' | 'year'; says: string; done: boolean }>`
    SELECT i.id, i.name, i.about, i.price, i.every, i.says, EXISTS (SELECT 1 FROM submissions s WHERE s.form = 'Service request' AND s.email = ${me.email.toLowerCase()} AND s.fields->>'item' = i.id::text AND s.status <> 'done') AS done
    FROM items i WHERE i.active AND i.offer AND (i.qty IS NULL OR i.qty > 0) ORDER BY i.price, lower(i.name)`;
  return (
    <>
      <MemberBar at="/member/services" />
      <Section className="scroll-mt-40">
        {asked && <p role="status" className="mb-8 border-l-[5px] border-navy pl-4 text-[21px] font-semibold text-fg">Got it. We&rsquo;ll talk with you before anything starts.</p>}
        <h1 className="text-h2sm text-fg">Services</h1>
        {items.length === 0 ? <p className="mt-6 text-[20px]">Nothing here yet.</p> : (
          <ul className="mt-6 divide-y divide-line border-y border-line">
            {items.map((i) => (
              <li key={i.id} className="flex flex-wrap items-center justify-between gap-x-10 gap-y-4 py-6">
                <div className="min-w-0 flex-1 basis-[280px]"><h2 className="break-words text-[24px] leading-snug text-fg">{i.name}</h2>{i.about && <p className="mt-1 whitespace-pre-wrap break-words text-[18px]">{i.about}</p>}{i.says && <p className="mt-1 text-[16px]">{i.says}</p>}<p className="mt-1 text-[20px] font-semibold text-fg">{i.price ? `${usd(i.price)}${PER[i.every]}` : 'Ask us about the price'}</p></div>
                {i.done ? <p className="text-[18px] font-semibold text-fg">You asked for this</p> : <form action={askFor} className="w-full sm:w-auto"><input type="hidden" name="item" value={i.id} /><Button type="submit" size="lg" className="w-full">I want this</Button></form>}
              </li>
            ))}
          </ul>
        )}
      </Section>
    </>
  );
}
