import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isRunTime, nextRun, remindAhead } from '../src/lib/cron-times';

const HALF = 30 * 60_000;
const local = (ms: number) => new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', hour: 'numeric', minute: '2-digit' }).format(ms);
const WANT = ['12:00 AM', '2:00 AM', '4:00 AM', '6:00 AM', '8:00 AM', '9:00 AM', '10:00 AM', '11:00 AM', '12:00 PM', '12:30 PM', '1:00 PM', '1:30 PM', '2:00 PM', '2:30 PM', '3:00 PM', '3:30 PM', '4:00 PM', '4:30 PM', '5:00 PM', '5:30 PM', '6:00 PM', '8:00 PM', '10:00 PM'];
const runs = (from: number, to: number) => { const out: number[] = []; for (let t = from; t < to; t += HALF) if (isRunTime(t)) out.push(t); return out; };

test('the same local times in winter and in summer', () => {
  for (const day of ['2027-01-13T06:00:00Z', '2027-07-14T05:00:00Z']) {
    const start = Date.parse(day);
    assert.deepEqual(runs(start, start + 86_400_000).map(local), WANT);
  }
});

test('a call that comes a little late still counts', () => {
  assert.equal(isRunTime(Date.parse('2027-01-13T18:30:59Z')), true);
  assert.equal(isRunTime(Date.parse('2027-01-13T15:31:00Z')), false);
});

test('every start time is reminded, at least 30 minutes ahead, across both clock changes', () => {
  for (const [a, b] of [['2027-03-12T00:00:00Z', '2027-03-16T00:00:00Z'], ['2027-11-05T00:00:00Z', '2027-11-09T00:00:00Z']]) {
    const all = runs(Date.parse(a!), Date.parse(b!));
    for (let start = Date.parse(a!) + 86_400_000; start < Date.parse(b!); start += 5 * 60_000) {
      const by = all.find((t) => start > t && start <= t + remindAhead(t) * 60_000);
      assert.ok(by !== undefined && start - by >= 30 * 60_000, new Date(start).toISOString());
    }
  }
  assert.equal(nextRun(Date.parse('2027-01-13T14:00:20Z')), Date.parse('2027-01-13T15:00:00Z'));
});
