import Link from 'next/link';
import { autoBillSetting } from '@/lib/auto-bill';
import { Section } from '@/components/Section';
import { Button } from '@/components/Button';
import { DayNav, safeDay } from '@/components/DayNav';
import { OfficeDayForm } from '@/components/member/OfficeDayForm';
import { RoomPicker } from '@/components/member/RoomPicker';
import { Bar } from '@/components/staff/Bar';
import { field, label } from '@/components/staff/styles';
import { WhoFor } from '@/components/staff/WhoFor';
import { formatEventDate } from '@/lib/events';
import { openOffices } from '@/lib/office-days';
import { usd } from '@/lib/money';
import { dayBounds, getRules, isPass, isRoom, ROOM_IDS, roomName, roomOf, takenOn } from '@/lib/rooms';
import { requireStaff } from '@/lib/staff/auth';
import { sql } from '@/lib/staff/db';
import { today } from '@/lib/ticker';
import { cancelBooking, saveRules, setAutoBill, setBilling, staffBook, staffBookOffice, staffLeave, switchOffice, turnOffRoomTablet, useAsRoomTablet } from './actions';

const BILLING: Record<string, string> = { owed: 'not charged yet', hold: 'paying now', sending: 'charging now', billed: 'bill sent, not paid yet', charged: 'paid' };
type Row = { bill_ok?: boolean; bill_note?: string; id: number; room: string; who: string; title: string; day: string; a: string; b: string; charge: number; billing: string; on_now?: boolean; left?: string | null; contact?: string };

