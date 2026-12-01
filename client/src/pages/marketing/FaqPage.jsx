import FaqAccordion from '../../components/marketing/FaqAccordion.jsx';
import CtaBand from '../../components/marketing/CtaBand.jsx';
import SectionHeading from '../../components/marketing/SectionHeading.jsx';
import { FAQ_CATEGORIES } from '../../data/faq.js';

export default function FaqPage() {
  return (
    <>
      <section className="border-b border-line bg-surface">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-16">
          <SectionHeading
            eyebrow="FAQ"
            title="Straight answers about documents, AI and approvals."
            description="If a capability is not implemented, it is not described as available. These answers reflect the behaviour of this deployment."
          />
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="grid gap-10 lg:grid-cols-[220px_1fr]">
          <nav aria-label="FAQ categories" className="lg:sticky lg:top-24 lg:self-start">
            <p className="text-eyebrow uppercase tracking-[0.08em] text-fg-subtle">Categories</p>
            <ul className="mt-3 space-y-1">
              {FAQ_CATEGORIES.map((category) => (
                <li key={category.key}>
                  <a
                    href={`#${category.key}`}
                    className="block rounded-lg px-2.5 py-1.5 text-caption text-fg-muted transition hover:bg-bg-subtle hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    {category.title}
                    <span className="ml-1.5 text-fg-subtle">({category.items.length})</span>
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <div className="space-y-12">
            {FAQ_CATEGORIES.map((category) => (
              <section key={category.key} id={category.key} className="scroll-mt-24">
                <h2 className="text-h2 text-fg">{category.title}</h2>
                <FaqAccordion items={category.items} className="mt-4" />
              </section>
            ))}
          </div>
        </div>
      </div>

      <CtaBand
        title="Still deciding whether it fits your process?"
        description="The feature pages describe the same behaviour in more detail, including the guardrails."
        secondaryLabel="See features"
        secondaryTo="/features"
      />
    </>
  );
}
