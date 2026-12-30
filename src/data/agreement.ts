import type { PlanId } from '@/lib/rooms';

/**
 * The membership agreement (Jim, December 22, 2026). Written from his 18-page
 * Version 1.0 (July 27, 2026), his rewrite brief and what he said that evening:
 * no fluff, a real document that keeps the look of the first one, the questions
 * at the end with initials, arbitration in Missouri, and how to use the back office.
 *
 * Changing anything here does nothing until an owner approves it at
 * /staff/agreement. What a member signs is copied onto their record, so an old
 * signed one never changes. Change VERSION whenever the words change.
 */
export const VERSION = '2.2';

export interface Point { /** Short heading. */ h?: string; t: string; /** Icon, from components/agreement/Doc.tsx. */ i?: string }
export interface Part {
  id: string; title: string; lead?: string; points: Point[];
  /** Who and what this one is for, on the member's own page. */
  facts?: { k: string; v: string }[];
  /** They put their initials on this page before the next one opens. */
  initial?: boolean;
  /** Each point gets its own initials. */
  each?: boolean;
  /** Two columns. */
  cols?: boolean;
  /** The navy band at the bottom of the page. */
  band?: { h: string; t: string };
  /** Only for these memberships. */
  plans?: PlanId[];
}

/** Everyone who pays for a membership. */
const PAYING: PlanId[] = ['virtual', 'nexcore', 'founding', 'nonprofit', 'office', 'addon', 'elevate', 'ignite', 'staff'];

