import 'server-only';
import { createHash } from 'node:crypto';
import { members } from '@/data/members';
import { sql } from './staff/db';

export const usd = (cents: number) => (cents / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD' });
/** "2026-12" for a time, in St. Louis. */
export const monthNow = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit' }).format(new Date()).slice(0, 7);
export const monthName = (m: string) => new Date(`${m}-15T00:00:00Z`).toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });

export interface Recurring {
  series: string; customer_id: number | null; name: string; company: string; title: string; location: string;
  amount: number; every: string; monthly: number; /** Bills past their due date, and what they add up to. */ late: number; lateTotal: number; autopay: 'card' | 'bank' | 'none' | null; online: boolean; /** An owner took it out of the total. */ skip: boolean;
}

/**
 * What repeats. Each repeating bill counts once, at its latest amount, turned
 * into a monthly figure from how far apart its last two due dates are. (Square can
 * make the next bill the same week as the first, so the dates they were made don't tell.)
 * A bill that has stopped coming (more than half a cycle late) no longer counts.
 */
export async function recurring(): Promise<Recurring[]> {
  const rows = await sql<{ series: string; title: string; total: number; at: Date; prev: Date | null; late: number; late_total: number; skip: boolean; autopay: 'card' | 'bank' | 'none' | null; location: string; customer_id: number | null; name: string | null; company: string | null }>`
    WITH bills AS (
      SELECT i.*, coalesce(i.due::timestamptz, i.created_at) AS at, lead(coalesce(i.due::timestamptz, i.created_at)) OVER w AS prev, row_number() OVER w AS n,
        (count(*) FILTER (WHERE i.status IN ('UNPAID', 'PARTIALLY_PAID') AND i.paid < i.total AND i.due < (now() AT TIME ZONE 'America/Chicago')::date) OVER (PARTITION BY series))::int AS late,
        (coalesce(sum(i.total - i.paid) FILTER (WHERE i.status IN ('UNPAID', 'PARTIALLY_PAID') AND i.paid < i.total AND i.due < (now() AT TIME ZONE 'America/Chicago')::date) OVER (PARTITION BY series), 0))::int AS late_total
      FROM real_invoices i WHERE series IS NOT NULL AND status <> 'DRAFT' WINDOW w AS (PARTITION BY series ORDER BY coalesce(i.due::timestamptz, i.created_at) DESC, i.created_at DESC))
    SELECT b.series, b.title, b.total, b.at, b.prev, b.late, b.late_total, b.autopay, EXISTS (SELECT 1 FROM mrr_skip k WHERE k.series = b.series) AS skip, l.name AS location, c.id AS customer_id, c.name, c.company
    FROM bills b JOIN square_locations l ON l.id = b.location_id AND l.use
    LEFT JOIN square_customers sc ON sc.id = b.square_customer LEFT JOIN customers c ON c.id = sc.customer_id
    WHERE b.n = 1 AND b.status NOT IN ('CANCELED', 'FAILED')`;
  const day = 86_400_000;
  return rows.flatMap((r) => {
    const gap = r.prev ? (r.at.getTime() - r.prev.getTime()) / day : 30;
    const [every, days, perMonth] =
      gap < 11 ? ['week', 7, 52 / 12] as const
        : gap < 21 ? ['two weeks', 14, 26 / 12] as const
          : gap < 60 ? ['month', 31, 1] as const
            : gap < 200 ? ['quarter', 92, 1 / 3] as const
              : ['year', 366, 1 / 12] as const;
    if (Date.now() - r.at.getTime() > days * 1.5 * day) return [];
    return [{ series: r.series, customer_id: r.customer_id, name: r.name ?? 'No customer on the bill', company: r.company ?? '', title: r.title, location: r.location, amount: r.total, every, monthly: Math.round(r.total * perMonth), late: r.late, lateTotal: r.late_total, autopay: r.autopay, skip: r.skip, online: r.series.startsWith('sub:') }];
  }).sort((a, b) => b.monthly - a.monthly);
}

/** People in the member directory, without the NexCore team. */
export const memberCount = () => members.filter((m) => m.tier !== 'Team').length;

