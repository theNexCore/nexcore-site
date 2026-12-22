import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Section } from '@/components/Section';
import { Bar } from '@/components/staff/Bar';
import { EntryForm, RemoveForm, type EntryValues } from '@/components/staff/Forms';
import { requireStaff } from '@/lib/staff/auth';
import { sql } from '@/lib/staff/db';
import { KINDS, today } from '@/lib/ticker';

export default async function EditPage({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireStaff();
  const { id } = await params;
  if (!/^\d{1,9}$/.test(id)) notFound();
  const [e] = await sql<EntryValues>`
    SELECT id, name, kind, started_on, notes, counts FROM ticker_entries WHERE id = ${Number(id)} AND removed_at IS NULL`;
  if (!e) notFound();
  return (
    <>
      <Bar me={me} />
      <Section innerClassName="!max-w-[680px]">
        <Link href="/staff" className="inline-flex min-h-[48px] items-center text-[17px] font-semibold text-link underline underline-offset-4">Back to the ticker</Link>
        <h1 className="mb-8 mt-3 break-words text-h2sm text-fg">Update {e.name}</h1>
        <EntryForm kinds={Object.entries(KINDS)} today={today()} entry={e} />
        <div className="mt-10 border-t border-line pt-6"><RemoveForm id={e.id} name={e.name} /></div>
      </Section>
    </>
  );
}
