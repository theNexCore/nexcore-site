import { Section } from '@/components/Section';
import { Bar } from '@/components/staff/Bar';
import { EventForm } from '@/components/staff/EventForms';
import { requireStaff } from '@/lib/staff/auth';
import { findEvent } from '../actions';

export default async function NewEvent({ searchParams }: { searchParams: Promise<{ copy?: string }> }) {
  const me = await requireStaff();
  const { copy } = await searchParams;
  const from = typeof copy === 'string' ? await findEvent(copy) : null;
  return (
    <>
      <Bar me={me} />
      <Section innerClassName="!max-w-[820px]">
        <h1 className="mb-8 text-h2sm text-fg">{from ? `New event, copied from ${from.record.title}` : 'Create an event'}</h1>
        <EventForm status={null} templates={!from} record={from?.record} clearDate img={from?.record.img} />
      </Section>
    </>
  );
}
