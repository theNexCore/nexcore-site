/**
 * Member types and display helpers.
 *
 * Client-safe by construction: this module must never import the member data,
 * the image manifest, or anything that touches `Buffer`. The
 * directory's card, modal and detail components are client components and
 * import from here, so anything added to this file ships to the browser.
 *
 * Everything that reads @/data/members lives in members-server.ts, which is marked
 * `server-only` so raw member emails can never be pulled into a client
 * bundle by an accidental import.
 */

import type { TierId } from '@/data/member-tiers';

/** The social networks the directory renders, in display order. */
export const SOCIAL_KEYS = ['instagram', 'tiktok', 'youtube', 'facebook', 'x', 'linkedin'] as const;
export type SocialKey = (typeof SOCIAL_KEYS)[number];

/** A local image from public/members/, measured by scripts/images.ts. */
export interface MemberImage {
  /** Site-absolute path, e.g. "/members/acme-co-logo.png". */
  src: string;
  width: number;
  height: number;
}

/**
 * One contact block. The data gives the company and the person each their
 * own, so both are rendered separately and a member can publish either, both,
 * or neither.
 *
 * `emailToken` rather than an address, for the same reason as everywhere else:
 * the raw address must not reach the DOM. See encodeEmail in members-server.
 */
export interface ContactBlock {
  /** Company only; the person block has no address of its own. */
  address: string;
  /** Display form, exactly as the data has it. */
  phone: string;
  /** E.164 form for tel:, e.g. "+13144339330". Null when unparseable. */
  phoneTel: string | null;
  emailToken: string | null;
  website: string | null;
  /** Website host, for display: "acme.com". */
  websiteLabel: string | null;
  socials: Partial<Record<SocialKey, string>>;
}

/** True when a block has anything worth rendering. */
export function hasContact(c: ContactBlock): boolean {
  return Boolean(
    c.address || c.phone || c.emailToken || c.website || Object.keys(c.socials).length,
  );
}

/**
 * A member as the site renders it.
 *
 * NOTE the absence of an `email` field. The raw address never enters this
 * type, so it cannot reach the DOM by accident — `emailToken` is what crosses
 * to the client, and MemberEmail assembles the mailto from it on click. See
 * `encodeEmail` in members-server.ts.
 */
export interface NexMember {
  slug: string;
  business: string;
  firstName: string;
  lastName: string;
  /** "Jane Doe", or "" when the data has neither name. */
  contactName: string;
  /** The person's role, e.g. "Owner". */
  title: string;

  tier: TierId;
  /** Raw `since` value from the data, e.g. "2019" or "2019-04-12". */
  since: string;
  /** Four-digit year pulled out of `since`, or null when unparseable. */
  sinceYear: number | null;

  logo: MemberImage | null;
  photo: MemberImage | null;

  categories: string[];

  /** The business's own contact details. */
  company: ContactBlock;
  /** The named person's details. Often empty — render only when hasContact(). */
  contact: ContactBlock;

  desc: string;
  /** Free text, shown on the detail card only. */
  funFact: string;

  /** Ordering weight. Higher sorts first within a tier. */
  weight: number;

  /**
   * Name the directory files this member under: the person's surname, so
   * Taylor Miller files under M. Falls back to the business name (leading
   * article stripped) when no person is published. Both the A-Z strip and the
   * alphabetical sort read this, so the two can never disagree about where a
   * member belongs. Not shown anywhere — only its first letter is.
   */
  sortName: string;

  /** First character of `sortName`, uppercased; "#" for non-letters. */
  letter: string;
}

/** "Member since 2019", or "Member" when the data has no usable date. */
export function memberSince(m: NexMember): string {
  if (m.tier === 'Team') return 'On the NexCore team';
  return m.sinceYear ? `Member since ${m.sinceYear}` : 'Member';
}
