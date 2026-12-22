import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Staff', robots: { index: false, follow: false } };

export default function StaffLayout({ children }: { children: React.ReactNode }) {
  return <div className="on-light min-h-[70dvh] bg-page text-body">{children}</div>;
}
