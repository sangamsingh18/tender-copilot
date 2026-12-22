import FaqAccordion from '../../components/marketing/FaqAccordion.jsx';
import CtaBand from '../../components/marketing/CtaBand.jsx';
import PageHero from '../../components/marketing/PageHero.jsx';
import ScrollReveal from '../../components/marketing/ScrollReveal.jsx';
import { FAQ_CATEGORIES } from '../../data/faq.js';

export default function FaqPage() {
  return (
    <>
      <PageHero
        eyebrow="FAQ"
        title="Straight answers on documents, AI, and approvals"
        description="Every answer below reflects how BidQuiver works in this deployment — including what the platform enforces and what remains a human decision."
      />

      <div className="marketing-section py-14 sm:py-20">
        <div className="grid gap-10 lg:grid-cols-[220px_1fr]">
          <nav aria-label="FAQ categories" className="lg:sticky lg:top-24 lg:self-start">
            <div className="rounded-xl border border-line bg-surface p-3 shadow-xs">
              <p className="px-2.5 pb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-fg-subtle">
                Categories
              </p>
              <ul className="space-y-1">
                {FAQ_CATEGORIES.map((category) => (
                  <li key={category.key}>
                    <a
                      href={`#${category.key}`}
                      className="flex items-center justify-between rounded-xl px-2.5 py-2 text-caption text-fg-muted transition-colors hover:bg-primary-soft/40 hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    >
                      <span>{category.title}</span>
                      <span className="font-mono text-[11px] text-fg-subtle">{category.items.length}</span>
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </nav>

          <div className="space-y-14">
            {FAQ_CATEGORIES.map((category, index) => (
              <ScrollReveal as="section" key={category.key} id={category.key} delay={index * 40} className="scroll-mt-24">
                <h2 className="font-display text-h2 tracking-[-0.025em] text-fg">{category.title}</h2>
                <FaqAccordion items={category.items} className="mt-5" />
              </ScrollReveal>
            ))}
          </div>
        </div>
      </div>

      <CtaBand
        title="Still evaluating BidQuiver for your team?"
        description="Explore every implemented capability and guardrail on the features page."
        secondaryLabel="Explore Features"
        secondaryTo="/features"
      />
    </>
  );
}
