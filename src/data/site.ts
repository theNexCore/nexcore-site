/**
 * Single source of truth for NAP, social, and site-wide constants.
 * Values transcribed from the live site footer (audit/PHASE1.md §2).
 */

export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ?? 'https://www.thenexcore.com'
).replace(/\/$/, '');

/** Build an absolute URL. Canonical, OG, and JSON-LD fields must all be absolute. */
export const abs = (path = '/') => `${SITE_URL}${path.startsWith('/') ? path : `/${path}`}`;

export const site = {
  name: 'NexCore',
  legalName: 'NexCore',
  tagline: 'The Starting Point For It All',
  description:
    'NexCore is a coworking space and business ecosystem in South St. Louis County — offices, event spaces, systems, community, and events built to help businesses grow.',

  address: {
    street: '11820 Tesson Ferry Road',
    city: 'St. Louis',
    region: 'MO',
    postalCode: '63128',
    country: 'US',
  },

  /** Approximate coordinates for 11820 Tesson Ferry Rd, St. Louis MO 63128. */
  geo: { lat: 38.4906, lng: -90.3548 },

  phones: [
    // `label` is shown on /contact; the footer uses `footerName` above the
    // number and the optional `footerNote` below it.
    {
      label: 'NexCore CoWorking',
      footerName: 'NexCore Coworking',
      number: '314.433.9330',
      tel: '+13144339330',
    },
    {
      label: 'NexCore Solutions',
      footerName: 'The NexCore Companies',
      footerNote: '(Business Solutions Division)',
      number: '314.433.9550',
      tel: '+13144339550',
    },
  ],

  // Cloudflare-obfuscated as "[email protected]" in the Weebly source.
  email: 'hello@thenexcore.com',

  directionsUrl: 'https://maps.app.goo.gl/aEBwvNjvnYjM1cgB9',

  hours: [
    { days: 'Members', time: '24 hours a day' },
    { days: 'Mon–Thu', time: '10:00 AM – 6:00 PM' },
    { days: 'Fri', time: '10:00 AM – 5:00 PM' },
    { days: 'Sat', time: '10:00 AM – 1:00 PM' },
  ],

  /** schema.org openingHoursSpecification form. */
  openingHours: [
    { days: ['Monday', 'Tuesday', 'Wednesday', 'Thursday'], opens: '10:00', closes: '18:00' },
    { days: ['Friday'], opens: '10:00', closes: '17:00' },
    { days: ['Saturday'], opens: '10:00', closes: '13:00' },
  ],

  // All profiles consolidated on the "follownexcore" handle.
  // All five verified 2026-08-26. Facebook confirmed manually by Jim —
  // it returns 400 to any non-browser request, so it cannot be checked in CI.
  social: [
    { name: 'Facebook', url: 'https://www.facebook.com/follownexcore' },
    { name: 'Instagram', url: 'https://www.instagram.com/follownexcore' },
    { name: 'LinkedIn', url: 'https://www.linkedin.com/company/follownexcore/' },
    { name: 'X', url: 'https://x.com/follownexcore' },
    { name: 'YouTube', url: 'https://www.youtube.com/@follownexcore' },
    { name: 'TikTok', url: 'https://www.tiktok.com/@follownexcore' },
    { name: 'Nextdoor', url: 'https://nextdoor.com/page/nexcore-st-louis-mo' },
  ],

  /** Square payment links. Coworking only - events ticket via Eventbrite. */
  square: {
    /** Subscriptions. Checkout titles verified 2026-09-21. */
    foundingMember: 'https://square.link/u/jR2mNfri', // "NexCore Founding Member"
    member: 'https://square.link/u/X6dIw89g', // "NexCore Membership"
    virtualMember: 'https://square.link/u/raqoQUgC', // "Virtual Membership"
    dayPass: 'https://square.link/u/ozTP4Yh0',
  },
} as const;

export const formattedAddress = `${site.address.street}, ${site.address.city}, ${site.address.region} ${site.address.postalCode}`;
