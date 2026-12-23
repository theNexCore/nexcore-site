import 'server-only';
import { categories, categoryOf } from '@/data/expense-categories';
import { sql } from './staff/db';

/** Checks, Zelle and transfers say nothing about what they were for, so each one is sorted by itself. */
const ALONE = /\b(check|cheque|zelle|venmo|cash app|atm|withdrawal|transfer|wire|bill pay)\b/i;

/** "SQ *BLUE OWL 0123 ST LOUIS MO" and "SQ *BLUE OWL 0456" are both "BLUE OWL ST". */
export function vendorOf(what: string): string {
  if (ALONE.test(what)) return '';
  return what.toUpperCase().replace(/^((POS|DEBIT|CREDIT|CARD|PURCHASE|RECURRING|PAYMENT|ACH|ONLINE|CHECKCARD|VISA|TO|AT)\b[\s:-]*)+/, '').replace(/^(SQ|TST|PAYPAL|PP|SP) ?\*\s*/, '')
    .split(/[\s*]+/).filter((w) => !/\d/.test(w)).map((w) => w.replace(/[^A-Z&.'-]/g, '')).filter((w) => /[A-Z]/.test(w)).slice(0, 3).join(' ');
}

const HINTS: [RegExp, string][] = [
  [/facebook|facebk|meta ads|google ads|yelp|vistaprint|billboard/i, 'advertising'],
  [/ameren|spire|missouri american water|\bmsd\b|at&t|\batt\b|spectrum|verizon|t-mobile|waste|republic services/i, 'utilities'],
  [/google \*?workspace|gsuite|adobe|canva|zoom|goto|asana|vercel|anthropic|openai|microsoft|dropbox|godaddy|weebly|metricool|intuit|quickbooks/i, 'software'],
  [/staples|office depot|officemax|usps|ups store|fedex|konica/i, 'office'],
  [/home depot|lowe'?s|menards|ace hardware|plumb|hvac/i, 'repairs'],
  [/insurance|state farm|allstate|progressive|geico/i, 'insurance'],
  [/shell|quiktrip|\bqt\b|exxon|\bbp\b|phillips 66|jiffy lube|autozone/i, 'car'],
  [/airlines?|hotel|marriott|hilton|airbnb|southwest air|\buber\b(?!.*eats)|\blyft\b/i, 'travel'],
  [/restaurant|grill|pizza|cafe|starbucks|panera|doordash|uber.*eats|mcdonald|chick-fil/i, 'meals'],
  [/\birs\b|mo dept|department of revenue|secretary of state|license/i, 'taxes'],
  [/service charge|monthly fee|overdraft|maintenance fee|merchant fee/i, 'bank'],
  [/payroll|gusto|\badp\b/i, 'wages'],
  [/attorney|law (firm|office)|\bcpa\b|accounting/i, 'legal'],
];
/** A guess for a person to agree with. It never counts until they do. */
export const guess = (what: string) => HINTS.find(([re]) => re.test(what))?.[1] ?? '';

/** Fills in the store on new lines and sorts the ones we already have a rule for. */
export async function sortNew(): Promise<number> {
  const blank = await sql<{ id: number; what: string }>`SELECT id, what FROM bank_lines WHERE vendor = '' AND category IS NULL`;
  const named = blank.map((b) => ({ id: b.id, vendor: vendorOf(b.what) })).filter((b) => b.vendor);
  if (named.length) await sql`UPDATE bank_lines b SET vendor = x.vendor FROM jsonb_to_recordset(${JSON.stringify(named)}::jsonb) AS x(id int, vendor text) WHERE b.id = x.id`;
  return (await sql`UPDATE bank_lines b SET category = r.category FROM expense_rules r WHERE r.vendor = b.vendor AND b.category IS NULL RETURNING b.id`).length;
}

export interface Pile { key: string; what: string; n: number; total: number; first: string; last: string; guess: string }
/** Money out that nobody has sorted yet, one pile per store. */
export async function unsorted(): Promise<Pile[]> {
  const rows = await sql<Omit<Pile, 'guess'>>`
    SELECT CASE WHEN vendor = '' THEN 'id:' || id ELSE 'v:' || vendor END AS key, max(what) AS what, count(*)::int AS n, (-sum(amount))::int AS total, to_char(min(day), 'Mon FMDD, YYYY') AS first, to_char(max(day), 'Mon FMDD, YYYY') AS last
    FROM bank_lines WHERE category IS NULL AND amount < 0 GROUP BY 1 ORDER BY 4 DESC`;
  return rows.map((r) => ({ ...r, guess: guess(r.what) }));
}

export interface Sorted { id: number; day: string; what: string; account: string; amount: number; category: string }
/** `period` is a year or a month: "2026" or "2026-12". */
export const sortedLines = (period: string) => sql<Sorted>`SELECT id, to_char(day, 'YYYY-MM-DD') AS day, what, account, amount, category FROM bank_lines WHERE category IS NOT NULL AND to_char(day, 'YYYY-MM-DD') LIKE ${`${period}%`} ORDER BY day DESC, id DESC`;

/** Totals by category, biggest first. A refund from a store comes off. */
export function byCategory(lines: Sorted[]) {
  const sums = new Map<string, number>();
  for (const l of lines) sums.set(l.category, (sums.get(l.category) ?? 0) - l.amount);
  const all = categories.filter((c) => sums.has(c.id)).map((c) => ({ ...c, total: sums.get(c.id)! })).sort((a, b) => b.total - a.total);
  const business = all.filter((c) => !c.out);
  return { business, left: all.filter((c) => c.out), total: business.reduce((t, c) => t + c.total, 0) };
}
export const isBusiness = (id: string) => { const c = categoryOf(id); return Boolean(c && !c.out); };
