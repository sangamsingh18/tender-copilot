import { Link } from 'react-router-dom';
import { ArrowRight, Check, Minus } from 'lucide-react';
import CtaBand from '../../components/marketing/CtaBand.jsx';
import SectionHeading from '../../components/marketing/SectionHeading.jsx';
import Button from '../../components/ui/Button.jsx';
import { SOLUTIONS } from '../../data/solutions.js';

export default function SolutionsPage() {
  return (
    <>
      <section className="border-b border-line bg-surface">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-16">
          <SectionHeading
            eyebrow="Solutions"
            title="The same platform, applied to different bid realities."
            description="A five-person consultancy and a national contractor answer the same RFP differently. The workflow stays consistent; the emphasis changes."
          />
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
              <div className="grid gap-8 lg:grid-cols-[1fr_1fr] lg:gap-14">
                <div>
                  <div className="flex items-center gap-3">
                    <span className="inline-flex rounded-lg bg-primary-soft p-2 text-primary">
                      <Icon size={18} aria-hidden="true" />
                    </span>
                    <span className="text-eyebrow uppercase tracking-[0.08em] text-fg-subtle">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                  </div>
                  <h2 className="mt-4 text-h2 text-fg">{solution.name}</h2>
                  <p className="mt-2 text-body font-medium text-fg-muted">{solution.tagline}</p>
                  <p className="mt-3 text-sm leading-relaxed text-fg-muted">{solution.summary}</p>

                  <div className="mt-6 rounded-xl border border-line bg-surface p-4">
                    <p className="text-eyebrow uppercase tracking-[0.08em] text-fg-subtle">Typical friction</p>
                    <ul className="mt-2.5 space-y-1.5">
                      {solution.challenges.map((challenge) => (
                        <li key={challenge} className="flex items-start gap-2 text-caption text-fg-muted">
                          <Minus size={13} className="mt-0.5 shrink-0 text-danger" aria-hidden="true" />
                          {challenge}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="rounded-xl border border-line bg-surface p-5 sm:p-6">
                  <p className="text-eyebrow uppercase tracking-[0.08em] text-fg-subtle">What the platform changes</p>
                  <ul className="mt-3 space-y-3">
                    {solution.outcomes.map((outcome) => (
                      <li key={outcome} className="flex items-start gap-2.5">
                        <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-success-soft text-success">
                          <Check size={12} aria-hidden="true" />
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
        <div className="rounded-xl border border-line bg-surface-muted p-6">
          <h2 className="text-h3 text-fg">One workspace, not five tools</h2>
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-fg-muted">
            Tender records, requirement extraction, compliance, risk, generation, review, financials and
            exports all read from the same stored data. There is no export-edit-reimport loop between
            stages, and every screen reflects the same state.
          </p>
        </div>
      </section>

      <CtaBand />
    </>
  );
}
