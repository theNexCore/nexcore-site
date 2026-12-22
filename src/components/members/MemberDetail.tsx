import Link from 'next/link';
import { MemberFace, MemberLogo } from './MemberArt';
import { MemberEmail } from './MemberEmail';
import { socialIcons, GlobeIcon, PhoneIcon, MapPinIcon } from '@/components/Icons';
import { tierConfig } from '@/data/member-tiers';
import {
  SOCIAL_KEYS,
  hasContact,
  memberSince,
  type ContactBlock,
  type NexMember,
  type SocialKey,
} from '@/lib/members';
import { eventDateParts, type HostedEvent } from '@/lib/events';
import { cn } from '@/lib/cn';

/**
 * The member detail card.
 *
 * Rendered in two places and identical in both, per the brief: inside the
 * directory modal, and as the body of /members/[slug] for sharing. The only
 * difference is the heading level and the permalink, which the modal shows and
 * the page does not need.
 *
 * The data gives the business and the named person separate contact blocks,
 * so both are rendered separately. A member who only publishes company details
 * simply gets one block — nothing is invented to fill the other.
 */

/** Display names, which double as the keys into `socialIcons`. */
const SOCIAL_LABELS: Record<SocialKey, string> = {
  instagram: 'Instagram',
  tiktok: 'TikTok',
  youtube: 'YouTube',
  facebook: 'Facebook',
  x: 'X',
  linkedin: 'LinkedIn',
};

function Socials({ block, owner }: { block: ContactBlock; owner: string }) {
  // Blank socials are dropped during normalisation, so anything still here has
  // a real URL. SOCIAL_KEYS fixes the display order.
  const keys = SOCIAL_KEYS.filter((k) => block.socials[k]);
  if (!keys.length) return null;

  return (
    <ul className="mt-5 flex flex-wrap gap-2.5">
      {keys.map((key) => {
        const label = SOCIAL_LABELS[key];
        const Icon = socialIcons[label];
        return (
          <li key={key}>
            <a
              href={block.socials[key]}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`${owner} on ${label}`}
              className="flex h-10 w-10 items-center justify-center rounded-full border border-line text-soft transition-colors hover:border-fg hover:text-link"
            >
              {Icon ? <Icon /> : <span aria-hidden="true">{label.charAt(0)}</span>}
            </a>
          </li>
        );
      })}
    </ul>
  );
}

function ContactDetails({
  block,
  owner,
  emailLabel,
}: {
  block: ContactBlock;
  owner: string;
  emailLabel: string;
}) {
  return (
    <>
      <div className="space-y-3.5">
        {block.address && (
          <p className="flex items-start gap-2.5 font-inter text-[16px] leading-relaxed text-body">
            <span className="mt-1 shrink-0 text-soft">
              <MapPinIcon />
            </span>
            <span>{block.address}</span>
          </p>
        )}

        {block.phoneTel ? (
          <a
            href={`tel:${block.phoneTel}`}
            className="inline-flex items-center gap-2.5 font-inter text-[16px] text-body hover:text-link"
          >
            <PhoneIcon />
            {block.phone}
          </a>
        ) : (
          block.phone && (
            <p className="flex items-center gap-2.5 font-inter text-[16px] text-body">
              <PhoneIcon />
              {block.phone}
            </p>
          )
        )}

        {block.website && (
          <div>
            <a
              href={block.website}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2.5 font-inter text-[16px] text-link hover:text-fg"
            >
              <GlobeIcon />
              {block.websiteLabel}
            </a>
          </div>
        )}

        {/* Address is assembled on click — never present in the markup. */}
        {block.emailToken && <MemberEmail token={block.emailToken} label={emailLabel} />}
      </div>

      <Socials block={block} owner={owner} />
    </>
  );
}

