import { Section } from '@/components/Section';
import { Bar } from '@/components/staff/Bar';
import { AddStaffForm, NewLinkForm } from '@/components/staff/Forms';
import { setActive } from '@/app/staff/actions';
import { requireOwner, type Staff } from '@/lib/staff/auth';
import { sql } from '@/lib/staff/db';

export default async function PeoplePage() {
  const me = await requireOwner();
  const people = await sql<Staff & { active: boolean; ready: boolean }>`
    SELECT id, name, email, role, active, password_hash IS NOT NULL AS ready FROM staff ORDER BY active DESC, name`;
  return (
    <>
      <Bar me={me} />
      <Section>
        <div className="grid gap-14 lg:grid-cols-[minmax(0,460px)_1fr] lg:gap-20">
          <div>
            <h1 className="mb-6 text-h2xs text-fg">Give someone a login</h1>
            <AddStaffForm />
          </div>
          <div>
            <h2 className="text-h2xs text-fg">Who has one</h2>
            <ul className="mt-4 divide-y divide-line border-y border-line">
              {people.map((p) => (
                <li key={p.id} className="py-4">
                  <p className="break-words text-[20px] font-semibold text-fg">{p.name}</p>
                  <p className="break-words text-[17px]">{p.email}</p>
                  <p className="text-[17px]">
                    {p.role === 'owner' ? 'Owner' : 'Staff'}. {!p.active ? 'Turned off.' : p.ready ? 'Signed up.' : 'Hasn’t set a password yet.'}
                  </p>
                  {p.id !== me.id && (
                    <div className="mt-1 flex flex-col gap-x-7 sm:flex-row sm:flex-wrap">
                      {p.active && <NewLinkForm id={p.id} />}
                      <form action={setActive}>
                        <input type="hidden" name="id" value={p.id} />
                        <input type="hidden" name="active" value={String(!p.active)} />
                        <button type="submit" className="min-h-[48px] text-[17px] font-semibold text-fg underline underline-offset-4">
                          {p.active ? 'Turn off their login' : 'Turn it back on'}
                        </button>
                      </form>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </Section>
    </>
  );
}
