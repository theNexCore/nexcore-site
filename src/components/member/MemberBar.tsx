import Link from 'next/link';
import { Container } from '@/components/Container';

const PAGES = [['/member', 'Home'], ['/member/membership', 'Membership'], ['/member/rooms', 'Rooms'], ['/member/events', 'Events'], ['/member/services', 'Services'], ['/member/wins', 'Wins'], ['/member/profile', 'Profile']] as const;

export function MemberBar({ at }: { at: (typeof PAGES)[number][0] }) {
  return (
    <nav aria-label="Member pages" className="border-b border-line bg-wash">
      <Container className="flex flex-wrap items-center gap-x-[18px] sm:gap-x-7">
        {PAGES.map(([href, name]) => <Link key={href} href={href} aria-current={at === href ? 'page' : undefined} className={`inline-flex min-h-[52px] items-center border-b-[4px] text-[17px] font-semibold text-fg ${at === href ? 'border-red' : 'border-transparent'}`}>{name}</Link>)}
      </Container>
    </nav>
  );
}
