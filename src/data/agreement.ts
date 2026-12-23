import type { PlanId } from '@/lib/rooms';

/**
 * The membership agreement, short version (Jim, December 22, 2026). Written from
 * his 18-page Version 1.0 (July 27, 2026), his rewrite brief and what he said
 * that evening: keep the look, keep the questions at the end with initials, add
 * arbitration in Missouri, and show members how to use their back office.
 *
 * Changing anything here does nothing until an owner approves it at
 * /staff/agreement. What a member signs is copied onto their record, so an old
 * signed one never changes. Change VERSION whenever the words change.
 */
export const VERSION = '2.0';

export interface Part {
  id: string; title: string; lead?: string; points: string[];
  /** They put their initials on this page before the next one opens. */
  initial?: boolean;
  /** Each point gets its own initials. */
  each?: boolean;
  /** Only for these memberships. */
  plans?: PlanId[];
}

/** The member's own page, with their level and price, goes in front of these. */
export const PARTS: Part[] = [
  {
    id: 'rules', title: 'Don’t be an asshole.', lead: 'Everything we do here is meant to make the community better for everybody.',
    points: [
      'Treat members, guests and staff with respect. Everyone is welcome here.',
      'No harassment, discrimination, threats, or anything that keeps other people from working.',
      'Don’t share anyone’s personal or business information without their permission.',
      'Use the rooms, equipment and internet for legal business.',
      'Clean up after yourself. If something’s broken, tell us.',
      'Do not open the door for any guests. They come in the front and check in.',
      'Do not give anyone unrestricted access to the building. That means your card, your code and your phone.',
      'Break these rules and we can suspend or end your membership.',
    ],
  },
  {
    id: 'talk', title: 'Speak up. Talk to us.',
    points: [
      'If something isn’t right, tell us. If you have a problem with someone, talk to them first. If that doesn’t fix it, come to us.',
      'Come to the member events.',
      'Introduce yourself. The person sitting next to you might become your next client, partner or investor.',
      'Coffee conversations often turn into partnerships.',
      'The best way to get value from NexCore is to participate.',
    ],
  },
  {
    id: 'backoffice', title: 'Your back office', lead: 'Go to thenexcore.com and tap “Member sign in” at the bottom of any page. You can add it to your phone’s home screen.',
    points: [
      'Home: your bookings, and the free room time you have left.',
      'Membership: what you get, your services, your invoice, and a copy of this agreement.',
      'Rooms: book a room, any time, day or night.',
      'Events: what’s coming up at NexCore.',
      'Services: ask us for something you need.',
      'Wins: tell us your good news and we’ll share it.',
      'Profile: keep your photo, logo and contact details current.',
      'If this agreement or your membership changes, you’ll find the newest version there. We’ll email you too.',
    ],
  },
  {
    id: 'money', title: 'Paying', initial: true,
    points: [
      'Payment is due before each month starts.',
      'If a payment is late, your access to the building will be suspended on the third day. Access is restored once the balance is paid.',
      'If you have add-on members under you, their access is suspended along with yours.',
      'Room time past your free hours is charged to you.',
      'Fees aren’t refunded, unless the law requires it or we tell you so in writing.',
    ],
  },
  {
    id: 'cancel', title: 'Canceling', initial: true,
    points: [
      'Tell us in writing. Email is fine, and we’ll write back to confirm it.',
      'Canceling takes 30 full days, and your membership runs through the end of the month those 30 days land in.',
      'For example: you’re due on the 1st and you cancel on the 2nd. Your membership goes through the end of the next month.',
      'We don’t refund part of a month. Your access ends on your last day.',
    ],
  },
  {
    id: 'office', title: 'Your office', plans: ['office'], initial: true,
    points: [
      'Your office is part of your membership. It’s access to an office, not a lease, and it doesn’t make you a tenant.',
      'Your access to the office follows your membership. If your membership is suspended or ends, so does your access to the office.',
    ],
  },
  {
    id: 'addon', title: 'You’re an add-on member', plans: ['addon'], initial: true,
    points: [
      'Your membership is under a primary member.',
      'If the primary member loses access because they didn’t pay or didn’t follow this agreement, you and everyone else under them lose access too, until it’s fixed.',
      'If the primary member cancels, your add-on membership ends with theirs.',
    ],
  },
  {
    id: 'before', title: 'Before you get started', lead: 'A few things every NexCore member should know. Put your initials next to each one.', each: true,
    points: [
      'I understand that my membership-specific benefits, pricing, and services are outlined in this agreement.',
      'I understand that membership offerings may evolve over time and that updates will be communicated by email and through official NexCore member communications.',
      'I understand that NexCore utilizes AI-powered technologies throughout the facility to enhance the member experience and operational efficiency.',
      'I understand that every area of the building, except the bathrooms and members’ private offices, is under 24-hour surveillance for safety and security purposes.',
      'I understand that NexCore regularly captures photos and videos during events, networking, education, and daily operations. These images may be used for marketing, social media, promotional materials, and future publications. (We take a lot of great photos. If you become internet famous because of one of them... you’re welcome.)',
      'I understand that I may occasionally appear in photographs or videos taken in common areas while participating in the NexCore community.',
      'I agree to be respectful of fellow members while recording content and understand that designated private spaces should always be respected.',
      'I understand that guests are my responsibility while visiting NexCore and must comply with all community standards.',
      'I understand that building access, operating hours, and security procedures may change as NexCore grows and that members will receive advance notice whenever possible.',
      'I agree to help maintain a clean, professional, and welcoming environment for every member.',
      'I understand that NexCore is a collaborative community built on professionalism, integrity, respect, and innovation.',
      'I understand that questions regarding my membership can always be directed to the NexCore team.',
    ],
  },
  {
    id: 'legal', title: 'The legal part',
    points: [
      'This is the whole agreement between you and NexCore. It replaces every earlier one, including the Feel Good Agreement.',
      'If this agreement changes, we’ll send you the new one. You have 14 days to accept it. If you don’t, your access to the building is suspended until you do.',
      'NexCore can suspend or end a membership at any time, with or without cause, and without a refund.',
      'We collect only the information we need to run NexCore. We don’t sell it or rent it. We share it only with companies that help us run NexCore, or when the law requires it. You can ask to see it, fix it or have it deleted.',
      'If one part of this agreement can’t be enforced, the rest still counts.',
      'You agree to sign this electronically. Your initials and signature here count the same as on paper.',
    ],
  },
  {
    id: 'arbitration', title: 'Arbitration', initial: true, lead: 'How we settle something if talking doesn’t work.',
    points: [
      'We talk first. If that doesn’t settle it, either of us can ask for a neutral mediator.',
      'If it still isn’t settled, it’s decided by binding arbitration, not by a judge or jury. That goes for you and for NexCore, and for anything that comes out of this agreement or your membership.',
      'One neutral arbitrator decides it in St. Louis County, Missouri, under Missouri law and the rules of the American Arbitration Association. The decision is final.',
      'Either of us can still use small claims court, or ask a court in St. Louis County, Missouri to enforce the arbitrator’s decision.',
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
