import Link from 'next/link';

/** Which Square location to look at. Empty means both together. */
export function Where({ base, at, places, keep = {} }: { base: string; at: string; places: { id: string; name: string }[]; keep?: Record<string, string> }) {
  if (places.length < 2) return null;
  const href = (id: string) => {
    const q = new URLSearchParams({ ...keep, ...(id ? { at: id } : {}) }).toString();
    return q ? `${base}?${q}` : base;
  };
  return (
    <nav aria-label="Location" className="mt-6 grid gap-2 rounded-card bg-wash p-2 sm:inline-flex">
      {[{ id: '', name: places.length === 2 ? 'Both together' : 'All together' }, ...places].map((p) => (
        <Link key={p.id} href={href(p.id)} scroll={false} aria-current={p.id === at ? 'page' : undefined} className={`inline-flex min-h-[56px] items-center justify-center rounded-lg px-7 text-[19px] font-semibold ${p.id === at ? 'bg-red text-white' : 'text-navy'}`}>{p.name}</Link>
      ))}
    </nav>
  );
}
