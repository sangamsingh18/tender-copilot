import { Link } from 'react-router-dom';
import { ArrowRight, ShieldCheck } from 'lucide-react';
import AppPreview from '../../components/marketing/AppPreview.jsx';
import CtaBand from '../../components/marketing/CtaBand.jsx';
import Button from '../../components/ui/Button.jsx';
import { WORKFLOW } from '../../data/workflow.js';

const PREVIEW_BY_STEP = {
  extract: 'analysis',
  risk: 'risk',
  compliance: 'compliance',
  generate: 'bid',
  export: 'finance',
};

export default function HowItWorksPage() {
  return (
    <>
      <section className="hero-wash border-b border-line bg-surface">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-16">
          <div className="max-w-3xl">
            <p className="eyebrow mb-2">How It Works</p>
            <h1 className="text-display text-fg">From published RFP to approval-locked export</h1>
            <p className="mt-4 text-body leading-relaxed text-fg-muted">
              Eight structured stages with explicit inputs, outputs, and guardrails. BidQuiver
              keeps a human decision at every approval gate.
            </p>
          </div>

          <ol className="mt-10 flex flex-wrap items-center gap-2 text-caption">
            {WORKFLOW.map((stage, index) => (
              <li key={stage.key} className="flex items-center gap-2">
                <a
                  href={`#stage-${stage.key}`}
                  className="rounded-lg border border-line bg-bg px-3 py-1.5 text-fg-muted transition-colors hover:border-line-strong hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <span className="font-mono text-primary">{stage.step}</span> {stage.title}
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
              <div className={`grid gap-8 lg:items-center ${preview ? 'lg:grid-cols-2 lg:gap-14' : ''}`}>
                <div>
                  <div className="flex items-center gap-3">
                    <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-surface text-primary">
                      <Icon size={17} strokeWidth={1.6} aria-hidden="true" />
                    </span>
                    <div>
                      <p className="font-mono text-caption text-primary">Stage {stage.step}</p>
                      <h2 className="text-h3 text-fg">{stage.title}</h2>
                    </div>
                  </div>
                  <p className="mt-4 text-body font-medium text-fg">{stage.summary}</p>
                  <p className="mt-2 text-sm leading-relaxed text-fg-muted">{stage.detail}</p>
                  <p className="mt-4 flex items-start gap-2.5 rounded-lg border border-line bg-surface px-4 py-3 text-caption text-fg-muted">
                    <ShieldCheck size={16} strokeWidth={1.6} className="mt-0.5 shrink-0 text-primary" aria-hidden="true" />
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
          <h2 className="text-h3 text-fg">What approval locking enforces</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            {[
              {
                title: 'It locks editing',
                body: 'An approved or ready-for-export bid cannot be modified until a reviewer deliberately reopens it.',
              },
              {
                title: 'It preserves the snapshot',
                body: 'The approved revision remains stored in version history alongside every prior draft.',
              },
              {
                title: 'It records the decision',
                body: 'Reviewer identity, timestamp, and review note are persisted in the bid history.',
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
              Explore Features
            </Button>
            <Button as={Link} to="/pricing" variant="ghost" iconRight={ArrowRight}>
              View Pricing
            </Button>
          </div>
        </div>
      </section>

      <CtaBand />
    </>
  );
}
