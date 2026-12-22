import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Members',
  robots: { index: false, follow: false },
  manifest: '/member.webmanifest',
  appleWebApp: { capable: true, title: 'NexCore', statusBarStyle: 'default' },
};

export default function MemberLayout({ children }: { children: React.ReactNode }) {
  return <div className="on-light min-h-[70dvh] bg-page text-body">{children}</div>;
}
