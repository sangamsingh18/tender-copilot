import { Link } from 'react-router-dom';
import { ArrowRight, Check, Minus } from 'lucide-react';
import CtaBand from '../../components/marketing/CtaBand.jsx';
import PageHero from '../../components/marketing/PageHero.jsx';
import ScrollReveal from '../../components/marketing/ScrollReveal.jsx';
import Button from '../../components/ui/Button.jsx';
import { SOLUTIONS } from '../../data/solutions.js';

export default function SolutionsPage() {
  return (
    <>
      <PageHero
        eyebrow="Solutions"
        title="One tender workflow adapted to your team"
        description="A focused consultancy and a national contractor answer the same RFP differently. BidQuiver keeps the underlying record, compliance rules, and approval gates consistent across every team type."
      >
        <div className="mt-8 flex flex-wrap gap-2">
          {SOLUTIONS.map((solution) => (
            <a
              key={solution.key}
              href={`#${solution.key}`}
              className="hero-pill transition-colors hover:border-primary/45 hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              {solution.name}
            </a>
          ))}
        </div>
      </PageHero>

      <div className="marketing-section">
        {SOLUTIONS.map((solution, index) => {
          const Icon = solution.icon;
          return (
            <section
              key={solution.key}
              id={solution.key}
              className="scroll-mt-24 border-b border-line py-14 last:border-b-0 sm:py-20"
            >
              <ScrollReveal className="grid gap-8 lg:grid-cols-2 lg:gap-14">
                <div>
                  <div className="flex items-center gap-3">
                    <span className="inline-flex rounded-xl border border-primary/25 bg-primary-soft p-2.5 text-primary">
                      <Icon size={19} strokeWidth={1.7} aria-hidden="true" />
                    </span>
                    <span className="font-mono text-caption text-fg-subtle">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                  </div>
                  <h2 className="font-display mt-5 text-h2 tracking-[-0.025em] text-fg sm:text-[2rem] sm:leading-[1.18]">
                    {solution.name}
                  </h2>
                  <p className="mt-2 text-body font-medium text-fg-muted">{solution.tagline}</p>
                  <p className="mt-3 text-sm leading-relaxed text-fg-muted">{solution.summary}</p>

                  <div className="mt-7 rounded-2xl border border-line bg-bg-subtle/60 p-5">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-fg-subtle">
                      Common friction
                    </p>
                    <ul className="mt-3.5 space-y-2.5">
                      {solution.challenges.map((challenge) => (
                        <li key={challenge} className="flex items-start gap-2.5 text-caption text-fg-muted">
                          <Minus size={14} className="mt-0.5 shrink-0 text-danger" aria-hidden="true" />
                          {challenge}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="relative flex flex-col overflow-hidden rounded-2xl border border-line bg-surface p-6 sm:p-8">
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-[#38BDF8]/70 via-[#7DD3FC]/60 to-transparent"
                  />
                  <div className="relative flex flex-1 flex-col">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-primary">
                      How BidQuiver helps
                    </p>
                    <ul className="mt-5 flex-1 space-y-4">
                      {solution.outcomes.map((outcome) => (
                        <li key={outcome} className="flex items-start gap-3">
                          <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary">
                            <Check size={12} strokeWidth={2.2} aria-hidden="true" />
                          </span>
                          <span className="text-sm leading-relaxed text-fg">{outcome}</span>
                        </li>
                      ))}
                    </ul>
                    <div className="mt-7 border-t border-line pt-5">
                      <Button as={Link} to="/how-it-works" variant="secondary" size="sm" className="btn-pill px-4" iconRight={ArrowRight}>
                        See the workflow
                      </Button>
                    </div>
                  </div>
                </div>
              </ScrollReveal>
            </section>
          );
        })}
      </div>

      <section className="marketing-section py-12 sm:py-16">
        <ScrollReveal className="glass-panel rounded-2xl p-7 sm:p-9">
          <h2 className="font-display text-h3 text-fg">One workspace instead of disconnected tools</h2>
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-fg-muted">
            Tender records, requirement extraction, compliance assessments, risk findings, proposal
            drafting, review gates, financial schedules, and exports all read from the same stored
            data with no export-edit-reimport cycle between stages.
          </p>
        </ScrollReveal>
      </section>

      <CtaBand />
    </>
  );
}
