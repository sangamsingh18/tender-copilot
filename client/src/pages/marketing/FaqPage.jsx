import FaqAccordion from '../../components/marketing/FaqAccordion.jsx';
import CtaBand from '../../components/marketing/CtaBand.jsx';
import { FAQ_CATEGORIES } from '../../data/faq.js';

export default function FaqPage() {
  return (
    <>
      <section className="hero-wash border-b border-line bg-surface">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-16">
          <div className="max-w-3xl">
            <p className="eyebrow mb-2">FAQ</p>
            <h1 className="text-display text-fg">Straight answers on documents, AI, and approvals</h1>
            <p className="mt-4 text-body leading-relaxed text-fg-muted">
              Every answer below reflects how BidQuiver works in this deployment — including what
              the platform enforces and what remains a human decision.
            </p>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
        <div className="grid gap-10 lg:grid-cols-[220px_1fr]">
          <nav aria-label="FAQ categories" className="lg:sticky lg:top-24 lg:self-start">
            <p className="px-2.5 text-caption font-medium text-fg-subtle">Categories</p>
            <ul className="mt-3 space-y-1">
              {FAQ_CATEGORIES.map((category) => (
                <li key={category.key}>
                  <a
                    href={`#${category.key}`}
                    className="flex items-center justify-between rounded-lg px-2.5 py-2 text-caption text-fg-muted transition-colors hover:bg-bg-subtle hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    <span>{category.title}</span>
                    <span className="font-mono text-[11px] text-fg-subtle">{category.items.length}</span>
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
        title="Still evaluating BidQuiver for your team?"
        description="Explore every implemented capability and guardrail on the features page."
        secondaryLabel="Explore Features"
        secondaryTo="/features"
      />
    </>
  );
}
