/** The names, in one slow row. Hover to stop it. */
export function NameMarquee({ names }: { names: string[] }) {
  return (
    <div className="marquee-wrap overflow-hidden border-y border-line py-6">
      <div className="marquee flex w-max">
        {[0, 1].map((copy) => (
          <ul key={copy} aria-hidden={copy === 1} className="flex shrink-0">
            {names.map((n) => <li key={n} className="whitespace-nowrap pr-14 font-sora text-[20px] font-semibold text-fg">{n}</li>)}
          </ul>
        ))}
      </div>
    </div>
  );
}
