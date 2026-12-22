import Link from 'next/link';
import { Container } from '@/components/Container';
import { CountUp } from '@/components/CountUp';
import { Section } from '@/components/Section';
import { Bar } from '@/components/staff/Bar';
import { EntryForm, type EntryValues } from '@/components/staff/Forms';
import { requireStaff } from '@/lib/staff/auth';
import { sql } from '@/lib/staff/db';
import { getTicker, KINDS, today, type Kind } from '@/lib/ticker';

const nice = (d: string) =>
  new Date(`${d}T12:00:00Z`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });

export default async function StaffHome() {
  const me = await requireStaff();
  const [t, rows] = await Promise.all([
    getTicker(),
    sql<EntryValues & { by: string | null }>`
      SELECT e.id, e.name, e.kind, e.started_on, e.notes, e.counts, s.name AS by
      FROM ticker_entries e LEFT JOIN staff s ON s.id = e.created_by
      WHERE e.removed_at IS NULL ORDER BY e.started_on DESC, e.id DESC`,
  ]);
  return (
    <>
      <Bar me={me} />
      <section className="on-navy vivid">
        <Container className="py-10 md:py-14">
          <h1 className="text-[22px] font-semibold text-fg">What the website shows right now</h1>
          <div className="mt-5 grid gap-8 sm:grid-cols-2">
            {[
              [t.launched, 'brand-new businesses launched'],
              [t.total, 'businesses, partnerships, projects and initiatives in all'],
            ].map(([n, l]) => (
              <div key={l}>
                <p className="font-sora text-[clamp(72px,18vw,132px)] font-semibold leading-[0.9] tracking-[-0.04em] text-fg"><CountUp value={n!} /></p>
                <p className="mt-3 text-[19px]">{l}</p>
              </div>
            ))}
          </div>
          <p className="mt-6 text-[17px]">As of {t.asOf}</p>
        </Container>
      </section>
      <Section>
        <div className="grid gap-14 lg:grid-cols-[minmax(0,460px)_1fr] lg:gap-20">
          <div>
            <h2 className="mb-6 text-h2xs text-fg">Add one</h2>
            <EntryForm kinds={Object.entries(KINDS)} today={today()} />
          </div>
          <div>
            <h2 className="text-h2xs text-fg">Added here</h2>
            {rows.length === 0 ? (
              <p className="mt-6 text-[19px]">Nothing yet. The first one you add shows up here.</p>
            ) : (
              <ul className="mt-4 divide-y divide-line border-y border-line">
                {rows.map((r) => (
                  <li key={r.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 py-4">
                    <div className="min-w-0 flex-1 basis-[240px]">
                      <p className="break-words text-[20px] font-semibold text-fg">{r.name}</p>
                      <p className="text-[17px]">
                        {KINDS[r.kind as Kind]}, {nice(r.started_on)}
                        {r.by && `. Added by ${r.by}`}
                      </p>
                      {!r.counts && <p className="text-[17px] font-semibold text-fg">Already in the count</p>}
                      {r.notes && <p className="mt-1 whitespace-pre-line break-words text-[17px]">{r.notes}</p>}
                    </div>
                    <Link href={`/staff/business/${r.id}`} className="inline-flex min-h-[48px] items-center text-[17px] font-semibold text-link underline underline-offset-4">
                      Update<span className="sr-only"> {r.name}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </Section>
    </>
  );
}
