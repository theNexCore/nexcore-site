/**
 * Partner companies, shown on /family. `what` and `url` come from each
 * company's own site or from this site. A partner with neither yet shows its
 * name only: fill both in before launch.
 */
export interface Partner {
  name: string;
  what?: string;
  url?: string;
  logo?: string;
  /** A technology company NexCore partners with, not one of our own. */
  tech?: true;
}

export const partners: Partner[] = [
  {
    name: 'BusinessGPS',
    what: 'Weekly chapters where business owners build real relationships. One seat per industry, and visiting is always free.',
    url: 'https://www.ourbizgps.com',
    logo: '/events/series/businessgps.jpg',
  },
  {
    name: 'The South County Chamber',
    what: 'A social enterprise dedicated to the betterment of South County and raising the standard for all businesses.',
    url: 'https://thesocochamber.org',
    logo: '/img/main-logo-1.png',
  },
  {
    name: 'Four Scopes',
    what: 'Electrical, home automation, handyman services, property repairs and cleaning for the St. Louis metro area.',
    url: 'https://fourscopes.com/',
    logo: '/members/four-scopes-logo.png',
  },
  {
    name: 'ReVitalize',
    what: 'Investing in the people and places of St. Louis that others overlooked. Returning in 2027, reimagined.',
  },
  {
    name: 'The Jim and Larry Team',
    what: 'The stories, lessons and what’s next from Jim Shelvy and Larry.',
    url: 'https://www.thejimandlarryteam.com',
  },
  {
    name: 'It’s My Assistant',
    what: 'Support teams and AI with a human touch: phone answering, bookkeeping, websites, CRM support and automation for small businesses.',
    url: 'https://www.itsmyassistant.com',
  },
  { name: 'The Eulerian Circle' },
  { name: 'VitalaSEA' },
  { name: 'Etched Impact' },
  { name: 'Absolute Royal Treatment' },
  { name: 'AT&T', what: 'Internet, phone and wireless.', url: 'https://www.att.com', logo: '/partners/att.svg', tech: true },
  { name: 'GoTo', what: 'Business phones, texting and meetings.', url: 'https://www.goto.com', tech: true },
  { name: 'Asana', what: 'Project management for your whole team.', url: 'https://asana.com', logo: '/partners/asana.svg', tech: true },
  { name: 'Square', what: 'Payments, invoices and checkout.', url: 'https://squareup.com', logo: '/partners/square.svg', tech: true },
];

/** Members Jim named who have no directory profile yet. Move each to members.ts with its details. */
export const moreMembers: string[] = [];