/** The member's own page, with their level and price, goes in front of these. */
export const PARTS: Part[] = [
  {
    id: 'rules', title: "House Rules", lead: "Treat this place with respect. We’ll treat you with respect.", cols: true,
    points: [
      { h: "Respect people", t: "Members, guests and staff. No harassment, discrimination or threats. Everyone is welcome here.", i: 'Users' },
      { h: "Let people work", t: "Don’t do anything that keeps other people from working.", i: 'Laptop' },
      { h: "Clean up after yourself", t: "If something’s broken, tell us.", i: 'Sparkles' },
      { h: "Keep it legal", t: "Use the rooms, equipment and internet for legal business.", i: 'Scale' },
      { h: "Keep it private", t: "Don’t share anyone’s personal or business information without their permission.", i: 'Lock' },
      { h: "Guests check in", t: "Do not open the door for any guests. They come in the front and check in.", i: 'DoorClosed' },
      { h: "Your access is yours", t: "Don’t share your card, code or phone, or give anyone unrestricted access to the building.", i: 'KeyRound' },
      { h: "Break the rules", t: "We can suspend or end your membership.", i: 'TriangleAlert' },
    ],
    band: { h: "Membership is a privilege.", t: "Don’t abuse it, or you won’t have it." },
  },
  {
    id: 'talk', title: "Speak Up", lead: "Talk to us. We’re here.",
    points: [
      { h: "Something’s wrong?", t: "Tell us. We can’t fix what we don’t know about.", i: 'Megaphone' },
      { h: "Problem with a person?", t: "Talk to them first. If that doesn’t fix it, come to us.", i: 'MessageCircle' },
      { h: "Come to member events", t: "They’re on the calendar in your back office.", i: 'CalendarDays' },
      { h: "Introduce yourself", t: "The person sitting next to you might become your next client, partner or investor.", i: 'Handshake' },
    ],
    band: { h: "Show up.", t: "The best way to get value from NexCore is to participate." },
  },
  {
    id: 'backoffice', title: "Your Back Office", lead: "Go to thenexcore.com and tap “Member sign in” at the bottom of any page. You can add it to your phone’s home screen.", cols: true,
    points: [
      { h: "Home", t: "Your bookings, and the free room time you have left.", i: 'House' },
      { h: "Membership", t: "What you get, your services, your invoice, and your copy of this agreement.", i: 'BadgeCheck' },
      { h: "Rooms", t: "Book a room any time, day or night.", i: 'DoorOpen' },
      { h: "Events", t: "What’s coming up at NexCore.", i: 'CalendarDays' },
      { h: "Services", t: "Ask us for something you need.", i: 'Wrench' },
      { h: "Wins", t: "Tell us your good news and we’ll share it.", i: 'Trophy' },
      { h: "Profile", t: "Keep your photo, logo and contact details current.", i: 'UserRound' },
      { h: "Updates", t: "The newest version of this agreement is always here. We’ll email you too.", i: 'Bell' },
    ],
  },
  {
    id: 'money', title: "Paying", plans: PAYING, initial: true,
    points: [
      { h: "When it’s due", t: "Payment is due before each month starts.", i: 'CalendarDays' },
      { h: "Late payment", t: "If a payment is late, your access to the building will be suspended on the third day. Access is restored once the balance is paid.", i: 'TriangleAlert' },
      { h: "Late fee", t: "If a payment is five days late, a $35 late fee is automatically added to your balance. It’s charged once for each late payment.", i: 'CircleDollarSign' },
      { h: "Add-on members", t: "If you have add-on members under you, their access is suspended along with yours.", i: 'Users' },
      { h: "Extra room time", t: "Room time past your free hours is charged to you.", i: 'Clock' },
      { h: "Refunds", t: "Fees aren’t refunded, unless the law requires it or we tell you so in writing.", i: 'CircleDollarSign' },
    ],
  },
  {
    id: 'cancel', title: "Canceling", plans: PAYING, initial: true,
    points: [
      { h: "Tell us in writing", t: "Email is fine. We’ll write back to confirm it.", i: 'Mail' },
      { h: "Give us 30 full days", t: "Your membership runs through the end of the month those 30 days land in.", i: 'CalendarDays' },
      { h: "For example", t: "You’re due on the 1st and you cancel on the 2nd. Your membership goes through the end of the next month.", i: 'FileText' },
      { h: "No partial months", t: "We don’t refund part of a month.", i: 'CircleDollarSign' },
      { h: "Your last day", t: "Your access to the building ends that day.", i: 'KeyRound' },
    ],
  },
  {
    id: 'office', title: "Your Office",  plans: ['office'], initial: true,
    points: [
      { h: "Access, not a lease", t: "Your office is part of your membership. It’s access to an office, not a lease, and it doesn’t make you a tenant.", i: 'DoorOpen' },
      { h: "It follows your membership", t: "If your membership is suspended or ends, so does your access to the office.", i: 'KeyRound' },
    ],
  },
  {
    id: 'addon', title: "Add-on Members", lead: "Your membership is under a primary member.", plans: ['addon'], initial: true,
    points: [
      { h: "You’re connected", t: "If the primary member loses access because they didn’t pay or didn’t follow this agreement, you and everyone else under them lose access too, until it’s fixed.", i: 'Link' },
      { h: "If they cancel", t: "Your add-on membership ends with theirs.", i: 'CalendarDays' },
    ],
  },
  {
    id: 'before', title: 'Before You Get Started', lead: 'A few things every NexCore member should know. Put your initials next to each one.', each: true,
    points: [
      { t: "I understand that my membership-specific benefits, pricing, and services are outlined in this agreement.", i: 'FileText' },
      { t: "I understand that membership offerings may evolve over time and that updates will be communicated by email and through official NexCore member communications.", i: 'Bell' },
      { t: "I understand that NexCore utilizes AI-powered technologies throughout the facility to enhance the member experience and operational efficiency.", i: 'Cpu' },
      { t: "I understand that every area of the building, except the bathrooms and members’ private offices, is under 24-hour surveillance for safety and security purposes.", i: 'ShieldCheck' },
      { t: "I understand that NexCore regularly captures photos and videos during events, networking, education, and daily operations. These images may be used for marketing, social media, promotional materials, and future publications. (We take a lot of great photos. If you become internet famous because of one of them... you’re welcome.)", i: 'Camera' },
      { t: "I understand that I may occasionally appear in photographs or videos taken in common areas while participating in the NexCore community.", i: 'Users' },
      { t: "I agree to be respectful of fellow members while recording content and understand that designated private spaces should always be respected.", i: 'Mic' },
      { t: "I understand that guests are my responsibility while visiting NexCore and must comply with all community standards.", i: 'UserPlus' },
      { t: "I understand that building access, operating hours, and security procedures may change as NexCore grows and that members will receive advance notice whenever possible.", i: 'Clock' },
      { t: "I agree to help maintain a clean, professional, and welcoming environment for every member.", i: 'Sparkles' },
      { t: "I understand that NexCore is a collaborative community built on professionalism, integrity, respect, and innovation.", i: 'Handshake' },
      { t: "I understand that questions regarding my membership can always be directed to the NexCore team.", i: 'MessageCircle' },
    ],
  },
  {
    id: 'legal', title: "General Terms",  cols: true,
    points: [
      { h: "The whole agreement", t: "This is the entire agreement between you and NexCore. It replaces every earlier one, including the Feel Good Agreement.", i: 'FileText' },
      { h: "Changes", t: "If this agreement changes, we’ll send you the new one. You have 14 days to accept it. If you don’t, your access to the building is suspended until you do.", i: 'PenLine' },
      { h: "Ending a membership", t: "NexCore can suspend or end a membership at any time, with or without cause, and without a refund.", i: 'CircleX' },
      { h: "Your information", t: "We collect only what we need to run NexCore. We don’t sell it or rent it. We share it only with companies that help us run NexCore, or when the law requires it. You can ask to see it, fix it or have it deleted.", i: 'Lock' },
      { h: "Severability", t: "If one part of this agreement can’t be enforced, the rest still counts.", i: 'Link' },
      { h: "Signing electronically", t: "You agree to sign this electronically. Your initials and signature here count the same as on paper.", i: 'Tablet' },
    ],
  },
  {
    id: 'arbitration', title: "Arbitration", lead: "How we settle a dispute if talking doesn’t work.", initial: true,
    points: [
      { h: "Talk first", t: "If that doesn’t settle it, either of us can ask for a neutral mediator.", i: 'MessageCircle' },
      { h: "Binding arbitration", t: "If it still isn’t settled, it’s decided by binding arbitration, not by a judge or jury. That goes for you and for NexCore, and for anything that comes out of this agreement or your membership.", i: 'Scale' },
      { h: "In Missouri", t: "One neutral arbitrator decides it in St. Louis County, Missouri, under Missouri law and the rules of the American Arbitration Association. The decision is final.", i: 'MapPin' },
      { h: "Courts", t: "Either of us can still use small claims court, or ask a court in St. Louis County, Missouri to enforce the arbitrator’s decision.", i: 'Landmark' },
    ],
  },
];

