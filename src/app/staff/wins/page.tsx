import { Section } from '@/components/Section';
import { Bar } from '@/components/staff/Bar';
import { postsDecided, postsToReview, type Post } from '@/lib/posts';
import { requireStaff } from '@/lib/staff/auth';
import { decide } from './actions';

const btn = 'min-h-[52px] rounded-pill border-2 border-navy px-7 text-[17px] font-semibold';

function Item({ p }: { p: Post }) {
  const go = (to: string, name: string, solid = false) => <form action={decide}><input type="hidden" name="id" value={p.id} /><input type="hidden" name="to" value={to} /><button type="submit" className={`${btn} ${solid ? 'bg-navy text-white' : 'text-navy'}`}>{name}</button></form>;
  return (
    <li className="grid gap-6 py-7 sm:grid-cols-[1fr_220px]">
      <div className="min-w-0">
        <p className="text-[17px]">{p.kind === 'win' ? 'Win' : `Event, ${p.day}, ${p.time}`}{p.status !== 'new' && (p.status === 'shown' ? '. Showing to members.' : '. Not showing.')}</p>
        <h3 className="mt-1 break-words text-[24px] leading-snug text-fg">{p.title}</h3>
        <p className="mt-1 break-words text-[17px] font-semibold text-fg">{p.who}{p.company && `, ${p.company}`}{p.place && `. ${p.place}`}</p>
        {p.body && <p className="mt-2 whitespace-pre-wrap break-words text-[18px]">{p.body}</p>}
        {p.link && <a href={p.link} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex min-h-[48px] items-center break-all text-[17px] font-semibold text-link underline underline-offset-4">{p.link}</a>}
        <div className="mt-5 flex flex-wrap gap-3">{p.status !== 'shown' && go('shown', 'Show it to members', true)}{p.status !== 'no' && go('no', p.status === 'new' ? 'Don’t show it' : 'Take it down')}</div>
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element -- already sized when it was uploaded */}
      {p.photo && <img src={p.photo} alt="" className="w-full rounded-card object-cover" />}
    </li>
  );
}

export default async function StaffWins() {
  const me = await requireStaff();
  const [fresh, done] = await Promise.all([postsToReview(), postsDecided()]);
  return (
    <>
      <Bar me={me} />
      <Section>
        <h1 className="text-h2sm text-fg">Member wins and events</h1>
        <p className="mt-3 text-[19px]">Members send these in. They show in the member area once you say so.</p>
        {fresh.length === 0 ? <p className="mt-8 text-[19px]">Nothing waiting.</p> : <ul className="mt-6 divide-y divide-line border-y border-line">{fresh.map((p) => <Item key={p.id} p={p} />)}</ul>}
        {done.length > 0 && <><h2 className="mt-16 text-h2xs text-fg">Already looked at</h2><ul className="mt-4 divide-y divide-line border-y border-line">{done.map((p) => <Item key={p.id} p={p} />)}</ul></>}
      </Section>
    </>
  );
}
