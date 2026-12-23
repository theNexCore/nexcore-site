import { Check } from 'lucide-react';
import { buildMetadata } from '@/lib/seo';
import { Section } from '@/components/Section';
import { Container } from '@/components/Container';
import { ButtonLink } from '@/components/Button';
import { GrowthWheel } from '@/components/GrowthWheel';
import { site } from '@/data/site';

export const metadata = buildMetadata({
  title: 'Technology & Business Services',
  description:
    'Websites, graphic design, printing, AI and automation, phone answering, mail, social media, registered agent service and business launch support from NexCore in St. Louis.',
  path: '/services',
});

const services = [
  { id: 'web-digital', title: 'Web & Digital', body: 'Full website builds, hosting, email accounts, social media and the video to go with it.', items: ['Websites and hosting', 'Social media accounts', 'Email and Google Workspace', 'Video, photos and podcasts'], proof: 'Nearly 600 websites built for our partners.' },
  { id: 'design-print', title: 'Design & Print', body: 'How you look on paper, on a shirt and on the wall.', items: ['Graphic design', 'Printing services', 'Promotional products'] },
  { id: 'ai-automation', title: 'AI & Automation', body: 'Not AI for the sake of AI. Practical tools that take the repetitive work off your plate.', items: ['AI assistants', 'Automated follow-up and scheduling', 'Project management setup and integration', 'Connecting the systems you already use'], proof: 'If we don’t have the right tool, we find it or we build it.' },
  { id: 'business-support', title: 'Business Support', body: 'The day-to-day work of running a business, handled by people you can walk in and talk to.', items: ['Phone answering', 'Administrative support', 'Documents and records', 'A library of legal forms', 'Registered agent service'], proof: 'More than 67,000 calls answered for our partners every year.' },
  { id: 'virtual-solutions', title: 'Virtual Solutions', body: 'Everything an established business has, without having an office.', items: ['A real business address and suite number', 'Mail handling, scanning and forwarding', 'A business phone number'] },
  { id: 'launch-growth', title: 'Launch & Growth', body: 'Get it started, get it stable, then get it growing. We stay with you through all of it.', items: ['Business launch support', 'Growth support', 'The right introductions'], proof: '275 brand-new businesses launched.' },
];

export default function ServicesPage() {
  return (
    <>
      <section className="on-navy vivid">
        <Container className="grid items-center gap-10 py-10 md:py-16 lg:grid-cols-[1.1fr_1fr] lg:gap-16">
          <div>
            <h1 className="text-balance text-h2 text-fg">Whatever your business needs next, start here.</h1>
            <p className="mt-5 max-w-2xl text-[19px] leading-relaxed">
              You don&rsquo;t need another hundred tools. You need the right ones, and someone to call. You don&rsquo;t have to be a member to ask.
            </p>
            <div className="mt-7 flex flex-col gap-3 sm:flex-row">
              <ButtonLink href="/contact" size="lg">Tell us what you need</ButtonLink>
              <ButtonLink href={`tel:${site.phones[1].tel}`} variant="ghost" size="lg">Call {site.phones[1].number}</ButtonLink>
            </div>
          </div>
          <GrowthWheel />
        </Container>
      </section>

      <Section>
        <div className="hues grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {services.map((s) => (
            <article key={s.id} id={s.id} className="flex scroll-mt-28 flex-col rounded-card p-7">
              <h2 className="text-[26px] leading-tight text-fg">{s.title}</h2>
              <p className="mt-3 text-[18px] leading-relaxed">{s.body}</p>
              <ul className="mt-5 space-y-2.5 text-[18px] leading-snug text-fg">
                {s.items.map((i) => <li key={i} className="flex gap-3"><Check aria-hidden="true" size={22} strokeWidth={3} className="mt-px shrink-0 text-red" />{i}</li>)}
              </ul>
              {s.proof && <p className="mt-5 text-[17px] font-semibold text-fg">{s.proof}</p>}
              <div className="mt-auto pt-6"><ButtonLink href="/contact" variant="ghost" className="w-full">Ask about {s.title}</ButtonLink></div>
            </article>
          ))}
        </div>
      </Section>

      <Section className="!pt-0">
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