export default async function StaffRooms({ searchParams }: { searchParams: Promise<{ day?: string }> }) {
  const me = await requireStaff();
  const day = safeDay((await searchParams).day, today());
  const { from, to } = await dayBounds(day);
  const [taken, rules, rows, all, members, refunds, open, auto, tablets] = await Promise.all([
    takenOn(day), getRules(),
    sql<Row>`SELECT b.id, b.room, coalesce(m.name, b.guest) AS who, b.title, '' AS day, to_char(b.starts AT TIME ZONE 'America/Chicago', 'FMHH12:MI AM') AS a, to_char(b.ends AT TIME ZONE 'America/Chicago', 'FMHH12:MI AM') AS b, b.charge, b.billing,
        b.starts <= now() AND b.ends > now() AND b.left_at IS NULL AS on_now, to_char(b.left_at AT TIME ZONE 'America/Chicago', 'FMHH12:MI AM') AS left, concat_ws(', ', nullif(b.email, ''), nullif(b.phone, '')) AS contact
      FROM room_bookings b LEFT JOIN member_accounts m ON m.id = b.member_id WHERE b.canceled_at IS NULL AND b.starts < ${new Date(to)} AND b.ends > ${new Date(from)} ORDER BY b.starts`,
    sql<Row>`SELECT b.id, b.room, coalesce(m.name, b.guest) AS who, b.title, to_char(b.starts AT TIME ZONE 'America/Chicago', 'Mon FMDD') AS day, to_char(b.starts AT TIME ZONE 'America/Chicago', 'FMHH12:MI AM') AS a, to_char(b.ends AT TIME ZONE 'America/Chicago', 'FMHH12:MI AM') AS b, b.charge, b.billing, b.bill_ok, b.bill_note
      FROM room_bookings b LEFT JOIN member_accounts m ON m.id = b.member_id WHERE b.canceled_at IS NULL AND b.billing IN ('owed', 'sending', 'billed') ORDER BY b.starts`,
    sql<{ id: number; name: string }>`SELECT id, name FROM member_accounts WHERE active ORDER BY lower(name)`,
    sql<Row>`SELECT b.id, b.room, coalesce(m.name, b.guest) AS who, b.title, to_char(b.starts AT TIME ZONE 'America/Chicago', 'Mon FMDD') AS day, '' AS a, '' AS b, b.charge, b.billing, concat_ws(', ', nullif(b.email, ''), nullif(b.phone, '')) AS contact
      FROM room_bookings b LEFT JOIN member_accounts m ON m.id = b.member_id WHERE b.billing = 'refund' OR (b.billing IN ('charged', 'billed') AND b.canceled_at IS NOT NULL) ORDER BY b.starts`,
    openOffices(day), autoBillSetting(),
    sql<{ id: number; room: string; used: string }>`SELECT id, room, to_char(last_used AT TIME ZONE 'America/Chicago', 'FMMonth FMDD, FMHH12:MI AM') AS used FROM kiosks WHERE room IS NOT NULL ORDER BY room, id`,
  ]);
  const owed = all.filter((b) => b.billing === 'owed' && !b.bill_ok);
  const going = all.filter((b) => b.billing !== 'owed' || b.bill_ok);
  const when = (b: Row) => (isRoom(b.room) ? `${b.a} to ${b.b}` : 'all day');
  const offices = rows.filter((x) => !isRoom(x.room) && !isPass(x.room));
  const passes = rows.filter((x) => isPass(x.room));
  const mini = 'min-h-[48px] text-[17px] font-semibold text-fg underline underline-offset-4';
  return (
    <>
      <Bar me={me} />
      <Section>
        <h1 className="text-h2sm text-fg">Rooms</h1>
        <p className="mb-6 mt-2 text-[22px] font-semibold text-fg">{formatEventDate(day)}</p>
        <DayNav base="/staff/rooms" day={day} />
        <div className="mt-10 grid gap-10 md:grid-cols-2 xl:grid-cols-4">
          {ROOM_IDS.map((r) => {
            const list = rows.filter((x) => x.room === r);
            return (
              <div key={r}>
                <h2 className="border-b-2 border-navy pb-2 text-[22px] font-semibold text-fg">{roomName(r)}</h2>
                {list.length === 0 && <p className="py-4 text-[18px]">Open all day</p>}
                <ul className="divide-y divide-line">
                  {list.map((b) => (
                    <li key={b.id} className="py-4">
                      <p className="text-[18px] font-semibold text-fg">{b.a} to {b.b}</p>
                      <p className="break-words text-[18px]">{b.who}{b.title && `, ${b.title}`}</p>
                      {b.contact && <p className="break-words text-[17px]">{b.contact}</p>}
                      {b.charge > 0 && <p className="text-[17px]">{usd(b.charge)}, {BILLING[b.billing] ?? 'not charging'}</p>}
                      {b.left && <p className="text-[17px]">Left at {b.left}</p>}
                      {b.on_now && <form action={staffLeave}><input type="hidden" name="id" value={b.id} /><button type="submit" className={mini}>They&rsquo;ve left</button></form>}
                      <details><summary className={`${mini} flex cursor-pointer items-center`}>Cancel</summary><form action={cancelBooking}><input type="hidden" name="id" value={b.id} /><p className="mb-2 text-[17px]">This frees the room and gives back any free hours.</p><Button type="submit" variant="ghost">Yes, cancel it</Button></form></details>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>

        <h2 className="mt-14 text-h2xs text-fg">Day passes</h2>
        {passes.length === 0 ? <p className="mt-3 text-[18px]">None for this day.</p> : <ul className="mt-4 divide-y divide-line border-y border-line">{passes.map((b) => <li key={b.id} className="py-4"><p className="break-words text-[20px] font-semibold text-fg">{b.who}</p><p className="break-words text-[17px]">{[b.contact, usd(b.charge), BILLING[b.billing] ?? 'not charging'].filter(Boolean).join(', ')}</p><details><summary className={`${mini} flex cursor-pointer items-center`}>Cancel</summary><form action={cancelBooking}><input type="hidden" name="id" value={b.id} /><Button type="submit" variant="ghost">Yes, cancel it</Button></form></details></li>)}</ul>}
        <h2 className="mt-14 text-h2xs text-fg">Offices for the day</h2>
        {offices.length === 0 ? <p className="mt-3 text-[18px]">None booked.</p> : (
          <ul className="mt-4 divide-y divide-line border-y border-line">
            {offices.map((b) => (
              <li key={b.id} className="py-4">
                <p className="break-words text-[20px] font-semibold text-fg">{b.who}: {roomName(b.room)}</p>
                <p className="break-words text-[17px]">{[b.contact, usd(b.charge), BILLING[b.billing] ?? 'not charging'].filter(Boolean).join(', ')}</p>
                {open.length > 0 && <form action={switchOffice} className="mt-2 flex flex-wrap items-end gap-3"><input type="hidden" name="id" value={b.id} /><label className={label}>Switch office<select key={b.room} name="office" defaultValue={b.room} className={field}><option value={b.room}>{roomName(b.room)}</option>{open.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</select></label><Button type="submit" variant="ghost">Switch</Button></form>}
                <details><summary className={`${mini} flex cursor-pointer items-center`}>Cancel</summary><form action={cancelBooking}><input type="hidden" name="id" value={b.id} /><Button type="submit" variant="ghost">Yes, cancel it</Button></form></details>
              </li>
            ))}
          </ul>
        )}

        <h2 className="mb-6 mt-16 text-h2xs text-fg">Book a room for someone</h2>
        <RoomPicker key={`${day}-${rows.length}`} rooms={ROOM_IDS.map((id) => ({ id, name: roomOf(id).name, capacity: roomOf(id).capacity, photo: roomOf(id).photos[0]!, rate: 0, counts: false }))} taken={taken} from={from} to={to} now={Date.now()} freeLeft={null} action={staffBook}>
          <WhoFor members={members} />
        </RoomPicker>

        <h2 className="mb-6 mt-16 text-h2xs text-fg">Book an office for the day for someone</h2>
        {open.length === 0 ? <p className="text-[18px]">No offices are open that day.</p> : <OfficeDayForm key={`o${day}-${rows.length}`} day={day} cents={null} action={staffBookOffice}><WhoFor members={members} /></OfficeDayForm>}

        <div className="mt-16 max-w-[760px]">
          <h2 className="text-h2xs text-fg">Room tablets</h2>
          <p className="mt-3 text-[18px]">Open this page on the tablet, pick its room and press the button. It becomes that room&rsquo;s booking screen and you&rsquo;re signed out of it. Members use their free hours there. Anything that costs money is booked on their phone.</p>
          <form action={useAsRoomTablet} className="mt-5 flex flex-wrap items-end gap-4">
            <label className={`${label} min-w-[260px]`}>Which room is it at?<select name="room" className={field}>{ROOM_IDS.map((r) => <option key={r} value={r}>{roomName(r)}</option>)}</select></label>
            <Button type="submit" variant="red">Use this device</Button>
          </form>
          <ul className="mt-6 divide-y divide-line border-y border-line empty:hidden">
            {tablets.map((t) => (
              <li key={t.id} className="flex items-center justify-between gap-4 py-3">
                <p className="text-[17px]"><strong className="block text-fg">{roomName(t.room)}</strong>Last seen {t.used}</p>
                <form action={turnOffRoomTablet}><input type="hidden" name="id" value={t.id} /><button type="submit" className={mini}>Turn off<span className="sr-only"> {roomName(t.room)} tablet</span></button></form>
              </li>
            ))}
          </ul>
        </div>

        <h2 className="mt-16 text-h2xs text-fg">To charge</h2>
        <p className="mt-3 text-[18px]">{owed.length ? <><strong className="text-fg">{usd(owed.reduce((t, o) => t + o.charge, 0))}</strong> hasn&rsquo;t been charged. Charge it in Square, then mark it here.</> : 'Nothing to charge.'}</p>
        <ul className="mt-4 divide-y divide-line border-y border-line empty:hidden">
          {owed.map((b) => (
            <li key={b.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-4">
              <div className="min-w-0 flex-1 basis-[240px]"><p className="break-words text-[20px] font-semibold text-fg">{b.who}, {usd(b.charge)}</p><p className="text-[17px]">{roomName(b.room)}, {b.day}, {when(b)}</p>{b.bill_note && <p className="text-[17px] font-semibold text-[#C8000C]">{b.bill_note}</p>}</div>
              <div className="flex gap-6">{(['charged', 'waived'] as const).map((to) => <form key={to} action={setBilling}><input type="hidden" name="id" value={b.id} /><input type="hidden" name="to" value={to} /><button type="submit" className={mini}>{to === 'charged' ? 'Charged' : 'Don’t charge'}</button></form>)}</div>
            </li>
          ))}
        </ul>

        {going.length > 0 && (
          <>
            <h2 className="mt-16 text-h2xs text-fg">Charging automatically</h2>
            <ul className="mt-4 divide-y divide-line border-y border-line">
              {going.map((b) => <li key={b.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-4"><div className="min-w-0"><p className="break-words text-[20px] font-semibold text-fg">{b.who}, {usd(b.charge)}</p><p className="text-[17px]">{roomName(b.room)}, {b.day}, {when(b)}. {b.billing === 'owed' ? 'Goes to Square after it ends.' : b.bill_note || BILLING[b.billing]}</p></div>{b.billing === 'owed' && <form action={setBilling}><input type="hidden" name="id" value={b.id} /><input type="hidden" name="to" value="waived" /><button type="submit" className={mini}>Don&rsquo;t charge</button></form>}</li>)}
            </ul>
          </>
        )}

        {me.role === 'owner' && (
          <div className="mt-16 max-w-[760px] border-t border-line pt-8">
            <h2 className="text-h2xs text-fg">Charge extra time automatically: {auto ? 'on' : 'off'}</h2>
            <p className="mb-5 mt-3 text-[18px]">When a member goes past their free hours or takes an office for the day, their saved card is charged after they finish. No card, or it&rsquo;s declined? Square emails them a bill due in 7 days. It covers bookings members make on the live site from the time you turn it on. The booking page tells them first.</p>
            <form action={setAutoBill}><input type="hidden" name="on" value={auto ? 'no' : 'yes'} /><Button type="submit" variant={auto ? 'ghost' : 'red'}>{auto ? 'Turn it off' : 'Turn it on'}</Button></form>
          </div>
        )}

        {refunds.length > 0 && (
          <>
            <h2 className="mt-16 text-h2xs text-fg">To refund</h2>
            <p className="mt-3 text-[18px]">They paid, but the booking was canceled or the time was gone. Refund it in Square, or cancel the bill if they haven&rsquo;t paid it, then mark it here.</p>
            <ul className="mt-4 divide-y divide-line border-y border-line">
              {refunds.map((b) => <li key={b.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-4"><div className="min-w-0"><p className="text-[20px] font-semibold text-fg">{b.who}, {usd(b.charge)}</p><p className="break-words text-[17px]">{roomName(b.room)}, {b.day}{b.contact && `. ${b.contact}`}</p></div><form action={setBilling}><input type="hidden" name="id" value={b.id} /><input type="hidden" name="to" value="refunded" /><button type="submit" className={mini}>Done</button></form></li>)}
            </ul>
          </>
        )}

        {me.role === 'owner' && (
          <details className="mt-16 border-t border-line pt-6">
            <summary className="flex min-h-[48px] cursor-pointer items-center text-[22px] font-semibold text-fg">Room rules</summary>
            <form action={saveRules} className="mt-5 max-w-[760px] space-y-8">
              <p className="text-[18px]">Free hours for each membership are set under <Link href="/staff/memberships" className="font-semibold text-link underline underline-offset-4">Memberships</Link>.</p>
              <fieldset><legend className="text-[17px] font-semibold text-fg">Free hours can be used on</legend>{ROOM_IDS.map((r) => <label key={r} className="flex min-h-[48px] items-center gap-3 text-[17px] text-fg"><input name={`counts-${r}`} type="checkbox" defaultChecked={rules.counts.includes(r)} className="h-6 w-6 accent-[#012269]" />{roomName(r)}</label>)}</fieldset>
              <p className="text-[17px]">Changes apply to new bookings. Ones already made keep their price.</p>
              <Button type="submit" variant="red">Save</Button>
            </form>
          </details>
        )}
      </Section>
    </>
  );
}
