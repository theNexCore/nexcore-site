import Link from 'next/link';
import Image from 'next/image';
import { site } from '@/data/site';
import { mainNav } from '@/data/nav';
import { socialIcons } from './Icons';
import { ButtonLink } from './Button';

export function Footer() {
  return (
    <footer className="on-navy bg-page text-body">
      <div className="mx-auto w-full max-w-wide px-5 py-14 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-8 border-b border-line pb-12 md:flex-row md:items-center md:justify-between">
          <div className="inline-block self-start rounded-card bg-white px-6 py-4">
            <Image
              src="/logo/nexcore-wordmark-alt.svg"
              alt="NexCore — The Starting Point For It All"
              width={10517}
              height={3307}
              className="h-[60px] w-auto"
            />
          </div>
          <div className="flex flex-col gap-3 sm:flex-row">
            <ButtonLink href="/visit" variant="red" size="lg">
              Come Visit NexCore
            </ButtonLink>
            <ButtonLink href="/contact" variant="ghost" size="lg">
              Contact us
            </ButtonLink>
          </div>
        </div>

        <div className="grid gap-10 pt-12 sm:grid-cols-2 lg:grid-cols-4">
          <div className="text-[16px]">
            <h2 className="mb-4 text-[18px] text-fg">Visit</h2>
            <address className="not-italic leading-relaxed">
              {site.address.street}
              <br />
              {site.address.city}, {site.address.region} {site.address.postalCode}
            </address>
            <a
              href={site.directionsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] items-center font-semibold text-link hover:text-fg"
            >
              Get directions
            </a>
            <dl className="mt-1 space-y-1">
              {site.hours.map((h) => (
                <div key={h.days} className="flex gap-2">
                  <dt className="w-[68px] shrink-0">{h.days}</dt>
                  <dd>{h.time}</dd>
                </div>
              ))}
            </dl>
            <ul className="mt-5">
              {site.phones.map((p) => (
                <li key={p.tel} className="mb-2">
                  {p.footerName}
                  <a href={`tel:${p.tel}`} className="flex min-h-[40px] items-center font-semibold text-fg">
                    {p.number}
                  </a>
                </li>
              ))}
              <li>
                <a href={`mailto:${site.email}`} className="inline-flex min-h-[40px] items-center text-fg">
                  {site.email}
                </a>
              </li>
            </ul>
          </div>

          {[mainNav.slice(0, 2), mainNav.slice(2, 5), mainNav.slice(5)].map((col, i) => (
            <div key={i} className="space-y-8">
              {col.map((g) => (
                <div key={g.href}>
                  <h2 className="mb-2 text-[18px] text-fg">
                    <Link href={g.href}>{g.label}</Link>
                  </h2>
                  <ul>
                    {g.children?.map((c) => (
                      <li key={c.href}>
                        <Link href={c.href} className="inline-flex min-h-[40px] items-center text-[16px] hover:text-fg">
                          {c.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
              {i === 2 && (
                <ul className="flex flex-wrap gap-2" aria-label="Follow NexCore">
                  {site.social.map((s) => {
                    const Icon = socialIcons[s.name];
                    return (
                      <li key={s.url}>
                        <a
                          href={s.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`NexCore on ${s.name}`}
                          className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-wash text-fg"
                        >
                          {Icon ? <Icon /> : s.name}
                        </a>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          ))}
        </div>

        <p className="mt-12 border-t border-line pt-8 text-[16px] leading-relaxed">
          © {new Date().getFullYear()} NexCore. All content and images are protected by copyright.{' '}
          {[
            ['Terms of Use', '/terms'],
            ['Privacy Policy', '/privacy'],
            ['SMS Terms', '/sms-terms'],
          ].map(([l, h]) => (
            <Link key={h} href={h} className="mr-4 inline-flex min-h-[40px] items-center underline underline-offset-4 hover:text-fg">
              {l}
            </Link>
          ))}
        </p>
      </div>
    </footer>
  );
}
