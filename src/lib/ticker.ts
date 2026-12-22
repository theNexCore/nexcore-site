import 'server-only';
import { headlineStat, launchedStat } from '@/data/impact';
import { dbReady, sql } from './staff/db';

export const KINDS = {
  business: 'New business',
  partnership: 'Partnership',
  collaboration: 'Collaboration',
  project: 'Project',
  initiative: 'Community initiative',
} as const;
export type Kind = keyof typeof KINDS;

export const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago' }).format(new Date());

const base = {
  total: headlineStat.value,
  launched: launchedStat.value,
  asOf: headlineStat.asOf,
};

/**
 * The public count: the starting figures in data/impact.ts plus everything
 * staff have added since. If the database can't be reached, the site still
 * shows the starting figures.
 */
export async function getTicker(): Promise<{ total: string; launched: string; asOf: string }> {
  if (!dbReady()) return base;
  try {
    const [r] = await sql<{ total: number; launched: number; last: string | null }>`
      SELECT count(*)::int AS total,
             (count(*) FILTER (WHERE kind = 'business'))::int AS launched,
             to_char(max(created_at) AT TIME ZONE 'America/Chicago', 'FMMonth FMDD, YYYY') AS last
      FROM ticker_entries WHERE counts AND removed_at IS NULL`;
    return {
      total: (Number(base.total) + r!.total).toLocaleString('en-US'),
      launched: (Number(base.launched) + r!.launched).toLocaleString('en-US'),
      asOf: r!.last ?? base.asOf,
    };
  } catch (e) {
    console.error('[ticker]', e instanceof Error ? e.message : e);
    return base;
  }
}
