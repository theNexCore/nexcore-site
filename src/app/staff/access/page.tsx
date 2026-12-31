import { Section } from '@/components/Section';
import { Button } from '@/components/Button';
import { Bar } from '@/components/staff/Bar';
import { field } from '@/components/staff/styles';
import { doorMembers, doorSetting, newDoors, match, type DoorMember } from '@/lib/door-access';
import { PLANS } from '@/lib/rooms';
import { requireOwner } from '@/lib/staff/auth';
import { sql } from '@/lib/staff/db';
import { doors, groups, people, verkadaReady } from '@/lib/verkada';
import { doorAction, pickPerson, setDoors, setNewDoors } from './actions';

export const maxDuration = 120;

const STATE = { closing: 'Turning off', off: 'Doors are off', opening: 'Turning back on', on: 'You let them in' };

export default async function Access() {
  const me = await requireOwner();
  const ready = verkadaReady();
  const [on, list, log, live] = await Promise.all([
    doorSetting(), doorMembers(),
    sql<{ id: number; name: string; what: string; at: string }>`SELECT l.id, m.name, l.what, to_char(l.at AT TIME ZONE 'America/Chicago', 'FMMonth FMDD, FMHH12:MI AM') AS at FROM door_log l JOIN member_accounts m ON m.id = l.member_id ORDER BY l.id DESC LIMIT 30`,
    ready ? Promise.all([people(), groups(), doors()]).then(([p, g, d]) => ({ people: p, groups: g, doors: d, error: '' })).catch((e: unknown) => ({ people: [], groups: [], doors: [], error: e instanceof Error ? e.message : 'Verkada didn’t answer.' })) : null,
  ]);
  const fresh = await newDoors();
  const lines = 'mt-4 divide-y divide-line border-y border-line';
  const b = 'min-h-[48px] text-[17px] font-semibold text-fg underline underline-offset-4';
  const act = (id: number, to: string, t: string) => <form action={doorAction}><input type="hidden" name="id" value={id} /><input type="hidden" name="to" value={to} /><button type="submit" className={b}>{t}</button></form>;
  const row = (m: DoorMember) => {
    const p = live && !live.error ? match(m, live.people) : undefined;
    const inside = p ? live!.groups.filter((g) => g.users.includes(p.id)) : [];
    const changed = m.state === 'closing' || m.state === 'off' || m.state === 'opening';
    return (
      <li key={m.id} className="py-5">
        <p className="text-[20px] font-semibold text-fg">{m.name}</p>
        <p className="break-words text-[17px]">{PLANS[m.plan]}{m.company && `, ${m.company}`}</p>
        {m.state && <p className={`text-[17px] font-semibold ${m.state === 'on' ? 'text-fg' : 'text-[#C8000C]'}`}>{STATE[m.state]}</p>}
        {m.primary_out && <p className="text-[17px] text-fg">Their primary member, {m.primary_out}, lost access.</p>}
        {m.unsigned && <p className="text-[17px] text-fg">They haven&rsquo;t accepted the agreement.</p>}
        {m.error && <p className="text-[17px] text-fg">{m.error}</p>}
        {changed && m.groups.length > 0 && <p className="break-words text-[17px]">Goes back into: {m.groups.map((g) => g.name).join(', ')}</p>}
        {live && !live.error && !changed && (p ? <p className="break-words text-[17px]">{inside.length ? `In Verkada: ${inside.map((g) => g.name).join(', ')}` : 'In Verkada, but not in any group'}</p> : <p className="text-[17px] font-semibold text-fg">Not found in Verkada</p>)}
        {m.plan === 'virtual' && inside.length > 0 && <p className="text-[17px] font-semibold text-[#C8000C]">Virtual members don’t get building access. Check this one.</p>}
        {live && !live.error && <div className="flex flex-wrap items-center gap-x-7">
          {(m.state === 'off' || m.state === 'closing') && act(m.id, 'on', 'Turn their doors on')}
          {(!m.state || m.state === 'on') && !m.staff && inside.length > 0 && act(m.id, 'off', 'Turn their doors off')}
          {!m.groups.length && (!p || m.verkada) && <form action={pickPerson} className="flex flex-wrap items-center gap-x-5 py-2">
            <input type="hidden" name="id" value={m.id} />
            <select name="who" aria-label={`Who ${m.name} is in Verkada`} defaultValue={m.verkada ?? ''} className={`${field} max-w-[340px]`}><option value="">Go by their email</option>{live.people.map((x) => <option key={x.id} value={x.id}>{x.name || x.email}{x.name && x.email && ` (${x.email})`}</option>)}</select>
            <button type="submit" className={b}>Save</button>
          </form>}
        </div>}
      </li>
    );
  };
  const look = list.filter((m) => m.state), rest = list.filter((m) => !m.state);
  return (
    <>
      <Bar me={me} />
      <Section>
        <h1 className="text-h2sm text-fg">Door access</h1>
        {!ready && <p role="status" className="mt-5 max-w-[760px] rounded-card bg-wash p-6 text-[19px] text-fg">This page only reaches Verkada on the live site. Nothing here can change a real door.</p>}
        {live?.error && <p role="alert" className="mt-5 max-w-[760px] rounded-card bg-wash p-6 text-[19px] font-semibold text-fg">{live.error} Nothing changed.</p>}
        <div className="mt-6 max-w-[760px] border-y border-line py-7">
          <h2 className="text-h2xs text-fg">Turn doors off when someone doesn&rsquo;t pay or sign: {on ? 'on' : 'off'}</h2>
          <p className="mb-5 mt-3 text-[18px]">When a membership is paused for not paying, their card, code and phone stop opening doors. When they pay, everything works again at the next check: every half hour in the afternoon, every hour in the morning, and every 2 hours overnight. It works the same way when someone hasn&rsquo;t accepted the agreement 14 days after we asked. Offices follow the same rule, and add-on members go out and come back with their primary member. Staff are never locked out.</p>
          <form action={setDoors}><input type="hidden" name="on" value={on ? 'no' : 'yes'} /><Button type="submit" variant={on ? 'ghost' : 'red'}>{on ? 'Turn it off' : 'Turn it on'}</Button></form>
        </div>
        {live && !live.error && <div className="max-w-[760px] border-b border-line py-7">
          <h2 className="text-h2xs text-fg">Let new people in by themselves: {fresh.on ? 'on' : 'off'}</h2>
          <p className="mb-4 mt-3 text-[18px]">Once someone&rsquo;s emergency contact and allergies are in and their agreement is signed, the website adds them to Verkada, gives them the doors you tick here, and Verkada emails their pass. Virtual members don&rsquo;t get in. People already in Verkada aren&rsquo;t touched.</p>
          <form action={setNewDoors}>
            <fieldset className="mb-4"><legend className="text-[18px] font-semibold text-fg">Doors every new person gets</legend>{live.groups.map((g) => <label key={g.id} className="flex min-h-[48px] items-center gap-3 text-[18px] text-fg"><input type="checkbox" name="group" value={g.id} defaultChecked={fresh.groups.includes(g.id)} className="h-6 w-6 accent-[#012269]" />{g.name}</label>)}</fieldset>
            <div className="flex flex-wrap gap-4"><Button type="submit" name="on" value="yes" variant={fresh.on ? 'ghost' : 'red'}>{fresh.on ? 'Save' : 'Turn it on'}</Button>{fresh.on && <Button type="submit" name="on" value="no" variant="ghost">Turn it off</Button>}</div>
          </form>
        </div>}
        {look.length > 0 && <><h2 className="mt-14 text-h2xs text-fg">Needs a look</h2><ul className={lines}>{look.map(row)}</ul></>}
        <h2 className="mt-14 text-h2xs text-fg">Members</h2>
        {rest.length ? <ul className={lines}>{rest.map(row)}</ul> : <p className="mt-3 text-[18px]">Nobody here yet.</p>}
        {live && !live.error && <>
          <h2 className="mt-14 text-h2xs text-fg">What Verkada has</h2>
          <p className="mt-3 text-[18px]">{live.people.length} people and {live.doors.length} doors: {live.doors.join(', ')}</p>
          <ul className={lines}>{live.groups.map((g) => <li key={g.id} className="flex justify-between gap-6 py-4 text-[18px]"><span className="min-w-0 break-words text-fg">{g.name}</span><span>{g.users.length} {g.users.length === 1 ? 'person' : 'people'}</span></li>)}</ul>
        </>}
        {log.length > 0 && <><h2 className="mt-14 text-h2xs text-fg">What happened</h2><ul className={lines}>{log.map((l) => <li key={l.id} className="py-4 text-[17px]"><strong className="text-fg">{l.name}</strong>. {l.what}. {l.at}</li>)}</ul></>}
      </Section>
    </>
  );
}
