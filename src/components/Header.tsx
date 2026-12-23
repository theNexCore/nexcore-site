'use client';

import { useEffect, useRef, useState } from 'react';
import { Mail, MapPin, Phone } from 'lucide-react';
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

/** Call, email and directions, as icons. */
function Reach({ className, item }: { className?: string; item: string }) {
  const it = cn('inline-flex items-center justify-center rounded-full', item);
  return (
    <div className={cn('flex shrink-0 items-center', className)}>
      <a href={`tel:${site.phones[0].tel}`} aria-label={`Call ${site.phones[0].number}`} title="Call" className={it}><Phone size={20} strokeWidth={2.2} aria-hidden="true" /></a>
      <a href={`mailto:${site.email}`} aria-label={`Email ${site.email}`} title="Email" className={it}><Mail size={21} strokeWidth={2.2} aria-hidden="true" /></a>
      <a href={site.directionsUrl} target="_blank" rel="noopener noreferrer" aria-label="Get directions" title="Directions" className={it}><MapPin size={21} strokeWidth={2.2} aria-hidden="true" /></a>
    </div>
  );
}

/** A navy strip, then one slim row. When the strip scrolls away, the logo shrinks to its C and O and the call, email and directions icons move into the row. */
export function Header() {
  const [open, setOpen] = useState(false);
  const [group, setGroup] = useState<string | null>(null);
  const pathname = usePathname();
  const strip = useRef<HTMLDivElement>(null);
  const [small, setSmall] = useState(false);

  useEffect(() => {
    if (!strip.current) return;
    const o = new IntersectionObserver(([e]) => setSmall(!e!.isIntersecting));
    o.observe(strip.current);
    return () => o.disconnect();
  }, []);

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

  /** The slim row: once the big logo is gone, or while the phone menu is open. */
  const bar = small || open;
  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  return (
    <>
    <div ref={strip}>
    <div className="on-navy border-b border-line bg-page">
      <div className="mx-auto flex w-full max-w-[1320px] items-center justify-between px-3 sm:px-5 lg:px-7">
        <SocialLinks itemClassName="h-11 w-[27px] min-[350px]:w-[29px] min-[380px]:w-8 sm:w-11 hover:bg-wash" />
        <div className="flex items-center">
          <a href={`tel:${site.phones[0].tel}`} className="hidden min-h-[44px] items-center whitespace-nowrap px-2 text-[16px] font-semibold text-fg md:inline-flex">{site.phones[0].number}</a>
          <Reach item="h-11 w-7 text-fg hover:bg-wash min-[350px]:w-9 sm:w-11" />
        </div>
      </div>
    </div>
    {/* Big logo up top (Jim, December 22, 2026). On phones and tablets the row under it stays away until the logo has scrolled off. */}
    <div className="border-b border-line bg-white nav:border-0">
      {/* Logo in the middle (Jim, December 23, 2026). The sides are equal, so it stays there whatever is in them. */}
      <div className="mx-auto grid w-full max-w-[1320px] grid-cols-[56px_1fr_56px] items-center px-2 py-4 sm:grid-cols-[1fr_auto_1fr] sm:px-6 lg:px-8 nav:pb-1 nav:pt-5">
        <div><ButtonLink href={visitCta.href} variant="red" className="hidden whitespace-nowrap sm:inline-flex nav:hidden">Come Visit NexCore</ButtonLink></div>
        <Link href="/" aria-label="NexCore home" className="justify-self-center"><Image src="/logo/nexcore-wordmark-alt.svg" alt="NexCore: The Starting Point For It All" width={10517} height={3307} priority className="h-auto w-[min(68vw,305px)]" /></Link>
        <button type="button" onClick={() => setOpen(true)} aria-expanded={open} aria-controls="mobile-menu" aria-label="Open menu" className="inline-flex h-14 w-14 shrink-0 items-center justify-center justify-self-end rounded-full text-navy nav:hidden">
          <svg width="34" height="34" viewBox="0 0 26 26" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M4 7h18M4 13h18M4 19h18" /></svg>
        </button>
      </div>
    </div>
    </div>
    <header className={cn('inset-x-0 top-0 z-50 w-full border-b border-line bg-white nav:sticky nav:block', bar ? 'fixed' : 'hidden')}>
      <div className="mx-auto flex h-[72px] w-full max-w-[1320px] items-center gap-2 px-3 min-[360px]:gap-3 min-[360px]:px-4 sm:px-6 nav:h-[64px] lg:px-8">
        {bar && <Link href="/" aria-label="NexCore home" className="shrink-0"><Image src="/logo/nexcore-co.svg" alt="" width={526} height={462} className="h-[40px] w-auto sm:h-[44px]" /></Link>}

        <nav aria-label="Main" className={cn('hidden items-center nav:flex', bar ? 'ml-auto' : '-mx-2 flex-1 justify-between')}>
          {mainNav.map((item, n) => (
            <div key={item.href} className="group relative">
              <Link
                href={item.href}
                className={cn(
                  'inline-flex min-h-[48px] items-center gap-1.5 whitespace-nowrap text-navy font-semibold',
                  bar ? 'px-[7px] text-[16px]' : 'px-2 text-[16px] min-[1440px]:text-[17px]',
                )}
              >
                <span
                  className={cn(
                    'border-b-2 py-1',
                    isActive(item.href) ? 'border-red' : 'border-transparent group-hover:border-red',
                  )}
                >
                  {item.label}
                </span>
                {item.children && <Chevron className="text-soft" />}
              </Link>
              {item.children && (
                <div className={cn('invisible absolute top-full z-10 min-w-[236px] rounded-card border border-line bg-white p-2 opacity-0 shadow-xl transition-opacity duration-150 group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100', n > mainNav.length - 3 ? 'right-0' : 'left-0')}>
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

        {bar && <Reach className="ml-auto nav:ml-1" item="h-11 w-8 text-navy hover:bg-wash min-[350px]:w-9 min-[400px]:w-10 max-[374px]:last:hidden" />}
        <ButtonLink
          href={visitCta.href}
          variant="red"
          size="sm"
          className={cn('shrink-0 whitespace-nowrap', bar ? 'nav:ml-2' : 'nav:ml-5')}
        >
          Come Visit{!bar && ' NexCore'}
        </ButtonLink>

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-controls="mobile-menu"
          aria-label={open ? 'Close menu' : 'Open menu'}
          className={cn('inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-navy nav:hidden')}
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
          className="h-[calc(100dvh-73px)] overflow-y-auto border-t border-line bg-white px-5 pb-10 nav:hidden"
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
