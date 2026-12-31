/**
 * When the reminder job does its work, in St. Louis time (Jim, December 31, 2026):
 * every 2 hours from 6 PM to 8 AM, every hour from 8 AM to noon, every half hour from noon to 5:30 PM.
 *
 * Every run wakes the database, and a run every 5 minutes kept it awake around the clock, which used up the
 * free hours on its Neon plan. Vercel only knows UTC, so it calls every half hour all year and the job stops
 * before touching the database when it isn't one of these times. That keeps daylight saving right.
 */
const HALF_HOUR = 30 * 60_000;
const at = (h: number, m = 0) => h * 60 + m;

export const RUN_TIMES: ReadonlySet<number> = new Set([
  ...[18, 20, 22, 0, 2, 4, 6, 8].map((h) => at(h)),
  ...[9, 10, 11, 12].map((h) => at(h)),
  ...[12, 13, 14, 15, 16, 17].map((h) => at(h, 30)),
  ...[13, 14, 15, 16, 17].map((h) => at(h)),
]);

const clock = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' });

/** Whether the half hour that began at or before `ms` is one of the times. Vercel can call a little late. */
export function isRunTime(ms: number): boolean {
  const parts = clock.formatToParts(Math.floor(ms / HALF_HOUR) * HALF_HOUR);
  const n = (t: string) => Number(parts.find((p) => p.type === t)!.value);
  return RUN_TIMES.has(at(n('hour'), n('minute')));
}

/** The next time the job runs after `ms`. */
export function nextRun(ms: number): number {
  let t = Math.floor(ms / HALF_HOUR) * HALF_HOUR;
  do t += HALF_HOUR;
  while (!isRunTime(t));
  return t;
}

/** How far ahead to remind: everyone who starts before, or within about 30 minutes after, the next run. */
export const remindAhead = (ms: number): number => Math.ceil((nextRun(ms) - ms) / 60_000) + 32;
