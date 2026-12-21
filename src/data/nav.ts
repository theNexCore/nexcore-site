/** Navigation, 2027. One source for the header, the phone menu and the footer. */

export interface NavChild {
  label: string;
  href: string;
}

export interface NavItem {
  label: string;
  href: string;
  children?: NavChild[];
}

export const mainNav: NavItem[] = [
  {
    label: 'Technology & Business Services',
    href: '/services',
    children: [
      { label: 'Web & Digital', href: '/services#web-digital' },
      { label: 'AI & Automation', href: '/services#ai-automation' },
      { label: 'Business Support', href: '/services#business-support' },
      { label: 'Virtual Solutions', href: '/services#virtual-solutions' },
      { label: 'Launch & Growth', href: '/services#launch-growth' },
    ],
  },
  {
    label: 'Coworking & Spaces',
    href: '/coworking',
    children: [
      { label: 'Memberships & Passes', href: '/coworking/memberships' },
      { label: 'Spaces & Availability', href: '/coworking/offices' },
      { label: 'Meeting Rooms & Studio', href: '/coworking/rooms' },
      { label: 'Event Space', href: '/coworking/spaces/event-center' },
    ],
  },
  {
    label: 'NexCore Family',
    href: '/family',
    children: [
      { label: 'Member Directory', href: '/members' },
      { label: 'Partner Companies', href: '/family#partners' },
    ],
  },
  {
    label: 'Events',
    href: '/events',
    children: [
      { label: 'Upcoming Events', href: '/events' },
      { label: 'Calendar', href: '/events/calendar' },
      { label: 'Photo Gallery', href: '/events/gallery' },
    ],
  },
  {
    label: 'Impact',
    href: '/impact',
    children: [
      { label: 'Bragging Rights', href: '/impact/bragging-rights' },
      { label: 'In the News', href: '/impact/in-the-news' },
    ],
  },
  {
    label: 'About',
    href: '/about',
    children: [
      { label: 'What Is NexCore', href: '/about' },
      { label: 'Why It Exists', href: '/about/why-it-exists' },
      { label: 'Founder Letter', href: '/about/founder-letter' },
      { label: 'Our Philosophy', href: '/about/philosophy' },
      { label: 'History', href: '/about/history' },
      { label: 'Contact', href: '/contact' },
    ],
  },
];

export const visitCta: NavChild = { label: 'Come Visit NexCore', href: '/visit' };
