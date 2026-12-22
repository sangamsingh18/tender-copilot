import { Link } from 'react-router-dom';
import { ArrowRight, Check, Minus } from 'lucide-react';
import CtaBand from '../../components/marketing/CtaBand.jsx';
import Button from '../../components/ui/Button.jsx';
import { SOLUTIONS } from '../../data/solutions.js';

export default function SolutionsPage() {
  return (
    <>
      <section className="hero-wash border-b border-line bg-surface">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-16">
          <div className="max-w-3xl">
            <p className="eyebrow mb-2">Solutions</p>
            <h1 className="text-display text-fg">One tender workflow adapted to your team</h1>
            <p className="mt-4 text-body leading-relaxed text-fg-muted">
              A focused consultancy and a national contractor answer the same RFP differently.
              BidQuiver keeps the underlying record, compliance rules, and approval gates
              consistent across every team type.
            </p>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        {SOLUTIONS.map((solution, index) => {
          const Icon = solution.icon;
          return (
            <section
              key={solution.key}
              id={solution.key}
              className="scroll-mt-24 border-b border-line py-12 last:border-b-0 sm:py-16"
            >
              <div className="grid gap-8 lg:grid-cols-2 lg:gap-14">
                <div>
                  <div className="flex items-center gap-3">
                    <span className="inline-flex rounded-lg border border-line bg-surface p-2 text-primary">
                      <Icon size={18} strokeWidth={1.6} aria-hidden="true" />
                    </span>
                    <span className="font-mono text-caption text-fg-subtle">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                  </div>
                  <h2 className="mt-4 text-h2 text-fg">{solution.name}</h2>
                  <p className="mt-2 text-body font-medium text-fg-muted">{solution.tagline}</p>
                  <p className="mt-3 text-sm leading-relaxed text-fg-muted">{solution.summary}</p>

                  <div className="mt-6 rounded-xl border border-line bg-surface p-4">
                    <p className="text-caption font-medium text-fg-subtle">Common friction</p>
                    <ul className="mt-2.5 space-y-2">
                      {solution.challenges.map((challenge) => (
                        <li key={challenge} className="flex items-start gap-2 text-caption text-fg-muted">
                          <Minus size={14} className="mt-0.5 shrink-0 text-danger" aria-hidden="true" />
                          {challenge}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="flex flex-col rounded-xl border border-line bg-surface p-6">
                  <p className="text-caption font-medium text-fg-subtle">How BidQuiver helps</p>
                  <ul className="mt-4 flex-1 space-y-3.5">
                    {solution.outcomes.map((outcome) => (
                      <li key={outcome} className="flex items-start gap-2.5">
                        <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary">
                          <Check size={12} strokeWidth={2.2} aria-hidden="true" />
                        </span>
                        <span className="text-sm leading-relaxed text-fg">{outcome}</span>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-6 border-t border-line pt-4">
                    <Button as={Link} to="/how-it-works" variant="secondary" size="sm" iconRight={ArrowRight}>
                      See the workflow
                    </Button>
                  </div>
                </div>
              </div>
            </section>
          );
        })}
      </div>

      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="rounded-xl border border-line bg-surface p-6">
          <h2 className="text-h3 text-fg">One workspace instead of disconnected tools</h2>
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-fg-muted">
            Tender records, requirement extraction, compliance assessments, risk findings, proposal
            drafting, review gates, financial schedules, and exports all read from the same stored
            data with no export-edit-reimport cycle between stages.
          </p>
        </div>
      </section>

      <CtaBand />
    </>
  );
}
