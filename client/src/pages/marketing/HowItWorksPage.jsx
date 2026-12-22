import { Link } from 'react-router-dom';
import { ArrowRight, ShieldCheck } from 'lucide-react';
import AppPreview from '../../components/marketing/AppPreview.jsx';
import CtaBand from '../../components/marketing/CtaBand.jsx';
import PageHero from '../../components/marketing/PageHero.jsx';
import ScrollReveal from '../../components/marketing/ScrollReveal.jsx';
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
      <PageHero
        eyebrow="How It Works"
        title="From published RFP to approval-locked export"
        description="Eight structured stages with explicit inputs, outputs, and guardrails. BidQuiver keeps a human decision at every approval gate."
      >
        <ol className="mt-9 flex flex-wrap items-center gap-2 text-caption">
          {WORKFLOW.map((stage, index) => (
            <li key={stage.key} className="flex items-center gap-2">
              <a
                href={`#stage-${stage.key}`}
                className="hero-pill transition-colors hover:border-primary/45 hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <span className="font-mono text-primary">{stage.step}</span> {stage.title}
              </a>
              {index < WORKFLOW.length - 1 && (
                <ArrowRight size={12} className="text-fg-subtle" aria-hidden="true" />
              )}
            </li>
          ))}
        </ol>
      </PageHero>

      <div className="marketing-section">
        {WORKFLOW.map((stage, index) => {
          const Icon = stage.icon;
          const preview = PREVIEW_BY_STEP[stage.key];
          return (
            <section
              key={stage.key}
              id={`stage-${stage.key}`}
              className="scroll-mt-24 border-b border-line py-12 last:border-b-0 sm:py-16"
            >
              <ScrollReveal className={`grid gap-8 lg:items-center ${preview ? 'lg:grid-cols-2 lg:gap-14' : ''}`}>
                <div>
                  <div className="flex items-center gap-3">
                    <span className="flex h-11 w-11 items-center justify-center rounded-2xl border border-primary/25 bg-primary-soft text-primary shadow-glow-sm">
                      <Icon size={19} strokeWidth={1.7} aria-hidden="true" />
                    </span>
                    <div>
                      <p className="font-mono text-caption text-primary">Stage {stage.step}</p>
                      <h2 className="font-display text-h3 tracking-[-0.015em] text-fg sm:text-xl">
                        {stage.title}
                      </h2>
                    </div>
                  </div>
                  <p className="mt-5 text-body font-medium text-fg">{stage.summary}</p>
                  <p className="mt-2 text-sm leading-relaxed text-fg-muted">{stage.detail}</p>
                  <p className="mt-5 flex items-start gap-2.5 rounded-2xl border border-line bg-surface/60 px-4 py-3.5 text-caption leading-relaxed text-fg-muted backdrop-blur-sm">
                    <ShieldCheck size={16} strokeWidth={1.7} className="mt-0.5 shrink-0 text-primary" aria-hidden="true" />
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
              </ScrollReveal>
            </section>
          );
        })}
      </div>

      <section className="marketing-section py-12 sm:py-16">
        <ScrollReveal className="glass-panel rounded-3xl p-7 sm:p-9">
          <h2 className="font-display text-h3 text-fg sm:text-xl">What approval locking enforces</h2>
          <div className="mt-5 grid gap-4 sm:grid-cols-3">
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
              <div key={item.title} className="rounded-2xl border border-line bg-bg/70 p-4">
                <p className="text-sm font-medium text-fg">{item.title}</p>
                <p className="mt-1.5 text-caption leading-relaxed text-fg-muted">{item.body}</p>
              </div>
            ))}
          </div>
          <div className="mt-7 flex flex-wrap gap-2">
            <Button as={Link} to="/features" className="btn-pill px-5" iconRight={ArrowRight}>
              Explore Features
            </Button>
            <Button as={Link} to="/pricing" variant="ghost" className="btn-pill px-5" iconRight={ArrowRight}>
              View Pricing
            </Button>
          </div>
        </ScrollReveal>
      </section>

      <CtaBand />
    </>
  );
}
