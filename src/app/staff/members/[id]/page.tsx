import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Section } from '@/components/Section';
import { ProfileForm } from '@/components/member/ProfileForm';
import { Bar } from '@/components/staff/Bar';
import { AddTeammate, Credit, DoorCode, MemberLink, PutOnInvoice, SetPlan } from '@/components/staff/MemberForms';
import { DoorPass } from '@/components/staff/DoorPass';
import { GiveOffice } from '@/components/staff/GiveOffice';
import { EaseIn } from '@/components/staff/EaseIn';
import { getOffices } from '@/lib/offices';
import { OpenAgreement } from '@/components/staff/OpenAgreement';
import { STEPS } from '@/data/onboarding';
import { approved, priceOf, signedBy, stamp } from '@/lib/agreement';
import { getProfile, missing } from '@/lib/profiles';
import { newDoors, passHold } from '@/lib/door-access';
import { groupNames, verkadaReady } from '@/lib/verkada';
import { clientOf, getMemberships, MAIN_PLANS } from '@/lib/memberships';
import { usd } from '@/lib/money';
import { today } from '@/lib/ticker';
import { PLANS, type PlanId } from '@/lib/rooms';
import { requireStaff } from '@/lib/staff/auth';
import { sql } from '@/lib/staff/db';
import { payHere, releaseOffice, saveMember, setMemberActive, setStep } from '../actions';

export const maxDuration = 60;

