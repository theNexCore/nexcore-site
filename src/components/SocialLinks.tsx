import { site } from '@/data/site';
import { cn } from '@/lib/cn';
import { socialIcons } from './Icons';

export function SocialLinks({ className, itemClassName }: { className?: string; itemClassName?: string }) {
  return (
    <ul className={cn('flex shrink-0', className)} aria-label="Follow NexCore">
      {site.social.map((s) => {
        const Icon = socialIcons[s.name];
        return (
          <li key={s.url}>
            <a
              href={s.url}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`NexCore on ${s.name}`}
              className={cn('inline-flex items-center justify-center rounded-full text-fg hover:text-white', itemClassName)}
            >
              {Icon ? <Icon /> : s.name}
            </a>
          </li>
        );
      })}
    </ul>
  );
}