export function MemberDetail({
  member,
  as = 'page',
  titleId,
  hosting = [],
}: {
  member: NexMember;
  /** 'modal' adds the permalink and uses an h2; 'page' uses an h1. */
  as?: 'modal' | 'page';
  titleId?: string;
  /**
   * Upcoming events the member leads. Modal only: the member page shows them
   * as full event cards in a section of its own.
   */
  hosting?: HostedEvent[];
}) {
  const tier = tierConfig(member.tier);
  const Heading = as === 'modal' ? 'h2' : 'h1';

  const paragraphs = member.desc
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean);

  const personName = member.contactName || 'Contact';
  const showPerson = hasContact(member.contact);

  return (
    <div className="grid gap-8 md:grid-cols-[240px_1fr] md:gap-10">
      {/* Photo + logo rail */}
      <div className="space-y-5">
        <MemberFace
          src={member.photo}
          logo={member.logo}
          business={member.business}
          person={member.contactName}
          priority={as === 'page'}
          sizes="(max-width: 768px) 100vw, 240px"
          className="aspect-square w-full"
        />

        {/* Without a photo the face above already falls back to the logo. */}
        {member.logo && member.photo && (
          <div className="flex h-[110px] items-center">
            <MemberLogo
              src={member.logo}
              business={member.business}
              sizes="240px"
              className="h-full"
            />
          </div>
        )}
      </div>

      {/* Body */}
      <div className="min-w-0">
        <p className="flex items-center gap-2 font-inter text-[16px] text-soft">
          <span aria-hidden="true" className={cn('h-2 w-2 rounded-full', tier.chip)} />
          {member.tier === "Team" ? tier.label : `${tier.label} · ${memberSince(member)}`}
        </p>

        <Heading
          id={titleId}
          className="mt-3 text-balance font-sora text-h2xs font-semibold text-fg"
        >
          {member.contactName || member.business}
        </Heading>

        {member.contactName && (
          <p className="mt-2 font-inter text-[19px] text-body">
            {member.business}
            {member.title && <span className="text-soft"> · {member.title}</span>}
          </p>
        )}

        {member.categories.length > 0 && (
          <ul className="mt-5 flex flex-wrap gap-2">
            {member.categories.map((c) => (
              <li
                key={c}
                className="rounded-pill border border-line px-3 py-1 font-inter text-[16px] text-soft"
              >
                {c}
              </li>
            ))}
          </ul>
        )}

        {paragraphs.length > 0 && (
          <div className="prose-nex mt-7 text-[16px]">
            {paragraphs.map((p, i) => (
              <p key={i}>{p}</p>
            ))}
          </div>
        )}

        {as === 'modal' && hosting.length > 0 && (
          <div className="mt-7">
            <p className="font-inter text-[16px] font-semibold tracking-[0.12em] text-soft">
              HOSTING AT NEXCORE
            </p>
            <ul className="mt-2 space-y-1.5">
              {hosting.slice(0, 3).map((e) => {
                const d = eventDateParts(e.startTS);
                return (
                  <li key={e.slug} className="font-inter text-[16px]">
                    <Link href={`/events/${e.slug}`} className="text-link hover:text-fg">
                      {e.title}
                    </Link>
                    <span className="text-soft">
                      {' '}
                      · {d.month} {d.day}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        {member.funFact && (
          <div className="mt-7 rounded-card border border-fg/25 bg-fg/[0.06] p-5">
            <p className="font-inter text-[16px] font-semibold tracking-[0.12em] text-link">
              FUN FACT
            </p>
            <p className="mt-2 font-inter text-[16px] leading-relaxed text-body">
              {member.funFact}
            </p>
          </div>
        )}

        {/* Company */}
        <div className="mt-8 border-t border-line pt-7">
          <h3 className="mb-4 font-inter text-[16px] font-semibold tracking-[0.08em] text-soft">
            {member.business}
          </h3>
          <ContactDetails
            block={member.company}
            owner={member.business}
            emailLabel={`Email ${member.business}`}
          />
        </div>

        {/* The named person, when they publish their own details */}
        {showPerson && (
          <div className="mt-8 border-t border-line pt-7">
            <h3 className="mb-4 font-inter text-[16px] font-semibold tracking-[0.08em] text-soft">
              {personName}
              {member.title && ` · ${member.title}`}
            </h3>
            <ContactDetails
              block={member.contact}
              owner={personName}
              emailLabel={`Email ${personName}`}
            />
          </div>
        )}

        {as === 'modal' && (
          <p className="mt-8 border-t border-line pt-6 font-inter text-[16px] text-soft">
            <Link href={`/members/${member.slug}`} className="text-link hover:text-fg">
              Open this member&rsquo;s page →
            </Link>{' '}
            to share a direct link.
          </p>
        )}
      </div>
    </div>
  );
}