export default async function MemberRecord({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ pay?: string }> }) {
  const pay = (await searchParams).pay;
  const me = await requireStaff();
  const { id } = await params;
  if (!/^\d{1,9}$/.test(id)) notFound();
  const [[m], p, mains] = await Promise.all([
    sql<{ id: number; name: string; company: string; email: string; plan: PlanId; under: number | null; active: boolean; ready: boolean; referred_by: string; partner: boolean; sold_by: number | null; door_code: string }>`SELECT id, name, company, email, plan, under, active, referred_by, partner, sold_by, door_code, password_hash IS NOT NULL AS ready FROM member_accounts WHERE id = ${Number(id)}`,
    getProfile(Number(id)),
    sql<{ id: number; name: string }>`SELECT id, name FROM member_accounts WHERE active AND plan = ANY(${MAIN_PLANS}) AND id <> ${Number(id)} ORDER BY lower(name)`,
  ]);
  if (!m) notFound();
  const need = missing(p, m.plan);
  const owner = me.role === 'owner';
  const client = owner ? await clientOf(m.email) : null;
  const lines = client ? await sql<{ id: number; what: string; value: number; now: number; comped: boolean; mine: boolean; since: string }>`SELECT id, what, value, comp_value(id, value, (now() AT TIME ZONE 'America/Chicago')::date) AS now, comped, coalesce(member_id = ${m.id}, false) AS mine, to_char(since, 'YYYY-MM-DD') AS since FROM comps WHERE customer_id = ${client} AND ended IS NULL ORDER BY id` : [];
  const steps = lines.length ? await sql<{ comp_id: number; day: string; value: number }>`SELECT comp_id, to_char(from_day, 'YYYY-MM-DD') AS day, value FROM comp_steps WHERE comp_id = ANY(${lines.map((l) => l.id)}) ORDER BY from_day` : [];
  const info = (await getMemberships())[m.plan];
  const [deal, signed, price] = await Promise.all([approved(), signedBy(m.id), priceOf(m.id)]);
  const hold = passHold(p, Boolean(deal), signed.some((a) => a.version === deal?.version), m.plan);
  const passes = owner ? await sql<{ at: string }>`SELECT to_char(at AT TIME ZONE 'America/Chicago', 'FMMonth FMDD') AS at FROM door_log WHERE member_id = ${m.id} AND what = 'Door pass emailed' ORDER BY id DESC LIMIT 1` : [];
  const auto = await newDoors();
  const gates = owner && info.access && !hold.length && verkadaReady() ? await groupNames().catch(() => null) : null;
  const [setup] = await sql<{ error: string }>`SELECT error FROM door_setup WHERE member_id = ${m.id}`;
  const [sellers, known] = await Promise.all([sql<{ id: number; name: string }>`SELECT id, name FROM staff WHERE active OR id = ${m.sold_by} ORDER BY name`, sql<{ name: string }>`SELECT name FROM member_accounts WHERE id <> ${m.id} ORDER BY name`]);
  const [allOffices, theirs] = await Promise.all([getOffices(), sql<{ id: string; kind: string }>`SELECT id, kind FROM office_status WHERE member_id = ${m.id}`]);
  const officeName = (oid: string) => allOffices.find((o) => o.id === oid)?.name ?? oid;
  const mine = theirs.map((t) => officeName(t.id));
  const team = m.company.trim() ? await sql<{ id: number; name: string; plan: PlanId }>`SELECT id, name, plan FROM member_accounts WHERE active AND id <> ${m.id} AND (lower(trim(company)) = lower(trim(${m.company})) OR under = ${m.id}) ORDER BY lower(name)` : await sql<{ id: number; name: string; plan: PlanId }>`SELECT id, name, plan FROM member_accounts WHERE active AND under = ${m.id} ORDER BY lower(name)`;
  // Steps the site can tell are done tick themselves (only if nobody has ticked them yet).
  const [paid] = await sql<{ n: number }>`SELECT count(*)::int AS n FROM square_payments WHERE lower(email) = lower(${m.email}) AND status = 'COMPLETED' AND amount > refunded`;
  const [doorSent] = await sql<{ n: number }>`SELECT count(*)::int AS n FROM door_log WHERE member_id = ${m.id} AND what = 'Door pass emailed'`;
  const autoDone: Record<string, boolean> = {
    login: m.ready,
    agreement: signed.length > 0,
    verkada: doorSent!.n > 0,
    door: theirs.length > 0 && m.door_code !== '',
    picture: Boolean(p.photo),
    logo: Boolean(p.logo),
    questions: need.length === 0,
    type: m.plan !== 'access',
    square: paid!.n > 0,
  };
  const ticks = Object.fromEntries(Object.entries(autoDone).filter(([k, v]) => v && !p.steps[k]).map(([k]) => [k, `Done automatically, ${new Date().toLocaleDateString('en-US', { timeZone: 'America/Chicago', month: 'short', day: 'numeric' })}`]));
  if (Object.keys(ticks).length) {
    await sql`INSERT INTO member_profiles (member_id, steps) VALUES (${m.id}, ${JSON.stringify(ticks)}::jsonb) ON CONFLICT (member_id) DO UPDATE SET steps = member_profiles.steps || excluded.steps`;
    Object.assign(p.steps, ticks);
  }
  const all = STEPS.flatMap((s) => s.steps);
  const done = all.filter((s) => p.steps[s.id]).length;
  return (
    <>
      <Bar me={me} />
      <Section>
        <Link href="/staff/members" className="inline-flex min-h-[48px] items-center text-[17px] font-semibold text-link underline underline-offset-4">All members</Link>
        <h1 className="mt-2 break-words text-h2sm text-fg">{m.name}</h1>
        <p className="mt-2 break-words text-[19px]">{[m.company, PLANS[m.plan], m.email].filter(Boolean).join(', ')}</p>
        <p className="mt-2 text-[18px]">{!m.active ? 'Login turned off.' : m.ready ? 'They’ve signed in.' : 'They haven’t set a password yet.'} {p.crm_number ? `In the CRM as C-${p.crm_number}.` : p.crm_state === 'skipped' ? 'Not sent to the CRM, because this is the preview.' : p.crm_state === 'sent' ? 'Sent to the CRM.' : 'Not in the CRM yet.'}</p>
        {need.length > 0 && <p className="mt-5 border-l-[5px] border-red pl-4 text-[19px] font-semibold text-fg">Still missing: {need.join(', ')}.</p>}
        <div className="mt-8 grid gap-12 lg:grid-cols-[1.3fr_1fr] lg:gap-20">
          <div>
            <h2 className="text-h2xs text-fg">Onboarding: {done} of {all.length} done</h2>
            {STEPS.map((s) => (
              <div key={s.title} className="mt-7">
                <h3 className="text-[21px] font-semibold text-fg">{s.title}</h3>
                <ul className="mt-3 divide-y divide-line border-y border-line">
                  {s.steps.map((x) => {
                    const on = p.steps[x.id];
                    return (
                      <li key={x.id}>
                        <form action={setStep}><input type="hidden" name="id" value={m.id} /><input type="hidden" name="step" value={x.id} /><input type="hidden" name="on" value={String(!on)} />
                          <button type="submit" role="checkbox" aria-checked={Boolean(on)} className="flex min-h-[60px] w-full items-start gap-4 py-3.5 text-left text-[19px] text-fg">
                            <svg viewBox="0 0 30 30" aria-hidden="true" className="mt-0.5 h-[30px] w-[30px] shrink-0"><rect x="1.5" y="1.5" width="27" height="27" rx="7" fill={on ? '#012269' : '#fff'} stroke="#012269" strokeWidth="3" />{on && <path d="M8 15.5l5 5L22.5 10" fill="none" stroke="#fff" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" />}</svg>
                            <span>{x.label}{on && <span className="block text-[16px] text-body">{on}</span>}</span>
                          </button>
                        </form>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
          <div className="space-y-10">
            <div><h2 className="mb-5 text-h2xs text-fg">Membership</h2><SetPlan id={m.id} plans={Object.entries(PLANS)} mains={mains} plan={m.plan} under={m.under} /><p className="mt-4 text-[18px] text-fg">{info.access ? '24/7 building access.' : 'No building access.'}</p></div>
            <div>
              <h2 className="mb-3 text-h2xs text-fg">People from their business</h2>
              {team.length > 0 && <ul className="mb-5 divide-y divide-line border-y border-line">{team.map((t) => <li key={t.id}><Link href={`/staff/members/${t.id}`} className="flex min-h-[52px] items-center justify-between gap-4 py-2 text-[18px]"><span className="font-semibold text-link underline underline-offset-4">{t.name}</span><span>{PLANS[t.plan]}</span></Link></li>)}</ul>}
              <details open={team.length === 0}><summary className="min-h-[48px] cursor-pointer text-[18px] font-semibold text-link">Add someone else from {m.company || 'their business'}</summary><div className="mt-3"><AddTeammate id={m.id} plans={Object.entries(PLANS)} plan={m.plan} company={m.company} /></div></details>
            </div>
            <div><h2 className="mb-5 text-h2xs text-fg">Where they came from</h2><Credit id={m.id} by={m.referred_by} partner={m.partner} seller={m.sold_by} people={[...new Set(known.map((k) => k.name))]} sellers={sellers} /></div>
            <div id="agreement">
              <h2 className="mb-3 text-h2xs text-fg">Agreement</h2>
              {signed.length > 0 && <ul className="mb-5 divide-y divide-line border-y border-line">{signed.map((a) => <li key={a.id}><Link href={`/staff/members/${m.id}/agreement/${a.id}`} className="block py-3 text-[18px]"><span className="font-semibold text-link underline underline-offset-4">Signed copy, version {a.version}</span><span className="block text-[17px]">{stamp(a.signed_at!)}</span></Link></li>)}</ul>}
              {!deal ? <p className="text-[18px]">An owner has to approve the agreement first.</p> : !m.active ? null : signed.some((a) => a.version === deal.version) ? (
                <details><summary className="min-h-[48px] cursor-pointer text-[17px] font-semibold text-link">Something changed? Sign a new one</summary><div className="mt-3"><OpenAgreement key={m.plan} id={m.id} cents={price.cents} comped={price.known && price.cents === null} office={m.plan === 'office' || mine.length > 0} offices={mine.join(', ')} again /></div></details>
              ) : <OpenAgreement key={m.plan} id={m.id} cents={price.cents} comped={price.known && price.cents === null} office={m.plan === 'office' || mine.length > 0} offices={mine.join(', ')} again={false} />}
            </div>
            {owner && info.access && m.active && (
              <div id="pass">
                <h2 className="mb-3 text-h2xs text-fg">Door pass</h2>
                {passes.length > 0 && <p className="mb-4 text-[18px] text-fg">Last emailed {passes[0]!.at}.</p>}
                {hold.length ? <p className="text-[18px] text-fg">Before they can get in, we need {hold.join(', ')}.</p> : gates ? <>{auto.on && !passes.length && <p className="mb-4 text-[18px]">This happens by itself within 5 minutes. Press the button to do it now, or to pick different doors.</p>}{setup?.error && <p className="mb-4 text-[18px] font-semibold text-[#C8000C]">{setup.error}</p>}<DoorPass id={m.id} again={passes.length > 0} groups={gates} picked={auto.groups} /></> : verkadaReady() ? <p className="text-[18px]">Verkada didn’t answer. Reload the page to try again.</p> : <p className="text-[18px]">Passes only go out from the live site.</p>}
              </div>
            )}
            {owner && m.plan !== 'access' && m.plan !== 'addon' && (
              <div>
                <h2 className="mb-3 text-h2xs text-fg">Private offices</h2>
                {theirs.length > 0 && <ul className="mb-5 divide-y divide-line border-y border-line">{theirs.map((t) => <li key={t.id} className="flex items-center justify-between gap-6 py-3 text-[18px]"><span className="text-fg">{officeName(t.id)}{t.kind === 'comped' ? ', comped' : ''}</span><form action={releaseOffice}><input type="hidden" name="id" value={m.id} /><input type="hidden" name="office" value={t.id} /><button type="submit" className="min-h-[48px] text-[17px] font-semibold text-fg underline underline-offset-4">Let it go</button></form></li>)}</ul>}
                {theirs.length > 0 && <DoorCode id={m.id} code={m.door_code} />}
                <GiveOffice id={m.id} day={today()} offices={allOffices.filter((o) => !theirs.some((t) => t.id === o.id)).map((o) => ({ id: o.id, name: o.name, price: o.price, open: o.available }))} />
              </div>
            )}
            {owner && m.plan !== 'access' && (
              <div>
                <h2 className="mb-3 text-h2xs text-fg">On their invoice</h2>
                {lines.length > 0 && <ul className="mb-4 divide-y divide-line border-y border-line">{lines.map((l) => <li key={l.id} className="flex justify-between gap-6 py-3 text-[18px]"><span className="min-w-0 break-words text-fg">{l.what}</span><strong className="text-fg">{l.comped ? 'Comped' : l.now !== l.value ? `${usd(l.now)} now (full ${usd(l.value)})` : usd(l.value)}</strong></li>)}</ul>}
                {!lines.some((l) => l.mine) && theirs.length > 0 && <p className="mb-4 border-l-[5px] border-navy pl-4 text-[18px] font-semibold text-fg">{PLANS[m.plan]}: included with their office{theirs.length > 1 ? 's' : ''}, so there’s no separate membership charge.</p>}
                {!lines.some((l) => l.mine) && theirs.length === 0 && <PutOnInvoice key={m.plan} id={m.id} plan={PLANS[m.plan]} price={info.price} day={today()} more={lines.length > 0} staff={m.plan === 'staff'} />}
                {lines.some((l) => !l.comped) && (
                  <form action={payHere} className="mt-6 max-w-[460px] space-y-4 border-t border-line pt-6">
                    <h3 className="text-[21px] font-semibold text-fg">Take their payment here</h3>
                    <p className="text-[18px]">Opens Square on this tablet. They pay now by card, or by bank (ACH) through a Square invoice.</p>
                    {pay === 'done' && <p className="border-l-[5px] border-navy pl-4 text-[18px] font-semibold text-fg">Back from Square. Check Inbox or Money to see the payment came through.</p>}
                    {pay === 'failed' && <p className="border-l-[5px] border-red pl-4 text-[18px] font-semibold text-fg">Square didn’t open. Check that Square is connected, then try again.</p>}
                    {pay === 'amount' && <p className="border-l-[5px] border-red pl-4 text-[18px] font-semibold text-fg">Put in an amount of at least $1.</p>}
                    <input type="hidden" name="id" value={m.id} />
                    <label className="block text-[18px] font-semibold text-fg">For<input name="what" defaultValue={`First month: ${lines.filter((l) => !l.comped).map((l) => l.what).join(', ')}`.slice(0, 120)} className="mt-2 block w-full rounded-xl border-2 border-line px-4 py-3 text-[19px]" /></label>
                    <label className="block text-[18px] font-semibold text-fg">Amount<input name="amount" inputMode="decimal" required defaultValue={String(lines.filter((l) => !l.comped).reduce((t, l) => t + l.now, 0) / 100)} className="mt-2 block w-full rounded-xl border-2 border-line px-4 py-3 text-[19px]" /></label>
                    <div className="flex flex-wrap gap-3"><button type="submit" name="how" value="card" className="inline-flex min-h-[56px] items-center rounded-full bg-red px-7 text-[19px] font-semibold text-white">Pay by card →</button><button type="submit" name="how" value="bank" className="inline-flex min-h-[56px] items-center rounded-full border-2 border-navy px-7 text-[19px] font-semibold text-fg">Pay by bank (ACH) →</button></div>
                  </form>
                )}
                {theirs.length > 0 && (
                  <form action={payHere} className="mt-6 max-w-[460px] space-y-4 border-t border-line pt-6">
                    <h3 className="text-[21px] font-semibold text-fg">Technology fee</h3>
                    <p className="text-[18px]">One time, for the office lock and Google Home. Change the amount if it’s different, then they pay on this tablet.</p>
                    <input type="hidden" name="id" value={m.id} />
                    <input type="hidden" name="what" value="Technology fee: office lock and Google Home" />
                    <label className="block text-[18px] font-semibold text-fg">Amount<input name="amount" inputMode="decimal" required defaultValue="300" className="mt-2 block w-full rounded-xl border-2 border-line px-4 py-3 text-[19px]" /></label>
                    <div className="flex flex-wrap gap-3"><button type="submit" name="how" value="card" className="inline-flex min-h-[56px] items-center rounded-full bg-red px-7 text-[19px] font-semibold text-white">Pay by card →</button><button type="submit" name="how" value="bank" className="inline-flex min-h-[56px] items-center rounded-full border-2 border-navy px-7 text-[19px] font-semibold text-fg">Pay by bank (ACH) →</button></div>
                  </form>
                )}
                {lines.some((l) => !l.comped) && (
                  <div className="mt-6 border-t border-line pt-6">
                    <h3 className="mb-3 text-[21px] font-semibold text-fg">Ease-in pricing</h3>
                    <EaseIn id={m.id} lines={lines.filter((l) => !l.comped).map((l) => ({ id: l.id, what: l.what, value: l.value, since: l.since, steps: steps.filter((x) => x.comp_id === l.id).map((x) => ({ day: x.day, value: x.value })) }))} />
                  </div>
                )}
                {client && <Link href={`/staff/customers/${client}`} className="inline-flex min-h-[48px] items-center text-[17px] font-semibold text-link underline underline-offset-4">Add services or see the invoice</Link>}
              </div>
            )}
            <div><h2 className="mb-2 text-h2xs text-fg">Login</h2>{m.active && <MemberLink id={m.id} />}<form action={setMemberActive}><input type="hidden" name="id" value={m.id} /><input type="hidden" name="active" value={String(!m.active)} /><button type="submit" className="min-h-[48px] text-[17px] font-semibold text-fg underline underline-offset-4">{m.active ? 'Turn off their login' : 'Turn it back on'}</button></form></div>
          </div>
        </div>
        <h2 className="mb-8 mt-20 text-h2sm text-fg">Questions</h2>
        <ProfileForm plan={m.plan} member={m.id} companies={p.companies} answers={p.answers} photo={p.photo} logo={p.logo} action={saveMember} />
      </Section>
    </>
  );
}
