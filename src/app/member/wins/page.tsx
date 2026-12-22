import { Section } from '@/components/Section';
import { ButtonLink } from '@/components/Button';
import { MemberBar } from '@/components/member/MemberBar';
import { requireMember } from '@/lib/member-auth';
import { myPosts, shownWins } from '@/lib/posts';

const STATUS = { new: 'We have it. It shows once we look it over.', shown: 'Showing to members.', no: 'Not showing.' } as const;

export default async function Wins({ searchParams }: { searchParams: Promise<{ sent?: string }> }) {
  const me = await requireMember();
  const sent = (await searchParams).sent === '1';
  const [wins, mine] = await Promise.all([shownWins(60), myPosts(me.id)]);
  return (
    <>
      <MemberBar at="/member/wins" />
      <Section className="scroll-mt-40">
        {sent && <p role="status" className="mb-8 border-l-[5px] border-navy pl-4 text-[21px] font-semibold text-fg">Got it. Thank you. It shows once we look it over.</p>}
        <div className="flex flex-wrap items-center justify-between gap-6"><h1 className="text-h2sm text-fg">Member wins</h1><ButtonLink href="/member/share?kind=win" variant="red" size="lg" className="w-full sm:w-auto">Share a win</ButtonLink></div>
        {wins.length === 0 ? <p className="mt-8 text-[20px]">Yours could be the first one up here.</p> : (
          <ul className="mt-10 grid gap-10 md:grid-cols-2">
            {wins.map((w) => (
              <li key={w.id} className="min-w-0">
                {/* eslint-disable-next-line @next/next/no-img-element -- already sized when it was uploaded */}
                {w.photo && <img src={w.photo} alt="" loading="lazy" className="mb-5 aspect-[4/3] w-full rounded-card object-cover" />}
                <h2 className="break-words text-[26px] leading-snug text-fg">{w.title}</h2>
                <p className="mt-1 text-[17px] font-semibold text-fg">{w.who}{w.company && `, ${w.company}`}</p>
                {w.body && <p className="mt-2 whitespace-pre-wrap break-words text-[18px]">{w.body}</p>}
              </li>
            ))}
          </ul>
        )}
        {mine.length > 0 && (
          <><h2 className="mt-16 text-h2xs text-fg">What you&rsquo;ve sent</h2>
            <ul className="mt-4 divide-y divide-line border-y border-line">{mine.map((p) => <li key={p.id} className="py-4"><p className="break-words text-[20px] font-semibold text-fg">{p.title}</p><p className="text-[17px]">{STATUS[p.status]}</p></li>)}</ul></>
        )}
      </Section>
    </>
  );
}
