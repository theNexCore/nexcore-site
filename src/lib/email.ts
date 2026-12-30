import 'server-only';
import { after } from 'next/server';
import { abs, formattedAddress, site } from '@/data/site';

/**
 * Email through Resend. Only the live site sends: a preview never emails
 * anyone, whatever keys it has.
 *
 * EMAIL_FROM has to be on a domain verified in Resend. EMAIL_TEAM is who hears
 * about new forms.
 */
export const emailReady = () => Boolean(process.env.RESEND_API_KEY?.trim()) && process.env.VERCEL_ENV === 'production';

export interface Mail { to: string; subject: string; text: string; replyTo?: string; /** The same key never sends twice in a day. */ key: string }

const line = (s: string) => s.replace(/[\r\n]+/g, ' ').trim();

export async function sendEmail(m: Mail): Promise<boolean> {
  if (!emailReady() || !m.to) return false;
  try {
    const res = await fetch(process.env.RESEND_API_URL || 'https://api.resend.com/emails', {
      method: 'POST',
      headers: { authorization: `Bearer ${process.env.RESEND_API_KEY!.trim()}`, 'content-type': 'application/json', 'idempotency-key': m.key.slice(0, 250) },
      body: JSON.stringify({ from: process.env.EMAIL_FROM || 'NexCore <hello@thenexcore.com>', to: [m.to], subject: line(m.subject).slice(0, 200), text: m.text, reply_to: m.replyTo || site.email }),
      signal: AbortSignal.timeout(10_000), cache: 'no-store',
    });
    if (!res.ok) console.error('[email]', res.status, m.key);
    return res.ok;
  } catch (e) {
    console.error('[email]', m.key, e instanceof Error ? e.message : e);
    return false;
  }
}

/** Sends once the visitor has their answer, so a slow email never holds up a page. */
export const emailLater = (m: Mail) => { if (emailReady()) after(() => sendEmail(m)); };

export const team = () => process.env.EMAIL_TEAM?.trim() || site.email;
const sign = `\n\nNexCore\n${formattedAddress}\n${site.phones[0].number}`;