/** Missouri requires these words, in capitals, right above the signature (RSMo 435.460). Don't shorten or restyle them smaller. */
export const ARBITRATION_NOTICE = 'THIS CONTRACT CONTAINS A BINDING ARBITRATION PROVISION WHICH MAY BE ENFORCED BY THE PARTIES.';

/** Jim's letter, word for word. */
export const LETTER = [
  "Welcome to NexCore.",
  "If there's one thing I hope you take away from this place, it's this:",
  "Your dream deserves a chance.",
  "That may sound simple, but I've learned it isn't.",
  "Years ago, when I opened the first NexCore, people asked what made it different. The honest answer was... nothing we offered was new. Coworking already existed. Office space already existed. Conference rooms, networking, business support—they all existed.",
  "So I wasn't trying to invent something new.",
  "I was trying to create a place where people believed they could build something new.",
  "Because I've been where many of you are.",
  "I've had ideas people dismissed. I've had businesses people told me would never work. I've had people I cared about tell me to stop chasing dreams and get a \"real job.\"",
  "They weren't trying to be cruel.",
  "They just couldn't see what I could.",
  "Every entrepreneur knows that feeling. Every creator knows that feeling. Every person who has ever chosen the uncertain path knows what it's like to believe in something before anyone else does.",
  "That's why NexCore has never been about office space.",
  "It's about belief.",
  "It's about giving people a place where ambition is normal, where big ideas aren't laughed at, and where the people around you don't ask \"Why would you do that?\"",
  "They ask...",
  "\"How can I help?\"",
  "The first NexCore taught me something I never expected.",
  "Success wasn't measured by how many offices we leased or how many memberships we sold.",
  "It was measured by the businesses that launched.",
  "The partnerships that formed.",
  "The nonprofits that found a home.",
  "The friendships that became companies.",
  "The people who walked in uncertain and walked out believing in themselves again.",
  "Then, like so many businesses, COVID forced us to close our doors.",
  "Losing NexCore hurt.",
  "Not because I lost a business.",
  "Because I thought our community had lost something it still needed.",
  "Even after the doors closed, the mission never stopped. Through programs like Streamathon, Small Business Independence Day, ChangeMakers, and other community initiatives, we kept trying to serve people the best we could.",
  "But eventually I realized something.",
  "The mission wasn't missing a program.",
  "It was missing a home.",
  "That's why NexCore exists again.",
  "Not because I wanted another business.",
  "Because our community deserved its gathering place back.",
  "This building isn't the destination.",
  "It's the starting point.",
  "It's where businesses begin.",
  "Where nonprofits grow.",
  "Where collaborations happen.",
  "Where confidence is rebuilt.",
  "Where ideas become reality.",
  "Where someone finally hears \"yes\" after hearing \"no\" for far too long.",
  "Everything we do—from supporting entrepreneurs to strengthening our community—starts here.",
  "NexCore isn't simply where people work.",
  "It's where people begin.",
  "So whether you're launching your first company, growing your fifth, building a nonprofit, leading a community initiative, or simply trying to figure out what's next...",
  "Know this:",
  "You belong here.",
  "Welcome to NexCore.",
  "Let's build what's next.",
  "Together.",
];
