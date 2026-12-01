import { Link } from 'react-router-dom';
import { ArrowRight, ShieldCheck } from 'lucide-react';
import AppPreview from '../../components/marketing/AppPreview.jsx';
import CtaBand from '../../components/marketing/CtaBand.jsx';
import SectionHeading from '../../components/marketing/SectionHeading.jsx';
import Button from '../../components/ui/Button.jsx';
import { WORKFLOW } from '../../data/workflow.js';

const PREVIEW_BY_STEP = {
  extract: 'analysis',
  compliance: 'compliance',
  generate: 'bid',
  export: 'finance',
};

export default function HowItWorksPage() {
  return (
    <>
      <section className="border-b border-line bg-surface">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-16">
          <SectionHeading
            eyebrow="How it works"
            title="From a published RFP to an approval-locked export."
            description="Eight stages with explicit inputs, outputs and guardrails. The platform never skips a gate to save a click."
          />

          <ol className="mt-10 flex flex-wrap items-center gap-2 text-caption">
            {WORKFLOW.map((stage, index) => (
              <li key={stage.key} className="flex items-center gap-2">
                <a
                  href={`#stage-${stage.key}`}
                  className="rounded-full border border-line bg-bg px-3 py-1 text-fg-muted transition hover:border-line-strong hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <span className="tabular text-fg-subtle">{stage.step}</span> {stage.title}
                </a>
                {index < WORKFLOW.length - 1 && (
                  <ArrowRight size={12} className="text-fg-subtle" aria-hidden="true" />
                )}
              </li>
            ))}
          </ol>
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        {WORKFLOW.map((stage, index) => {
          const Icon = stage.icon;
          const preview = PREVIEW_BY_STEP[stage.key];
          return (
            <section
              key={stage.key}
              id={`stage-${stage.key}`}
              className="scroll-mt-24 border-b border-line py-10 last:border-b-0 sm:py-14"
            >
              <div className={`grid gap-8 ${preview ? 'lg:grid-cols-2 lg:gap-14' : ''}`}>
                <div>
                  <div className="flex items-center gap-3">
                    <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary-soft text-primary">
                      <Icon size={17} aria-hidden="true" />
                    </span>
                    <div>
                      <p className="text-eyebrow uppercase tracking-[0.08em] text-fg-subtle">
                        Stage {stage.step}
                      </p>
                      <h2 className="text-h3 text-fg">{stage.title}</h2>
                    </div>
                  </div>
                  <p className="mt-4 text-body font-medium text-fg-muted">{stage.summary}</p>
                  <p className="mt-2 text-sm leading-relaxed text-fg-muted">{stage.detail}</p>
                  <p className="mt-4 flex items-start gap-2 rounded-lg border border-line bg-surface px-3.5 py-2.5 text-caption text-fg-muted">
                    <ShieldCheck size={15} className="mt-0.5 shrink-0 text-success" aria-hidden="true" />
                    <span>
                      <span className="font-medium text-fg">Guardrail: </span>
                      {stage.guardrail}
                    </span>
                  </p>
                </div>

                {preview && (
                  <div className={index % 2 === 1 ? 'lg:order-first' : ''}>
                    <AppPreview variant={preview} />
                  </div>
                )}
              </div>
            </section>
          );
        })}
      </div>

      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="rounded-xl border border-line bg-surface p-6">
          <h2 className="text-h3 text-fg">What “approval” actually does</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            {[
              {
                title: 'It locks the text',
                body: 'An approved or ready-for-export bid cannot be edited until a reviewer reopens it.',
              },
              {
                title: 'It preserves the version',
                body: 'The approved revision is kept in bid history alongside the snapshots that preceded it.',
              },
              {
                title: 'It records the decision',
                body: 'The reviewer, timing and note are stored in the review history for that bid.',
              },
            ].map((item) => (
              <div key={item.title} className="rounded-lg border border-line bg-bg p-4">
                <p className="text-sm font-medium text-fg">{item.title}</p>
                <p className="mt-1 text-caption leading-relaxed text-fg-muted">{item.body}</p>
              </div>
            ))}
          </div>
          <div className="mt-6 flex flex-wrap gap-2">
            <Button as={Link} to="/features" variant="secondary" iconRight={ArrowRight}>
              Feature detail
            </Button>
            <Button as={Link} to="/pricing" variant="ghost" iconRight={ArrowRight}>
              Pricing structure
            </Button>
          </div>
        </div>
      </section>

      <CtaBand />
    </>
  );
}
