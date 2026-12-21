import { memberBenefits } from '@/data/growth';

export function Benefits() {
  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {memberBenefits.map((b) => (
        <li key={b.title} className="rounded-card border border-line bg-panel p-6">
          <h3 className="font-sora text-[20px] leading-snug text-fg">{b.title}</h3>
          <p className="mt-2 text-[17px] leading-relaxed">{b.body}</p>
        </li>
      ))}
    </ul>
  );
}
