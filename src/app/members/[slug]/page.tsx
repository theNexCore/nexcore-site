import { members as records } from '@/data/members';
import { otherCompanies } from '@/lib/profiles';
import { slugify } from '@/lib/slug';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { buildMetadata } from '@/lib/seo';
import { Section, Eyebrow } from '@/components/Section';
import { EventCard } from '@/components/events/EventCard';
import { getEventsByHost } from '@/lib/events-server';

// Hosted events drop off once they pass; match the events pages' refresh.
export const revalidate = 300;
import { JsonLd } from '@/components/JsonLd';
import { ButtonLink } from '@/components/Button';
import { MemberDetail } from '@/components/members/MemberDetail';
import { getMembers, getMemberBySlug, memberJsonLd } from '@/lib/members-server';
import { memberSince } from '@/lib/members';

export async function generateStaticParams() {
  const { members } = await getMembers();
  return members.map((m) => ({ slug: m.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const member = await getMemberBySlug(slug);
  if (!member) {
    return buildMetadata({
      title: 'Member not found',
      description: '',
      path: '/members',
      noIndex: true,
    });
  }

  const description =
    member.desc.replace(/\s+/g, ' ').trim().slice(0, 200) ||
    `${member.business} — ${memberSince(member)} at NexCore in South St. Louis County.`;

  return buildMetadata({
    title: member.contactName ? `${member.contactName} — ${member.business}` : member.business,
    description,
    path: `/members/${member.slug}`,
    // The logo is the sharper social card; the photo is the fallback.
    image: member.logo?.src ?? member.photo?.src ?? '/og/default.png',
    type: 'article',
  });
}

/**
 * A member's own page. Renders exactly the same card as the directory modal,
 * so a shared link and an in-page click show the same thing.
 */
export default async function MemberPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const member = await getMemberBySlug(slug);
  if (!member) notFound();

  const record = records.find((m) => slugify(m.slug || m.business) === member.slug);
  const [hosting, companies] = await Promise.all([getEventsByHost(member.slug), otherCompanies(record ? [record.contact.email, record.company.email] : [])]);

  return (
    <>
      <JsonLd data={memberJsonLd(member)} />

      <Section>
        <Link href="/members" className="font-inter text-[16px] text-link hover:text-fg">
          ← Member directory
        </Link>

        <div className="mt-8">
          <MemberDetail member={member} as="page" />
        </div>
        {companies.length > 0 && (
          <div className="mt-12">
            <h2 className="text-h2xs text-fg">{member.firstName ? `${member.firstName} also runs` : 'Also part of the family'}</h2>
            <ul className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {companies.map((c) => <li key={c.name} className="rounded-card border border-line bg-page p-6"><h3 className="break-words text-[21px] leading-snug text-fg">{c.name}</h3>{c.what && <p className="mt-2 break-words text-[17px] leading-relaxed">{c.what}</p>}{c.site && <a href={c.site} target="_blank" rel="noopener noreferrer nofollow" className="mt-2 inline-flex min-h-[48px] items-center text-[17px] font-semibold text-link underline underline-offset-4">Visit their website</a>}</li>)}
            </ul>
          </div>
        )}
      </Section>

      {hosting.length > 0 && (
        <Section tone="lift">
          <Eyebrow>UPCOMING AT NEXCORE</Eyebrow>
          <h2 className="font-sora text-h3 font-semibold text-fg">
            Events led by <span className="o">{member.contactName || member.business}</span>
          </h2>
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {hosting.map((e) => (
              <EventCard key={e.slug} event={e} />
            ))}
          </div>
        </Section>
      )}

      <Section tone={hosting.length > 0 ? 'ink' : 'lift'} width="prose" className="text-center">
        <h2 className="font-sora text-h3 font-semibold text-fg">
          Find more <span className="o">NexCore members</span>.
        </h2>
        <p className="mt-4 font-inter text-[16px] leading-relaxed text-body">
          Search the full directory by name or category.
        </p>
        <ButtonLink href="/members" variant="ghost" className="mt-7">
          Browse the directory →
        </ButtonLink>
      </Section>
    </>
  );
}
