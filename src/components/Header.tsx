'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { mainNav, visitCta } from '@/data/nav';
import { site } from '@/data/site';
import { cn } from '@/lib/cn';
import { ButtonLink } from './Button';
import { PhoneIcon } from './Icons';
import { SocialLinks } from './SocialLinks';

const Chevron = ({ className }: { className?: string }) => (
  <svg width="11" height="7" viewBox="0 0 10 6" aria-hidden="true" className={className}>
    <path d="M1 1l4 4 4-4" stroke="currentColor" strokeWidth="1.6" fill="none" />
  </svg>
);

/** A navy strip with the social links, then one slim row. The strip scrolls away; the row stays. */
export function Header() {
  const [open, setOpen] = useState(false);
  const [group, setGroup] = useState<string | null>(null);
  const pathname = usePathname();

  useEffect(() => {
    setOpen(false);
    setGroup(null);
  }, [pathname]);

  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [open]);

  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  return (
    <>
    <div className="on-navy border-b border-line bg-page">
      <div className="mx-auto flex w-full max-w-wide items-center justify-between px-3 sm:px-5 lg:px-7">
        <SocialLinks itemClassName="h-11 w-8 min-[360px]:w-9 sm:w-11 hover:bg-wash" />
        <a href={`tel:${site.phones[0].tel}`} className="inline-flex min-h-[44px] items-center gap-2 whitespace-nowrap px-2 text-[16px] font-semibold text-fg">
          <PhoneIcon />
          <span className="sm:hidden">Call</span>
          <span className="hidden sm:inline">{site.phones[0].number}</span>
        </a>
      </div>
    </div>
    <header className="sticky top-0 z-50 w-full border-b border-line bg-white">
      <div className="mx-auto flex h-16 w-full max-w-wide items-center gap-2 px-3 min-[360px]:gap-3 min-[360px]:px-4 sm:px-6 nav:h-[76px] lg:px-8">
        <Link href="/" aria-label="NexCore home" className="shrink-0">
          <Image
            src="/logo/nexcore-wordmark-alt.svg"
            alt="NexCore — The Starting Point For It All"
            width={10517}
            height={3307}
            priority
            className="h-[34px] w-auto min-[360px]:h-[38px] sm:h-[44px]"
          />
        </Link>

        <nav aria-label="Main" className="ml-auto hidden items-center nav:flex">
          {mainNav.map((item) => (
            <div key={item.href} className="group relative">
              <Link
                href={item.href}
                className={cn(
                  'inline-flex min-h-[48px] items-center gap-1.5 whitespace-nowrap px-2.5 text-[16px] font-medium',
                  isActive(item.href) ? 'text-navy' : 'text-body hover:text-navy',
                )}
              >
                <span
                  className={cn(
                    'border-b-2 py-1',
                    isActive(item.href) ? 'border-red' : 'border-transparent',
                  )}
                >
                  {item.label}
                </span>
                {item.children && <Chevron className="text-soft" />}
              </Link>
              {item.children && (
                <div className="invisible absolute left-0 top-full z-10 min-w-[236px] rounded-card border border-line bg-white p-2 opacity-0 shadow-xl transition-opacity duration-150 group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100">
                  {item.children.map((c) => (
                    <Link
                      key={c.href}
                      href={c.href}
                      className="flex min-h-[44px] items-center rounded-lg px-3 text-[16px] text-body hover:bg-wash hover:text-navy"
                    >
                      {c.label}
                    </Link>
                  ))}
                </div>
              )}
            </div>
          ))}
        </nav>

        <ButtonLink
          href={visitCta.href}
          variant="red"
          size="sm"
          className="ml-auto shrink-0 whitespace-nowrap nav:ml-2"
        >
          Come Visit<span className="hidden sm:inline"> NexCore</span>
        </ButtonLink>

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-controls="mobile-menu"
          aria-label={open ? 'Close menu' : 'Open menu'}
          className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-navy nav:hidden"
        >
          <svg width="26" height="26" viewBox="0 0 26 26" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
            {open ? <path d="M6 6l14 14M20 6L6 20" /> : <path d="M4 7h18M4 13h18M4 19h18" />}
          </svg>
        </button>
      </div>

      {open && (
        <nav
          id="mobile-menu"
          aria-label="Mobile"
          className="h-[calc(100dvh-109px)] overflow-y-auto border-t border-line bg-white px-5 pb-10 nav:hidden"
        >
          {mainNav.map((item) => {
            if (!item.children) {
              return (
                <Link key={item.href} href={item.href} className="flex min-h-[60px] items-center border-b border-line py-3 font-sora text-[19px] font-semibold text-navy">
                  {item.label}
                </Link>
              );
            }
            const on = group === item.href;
            return (
              <div key={item.href} className="border-b border-line">
                <button
                  type="button"
                  aria-expanded={on}
                  onClick={() => setGroup(on ? null : item.href)}
                  className="flex min-h-[60px] w-full items-center justify-between gap-4 py-3 text-left font-sora text-[19px] font-semibold text-navy"
                >
                  {item.label}
                  <Chevron className={cn('shrink-0 transition-transform', on && 'rotate-180')} />
                </button>
                {on && (
                  <div className="pb-4 pl-3">
                    {item.children?.every((c) => c.href !== item.href) && (
                      <Link href={item.href} className="flex min-h-[48px] items-center text-[17px] font-semibold text-link">
                        See everything
                      </Link>
                    )}
                    {item.children?.map((c) => (
                      <Link
                        key={c.href}
                        href={c.href}
                        onClick={() => setOpen(false)}
                        className="flex min-h-[48px] items-center text-[17px] text-body"
                      >
                        {c.label}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
          <ButtonLink href={visitCta.href} variant="red" size="lg" className="mt-7 w-full">
            {visitCta.label}
          </ButtonLink>
          <a
            href={`tel:${site.phones[0].tel}`}
            className="mt-3 flex min-h-[54px] items-center justify-center gap-2 rounded-pill border-2 border-navy text-[17px] font-semibold text-navy"
          >
            <PhoneIcon /> Call {site.phones[0].number}
          </a>
        </nav>
      )}
    </header>
    </>
  );
}
