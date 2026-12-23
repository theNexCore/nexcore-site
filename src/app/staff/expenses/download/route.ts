import type { NextRequest } from 'next/server';
import { categoryOf } from '@/data/expense-categories';
import { sortedLines } from '@/lib/expenses';
import { requireOwner } from '@/lib/staff/auth';

/** Text a spreadsheet would run as a formula gets a quote in front, so it stays text. */
const cell = (v: string) => `"${(/^[=+\-@\t\r]/.test(v) ? `'${v}` : v).replace(/"/g, '""')}"`;

export async function GET(req: NextRequest) {
  await requireOwner();
  const y = req.nextUrl.searchParams.get('y') ?? '';
  if (!/^20\d\d$/.test(y)) return new Response('Pick a year.', { status: 400 });
  const rows = (await sortedLines(y)).reverse().map((l) => { const c = categoryOf(l.category); return [cell(l.day), cell(l.what), cell(c?.name ?? l.category), cell(c?.line ?? ''), cell(c?.out ? 'No' : 'Yes'), (-l.amount / 100).toFixed(2), cell(l.account)].join(','); });
  return new Response(`\uFEFF${['Date,Description,Category,Schedule C line,Business expense,Amount,Account', ...rows].join('\r\n')}\r\n`, { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="NexCore expenses ${y}.csv"`, 'Cache-Control': 'no-store' } });
}
