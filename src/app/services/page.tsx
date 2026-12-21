import { buildMetadata } from '@/lib/seo';
import { Section } from '@/components/Section';
import { Container } from '@/components/Container';
import { ButtonLink } from '@/components/Button';
import { GrowthBand } from '@/components/GrowthBand';
import { site } from '@/data/site';

export const metadata = buildMetadata({
  title: 'Technology & Business Services',
  description:
    'Websites, AI and automation, phone answering, mail, social media, registered agent service and business launch support from NexCore in St. Louis.',
  path: '/services',
});

const services = [
  { id: 'web-digital', title: 'Web & Digital', body: 'Full website builds, hosting, email accounts, social media and the video to go with it.', items: ['Websites and hosting', 'Social media accounts', 'Email and Google Workspace', 'Video, photos and podcasts'], proof: '502 websites built for our partners, as of August 2026.' },
  { id: 'ai-automation', title: 'AI & Automation', body: 'Not AI for the sake of AI. Practical tools that take the repetitive work off your plate.', items: ['AI assistants', 'Automated follow-up and scheduling', 'Connecting the systems you already use'], proof: 'If we don’t have the right tool, we find it or we build it.' },
  { id: 'business-support', title: 'Business Support', body: 'The day-to-day work of running a business, handled by people you can walk in and talk to.', items: ['Phone answering', 'Documents and records', 'Administrative support', 'Registered agent service'], proof: 'More than 67,000 calls answered for our partners every year.' },
  { id: 'virtual-solutions', title: 'Virtual Solutions', body: 'Everything an established business has, without renting an office.', items: ['A real business address and suite number', 'Mail handling, scanning and forwarding', 'A business phone number'], proof: 'A Virtual Membership is $99 a month.' },
  { id: 'launch-growth', title: 'Launch & Growth', body: 'Get it started, get it stable, then get it growing. We stay with you through all of it.', items: ['Business launch support', 'Growth support', 'The right introductions'], proof: '275 brand-new businesses launched.' },
];

export default function ServicesPage() {
  return (
    <>
      <section className="border-b border-line bg-panel">
        <Container className="py-10 md:py-20">
          <h1 className="max-w-4xl text-balance text-h2 text-fg">Whatever your business needs next, start here.</h1>
          <p className="mt-5 max-w-2xl text-[19px] leading-relaxed">
            You don&rsquo;t need another hundred tools. You need the right ones, and someone to call. You don&rsquo;t have to be a member to ask.
          </p>
          <div className="mt-7 flex flex-col gap-3 sm:flex-row">
            <ButtonLink href="/contact" size="lg">Tell us what you need</ButtonLink>
            <ButtonLink href={`tel:${site.phones[1].tel}`} variant="ghost" size="lg">Call {site.phones[1].number}</ButtonLink>
          </div>
        </Container>
      </section>

      <Section className="!py-6 md:!py-10">
        {services.map((s) => (
          <article key={s.id} id={s.id} className="grid gap-5 border-b border-line py-10 last:border-0 lg:grid-cols-[1fr_1fr] lg:gap-16 lg:py-14">
            <div>
              <h2 className="text-h2xs text-fg">{s.title}</h2>
              <p className="mt-4 text-[19px] leading-relaxed">{s.body}</p>
              <p className="mt-4 text-[17px] font-semibold text-link">{s.proof}</p>
            </div>
            <div>
              <ul className="space-y-3 text-[19px] leading-snug text-fg">
                {s.items.map((i) => (
                  <li key={i} className="flex gap-3"><span aria-hidden="true" className="mt-[9px] h-2.5 w-2.5 shrink-0 rounded-full bg-sky" />{i}</li>
                ))}
              </ul>
              <ButtonLink href="/contact" variant="ghost" className="mt-6 w-full sm:w-auto">Ask about {s.title}</ButtonLink>
            </div>
          </article>
        ))}
      </Section>

      <Section tone="navy">
        <h2 className="max-w-3xl text-balance text-h2xs text-fg">No matter where you are, we&rsquo;re there every step of the way.</h2>
        <GrowthBand className="mt-9" />
      </Section>

      <Section>
        <div className="max-w-3xl">
          <h2 className="text-h2sm text-fg">Find. Test. Refine. Curate.</h2>
          <div className="prose-nex mt-6 !text-[19px]">
            <p>We&rsquo;re not interested in building software just because it doesn&rsquo;t exist. We&rsquo;re interested in solving problems.</p>
            <p>Sometimes that means creating something ourselves. Sometimes it means partnering with the best people already doing it. And sometimes the next great idea comes from one of our own members.</p>
            <p><strong>Our responsibility is simple: find the best solution, then earn your trust with it.</strong></p>
          </div>
        </div>
      </Section>
    </>
  );
}
