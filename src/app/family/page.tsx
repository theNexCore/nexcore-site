import Image from 'next/image';
import Link from 'next/link';
import { buildMetadata } from '@/lib/seo';
import { Section } from '@/components/Section';
import { PageHero } from '@/components/PageHero';
import { ButtonLink } from '@/components/Button';
import { MemberLogo } from '@/components/members/MemberArt';
import { getMembers } from '@/lib/members-server';
import { moreMembers, partners } from '@/data/partners';

export const revalidate = 300;

export const metadata = buildMetadata({
  title: 'The NexCore Family',
  description: 'The members and partner companies building alongside each other at NexCore in South St. Louis County.',
  path: '/family',
});

export default async function FamilyPage() {
  const { members: people } = await getMembers();
  // One card per business; the directory lists every person.
  const members = people.filter(
    (m, i) => m.business !== 'Business name needed' && people.findIndex((x) => x.business === m.business) === i,
  );
  return (
    <>
      <PageHero title="The NexCore Family" lead="First and foremost, it’s our members. Then the partner companies building right alongside them." />
      <Section id="members">
        <h2 className="text-h2sm text-fg">Our members</h2>
        <ul className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {members.map((m) => (
            <li key={m.slug}>
              <Link href={`/members/${m.slug}`} className="flex h-full flex-col items-start rounded-card border border-line bg-page p-6 lift-hover">
                <MemberLogo src={m.logo} business={m.business} className="h-[88px]" sizes="220px" />
                <h3 className="mt-5 text-[21px] leading-snug text-fg">{m.business}</h3>
                <p className="mt-1 text-[17px]">{m.categories.join(', ') || m.contactName}</p>
              </Link>
            </li>
          ))}
          {moreMembers.map((n) => (
            <li key={n} className="flex min-h-[120px] flex-col justify-center rounded-card border border-line bg-page p-6">
              <h3 className="text-[21px] leading-snug text-fg">{n}</h3>
              <p className="mt-1 text-[17px]">Profile coming soon.</p>
            </li>
          ))}
        </ul>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <ButtonLink href="/members" size="lg">Search the Member Directory</ButtonLink>
          <ButtonLink href="/coworking/memberships" variant="ghost" size="lg">Become a member</ButtonLink>
        </div>
      </Section>

      <Section id="partners" tone="lift">
        <h2 className="text-h2sm text-fg">Our partner companies</h2>
        <ul className="mt-8 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {partners.map((p) => (
            <li key={p.name} className="flex flex-col rounded-card border border-line bg-page p-6">
              {p.logo && (
                <Image src={p.logo} alt="" width={400} height={225} sizes="200px" className="mb-5 h-[76px] w-auto self-start rounded-lg object-contain" />
              )}
              <h3 className="text-[21px] leading-snug text-fg">{p.name}</h3>
              <p className="mt-2 flex-1 text-[17px] leading-relaxed">{p.what ?? 'More about this partner soon.'}</p>
              {p.url && (
                <ButtonLink href={p.url} external variant="ghost" className="mt-5">Visit their website</ButtonLink>
              )}
            </li>
          ))}
        </ul>
      </Section>
    </>
  );
}
