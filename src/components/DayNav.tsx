import Link from 'next/link';
import { Button } from './Button';
import { field, label } from './staff/styles';

const shift = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

/** Day before, day after, or any date. */
export function DayNav({ base, day, min, max }: { base: string; day: string; min?: string; max?: string }) {
  const b = 'inline-flex min-h-[52px] items-center rounded-pill border-2 border-navy px-6 text-[17px] font-semibold text-navy';
  return (
    <div className="flex flex-wrap items-end gap-3">
      {(!min || day > min) && <Link href={`${base}?day=${shift(day, -1)}`} className={b}>Day before</Link>}
      {(!max || day < max) && <Link href={`${base}?day=${shift(day, 1)}`} className={b}>Next day</Link>}
      <form className="flex items-end gap-3"><label className={label}>Pick a date<input key={day} type="date" name="day" defaultValue={day} min={min} max={max} className={field} /></label><Button type="submit" variant="ghost">Go</Button></form>
    </div>
  );
}

/** A real date from the address bar, inside the limits, or the fallback. */
export function safeDay(v: unknown, fallback: string, min = '2020-01-01', max = '2100-01-01') {
  if (typeof v !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(v)) return fallback;
  const t = Date.parse(`${v}T00:00:00Z`);
  return !Number.isNaN(t) && new Date(t).toISOString().startsWith(v) && v >= min && v <= max ? v : fallback;
}
export { shift as shiftDay };
