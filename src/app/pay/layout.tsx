import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Pay your bill', robots: { index: false, follow: false } };

export default function PayLayout({ children }: { children: React.ReactNode }) {
  return <div className="on-light min-h-[70dvh] bg-page text-body">{children}</div>;
}
