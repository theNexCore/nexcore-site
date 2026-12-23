import Link from 'next/link';
import { Container } from '@/components/Container';
import { logout } from '@/app/staff/actions';
import type { Staff } from '@/lib/staff/auth';

export function Bar({ me }: { me: Staff }) {
  const a = 'inline-flex min-h-[48px] items-center text-[17px] font-semibold text-fg underline-offset-4 hover:underline';
  if (me.role === 'viewer') return <div className="border-b border-line bg-wash"><Container className="flex justify-end py-1"><form action={logout}><button type="submit" className={a}>Sign out {me.name.split(' ')[0]}</button></form></Container></div>;
  return (
    <div className="border-b border-line bg-wash">
      <Container className="flex flex-wrap items-center gap-x-7 py-1">
        <Link href="/staff/inbox" className={a}>Inbox</Link>
        {me.role === 'owner' && <Link href="/staff/money" className={a}>Money</Link>}
        {me.role === 'owner' && <Link href="/staff/billing" className={a}>Billing</Link>}
        {me.role === 'owner' && <Link href="/staff/customers" className={a}>Customers</Link>}
        {me.role === 'owner' && <Link href="/staff/items" className={a}>Items</Link>}
        {me.role === 'owner' && <Link href="/staff/memberships" className={a}>Memberships</Link>}
        {me.role === 'owner' && <Link href="/staff/agreement" className={a}>Agreement</Link>}
        <Link href="/staff/door" className={a}>Front door</Link>
        {me.role === 'owner' && <Link href="/staff/access" className={a}>Door access</Link>}
        <Link href="/staff/rooms" className={a}>Rooms</Link>
        <Link href="/staff/members" className={a}>Members</Link>
        <Link href="/staff/wins" className={a}>Wins</Link>
        <Link href="/staff/events" className={a}>Events</Link>
        <Link href="/staff/offices" className={a}>Offices</Link>
        <Link href="/staff" className={a}>Business ticker</Link>
        {me.role === 'owner' && <Link href="/staff/people" className={a}>Staff logins</Link>}
        <form action={logout} className="sm:ml-auto">
          <button type="submit" className={a}>Sign out {me.name.split(' ')[0]}</button>
        </form>
      </Container>
    </div>
  );
}