export const mail = {
  partnerIn: (id: number, to: string, name: string, link: string): Mail => ({
    to, key: `partner-in-${id}-${link.slice(-12)}`, subject: 'You’re invited to see the NexCore numbers',
    text: `Hi ${name.split(' ')[0]},\n\nNexCore gave you a partner login. Set your password here to join. The link works once, for 7 days:\n\n${abs(link)}\n\nAfter that, sign in at ${abs('/partner')}${sign}`,
  }),
  form: (id: number, form: string, name: string, email: string, phone: string): Mail => ({
    to: team(), key: `form-${id}`, replyTo: email || undefined, subject: `${form}: ${name || 'no name given'}`,
    text: `${[name, email, phone].filter(Boolean).join('\n')}\n\nSee what they sent:\n${abs('/staff/inbox')}`,
  }),
  registered: (id: string, to: string, name: string, title: string, when: string, where: string, slug: string): Mail => ({
    to, key: `reg-${id}`, subject: `You're registered: ${title}`,
    text: `Hi ${name.split(' ')[0]},\n\nYou're on the list for ${title}.\n\n${when}\n${where}\n\n${abs(`/events/${slug}`)}\n\nIf you can't make it, reply and let us know.${sign}`,
  }),
  appointment: (id: number, to: string, name: string, kind: 'event-center' | 'tour' | 'onboarding', when: string): Mail => ({
    to, key: `appointment-${id}`, subject: { 'event-center': 'You\'re booked: Event Center', tour: 'Your NexCore tour', onboarding: 'Your NexCore onboarding' }[kind],
    text: `Hi ${name.split(' ')[0]},\n\n${{ 'event-center': 'You have the Event Center.', tour: 'Your tour of NexCore is set.', onboarding: 'Your onboarding is set. It takes about an hour, and we\'ll take your picture.' }[kind]}\n\n${when}\n\nTo change or cancel, call us.${sign}`,
  }),
  room: (id: number, to: string, name: string, room: string, when: string, paid: string): Mail => ({
    to, key: `room-${id}`, subject: `You're booked: ${room}`,
    text: `Hi ${name.split(' ')[0]},\n\nYou have: ${room}.\n\n${when}${paid && `\n${paid}`}\n\nCheck in on the tablet at the front door when you get here. To change or cancel, call us.${sign}`,
  }),
  soon: (id: number, to: string, name: string, room: string, when: string, member: boolean): Mail => ({
    to, key: `soon-${id}`, subject: `${room} at ${when.split(' to ')[0]}`,
    text: `Hi ${name.split(' ')[0]},\n\nYou have ${room} today, ${when}.${member ? `\n\nIf you finish early, check out here and you only use the time you were in the room:\n${abs('/member')}` : ''}${sign}`,
  }),
  refund: (id: number, who: string, amount: string, room: string): Mail => ({
    to: team(), key: `refund-${id}`, subject: `Refund needed: ${who}, ${amount}`,
    text: `${who} paid ${amount} for ${room}, but the time was already taken. Refund it in Square, then mark it done:\n${abs('/staff/rooms')}`,
  }),
  invoice: (id: number, month: string, to: string, name: string, when: string, due: string, path: string): Mail => ({
    to, key: `invoice-${id}-${month}-${Date.now()}`, subject: `Your NexCore invoice for ${when}`,
    text: `Hi ${name.split(' ')[0]},\n\nHere's your invoice for ${when}. Amount due: ${due}.\n\n${abs(path)}${sign}`,
  }),
  declined: (id: number, to: string, name: string, amount: string, what: string, path: string): Mail => ({
    to, key: `declined-${id}`, subject: 'Your NexCore payment didn’t go through',
    text: `Hi ${name.split(' ')[0]},\n\nYour card was declined for ${amount} (${what}). We'll try it again each day for the next 3 days. If it still doesn't go through, your membership is paused until it's paid.\n\nWant to use a different card? Call us and we'll take care of it.\n\nYour invoice:\n${abs(path)}${sign}`,
  }),
  unpaid: (id: number, to: string, name: string, amount: string, path: string): Mail => ({
    to, key: `unpaid-${id}`, subject: 'Your NexCore bill is past due',
    text: `Hi ${name.split(' ')[0]},\n\nYour bill for ${amount} is past due. You can pay it from the email Square sent you. If it's more than 3 days late, your membership is paused until it's paid.\n\nQuestions? Call us.\n\nYour invoice:\n${abs(path)}${sign}`,
  }),
  suspended: (id: number, to: string, name: string, amount: string, path: string): Mail => ({
    to, key: `suspended-${id}`, subject: 'Your NexCore membership is paused',
    text: `Hi ${name.split(' ')[0]},\n\nWe couldn't collect ${amount}, so your membership is paused. Pay the bill Square emailed you and you're back in. If something's wrong, call us and we'll work it out.\n\nYour invoice:\n${abs(path)}${sign}`,
  }),
  memberPaused: (id: number, to: string): Mail => ({
    to, key: `paused-member-${id}`, subject: 'Your NexCore membership is paused',
    text: `Hi,\n\nYour membership is paused because a bill wasn't paid. We've sent the details to the person who pays your bills. Once it's paid, you're back in.\n\nQuestions? Call us.${sign}`,
  }),
  signed: (id: number, to: string, name: string, when: string, text: string): Mail => ({
    to, key: `signed-${id}`, subject: 'Your signed NexCore agreement',
    text: `Hi ${name.split(' ')[0]},\n\nWelcome to NexCore. You signed your membership agreement on ${when}. Your copy, with your initials and signature, is in your back office:\n${abs('/member/agreement')}\n\nHere's what it says:\n\n${text}${sign}`,
  }),
  accept: (id: number, version: string, kind: string, to: string, name: string, by: string): Mail => ({
    to, key: `accept-${id}-${version}-${kind}`, subject: kind === 'last' ? 'Last day to accept your NexCore agreement' : 'Please accept your NexCore agreement',
    text: `Hi ${name.split(' ')[0]},\n\nWe have a membership agreement for you to read and sign. It takes a few minutes and you can do it on your phone:\n${abs('/member/agreement')}\n\nPlease finish it by ${by}. If it isn't signed by then, your access to the building is suspended until it is.\n\nQuestions? Call us.${sign}`,
  }),
  post: (id: number, kind: string, who: string, title: string): Mail => ({
    to: team(), key: `post-${id}`, subject: `${who} sent in ${kind === 'win' ? 'a win' : 'an event'}`,
    text: `${title}\n\nLook it over:\n${abs('/staff/wins')}`,
  }),
};