/* ---------- Bank statements ---------- */

function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [], cell = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!;
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
    else if (c !== '\r') cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.map((r) => r.map((x) => x.trim())).filter((r) => r.some(Boolean));
}

const cents = (v = '') => {
  const t = v.replace(/[$,\s]/g, '').replace('−', '-');
  if (!/^\(?-?\+?\d*\.?\d+\)?$/.test(t)) return null;
  const n = Math.round(Number(t.replace(/[()+]/g, '')) * 100);
  return t.startsWith('(') ? -Math.abs(n) : n;
};

const isoDay = (v = '') => {
  let m = /^(\d{4})-(\d\d)-(\d\d)/.exec(v);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = /^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})\b/.exec(v);
  if (m) return `${m[3]!.length === 2 ? `20${m[3]}` : m[3]}-${m[1]!.padStart(2, '0')}-${m[2]!.padStart(2, '0')}`;
  const d = /^[A-Za-z]{3,9}\.? \d{1,2},? \d{4}/.exec(v);
  const t = d ? new Date(`${d[0].replace('.', '')} UTC`) : null;
  return t && !Number.isNaN(t.getTime()) ? t.toISOString().slice(0, 10) : null;
};

/** Reads a bank's CSV download. Works from the column names, since every bank's differ. */
export function readStatement(text: string): { rows: { day: string; what: string; amount: number }[]; skipped: number } | { error: string } {
  const all = parseCsv(text.replace(/^\uFEFF/, ''));
  const has = (r: string[], re: RegExp) => r.findIndex((c) => re.test(c));
  const at = all.findIndex((r) => has(r, /date/i) >= 0 && has(r, /amount|debit|credit|withdraw|deposit|money (in|out)/i) >= 0);
  if (at < 0) return { error: 'I couldn’t find date and amount columns. Download the transactions as a CSV file, not a PDF.' };
  const head = all[at]!;
  const date = [/^(transaction |posted |posting )?date$/i, /date/i].map((re) => has(head, re)).find((i) => i >= 0)!;
  const amount = [/^(net )?amount( \(usd\))?$/i, /^amount/i].map((re) => has(head, re)).find((i) => i >= 0) ?? -1;
  const out = has(head, /debit|withdraw|money out/i);
  const into = has(head, /credit|deposit|money in/i);
  const words = [/description/i, /merchant|payee|details|memo|name/i, /type|category|source/i].map((re) => has(head, re)).filter((i) => i >= 0);
  const rows: { day: string; what: string; amount: number }[] = [];
  let skipped = 0;
  for (const r of all.slice(at + 1)) {
    const day = isoDay(r[date]);
    const value = amount >= 0 ? cents(r[amount]) : (cents(r[into]) ?? 0) - Math.abs(cents(r[out]) ?? 0);
    if (!day || value === null || value === 0) { skipped++; continue; }
    rows.push({ day, what: (words.map((i) => r[i]).find(Boolean) ?? 'No description').slice(0, 300), amount: value });
  }
  return rows.length ? { rows, skipped } : { error: 'There were no transactions in that file.' };
}

/** Adds the lines that aren't there yet, so overlapping statements are safe to upload. */
export async function saveStatement(account: string, rows: { day: string; what: string; amount: number }[], staffId: number) {
  const seen = new Map<string, number>();
  const keyed = rows.map((r) => {
    const base = `${account.toLowerCase()}|${r.day}|${r.amount}|${r.what.toLowerCase()}`;
    // Two identical coffees on one day are two lines.
    const n = (seen.get(base) ?? 0) + 1;
    seen.set(base, n);
    return { ...r, key: createHash('sha256').update(`${base}|${n}`).digest('hex') };
  });
  const added = await sql`
    INSERT INTO bank_lines (account, day, what, amount, key, added_by)
    SELECT ${account}, x.day::date, x.what, x.amount, x.key, ${staffId} FROM jsonb_to_recordset(${JSON.stringify(keyed)}::jsonb) AS x(day text, what text, amount int, key text)
    ON CONFLICT (key) DO NOTHING RETURNING id`;
  return added.length;
}
