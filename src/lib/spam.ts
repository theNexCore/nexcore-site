/**
 * Screens a contact or idea message for sales pitches. A message that trips
 * two or more signals goes to the staff inbox's Spam folder instead of the
 * inbox, the email alert and the CRM. Nothing is thrown away: staff can mark
 * it "Not spam" and it goes on as normal.
 *
 * Built from the pitches that actually came in (Dec 2026): a travel-catalog
 * listing ("reply yes"), video ads ("new clients", a link), and a security
 * guard company ("we are a ... company", "hop on a call"). One signal alone
 * never flags a message, so a real visitor who mentions their website, or
 * marketing, still reaches us.
 */

const SIGNALS: [name: string, test: RegExp][] = [
  ['a link', /https?:\/\/|\bwww\.|\b[a-z0-9-]+\.(com|net|org|io|co|biz|info|us|agency|media)\b/i],
  ['talks about our website', /\b(your|ur) (web ?site|site|page|listing|google|business profile)\b|\bthenexcore\.com\b/i],
  ['introduces their company', /\b(we are|we're|i am|i'm) (a|an|the) [\w\s-]{0,40}(company|agency|firm|team|provider|studio|marketplace|catalog|platform)\b|\bour (company|agency|firm|team) (offers|provides|specializes|helps)\b/i],
  ['asks for a call', /\b(hop|jump|get) on a (quick )?call\b|\b(book|schedule|set up) a (quick |short |free )?(call|meeting|demo)\b|\b15[- ]minute\b/i],
  ['sales offer', /\b(free (trial|audit|quote|demo|consultation|for you|to watch|listing)|no commission|no cost to you|new clients|more (clients|customers|leads)|lead generation|generate leads|seo\b|backlinks?|rank(ing)? (higher |#?1 )?on google|first page of google|guest post|video ads?|appointment setting|virtual assistant|merchant (services|processing)|business (loan|funding)|cash advance)\b/i],
  ['reply-to-us ask', /\b(just|simply) reply\b|\breply ["“']?(yes|interested|stop)\b|\bunsubscribe\b|\bopt[- ]out\b|\bnot interested\?/i],
  ['follow-up to a cold pitch', /\b(i|we) (wrote|reached out|contacted you) (to you )?(before|earlier|some time ago|last (week|month))\b|\bcontact form on your (site|website)\b|\bsome time ago i wrote\b/i],
];

export const SPAM_THRESHOLD = 2;

/** The signals a message trips, joined; '' when it reads like a real message. */
export function spamReason(fields: Record<string, unknown>): string {
  const text = ['message', 'idea', 'why', 'business', 'company']
    .map((k) => String(fields[k] ?? ''))
    .join('\n');
  const hits = SIGNALS.filter(([, re]) => re.test(text)).map(([name]) => name);
  return hits.length >= SPAM_THRESHOLD ? hits.join(', ') : '';
}
