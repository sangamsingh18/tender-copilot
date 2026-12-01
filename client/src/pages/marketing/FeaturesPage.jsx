import { Link } from 'react-router-dom';
import { ArrowRight, Check } from 'lucide-react';
import AppPreview from '../../components/marketing/AppPreview.jsx';
import CtaBand from '../../components/marketing/CtaBand.jsx';
import SectionHeading from '../../components/marketing/SectionHeading.jsx';
import Button from '../../components/ui/Button.jsx';
import { FEATURES } from '../../data/features.js';

const BENEFITS = {
  'tender-analysis': 'Answer the document, not your memory of it.',
  'knowledge-base': 'Stop rebuilding the same evidence for every bid.',
  'document-processing': 'Know which pages are reliable before you rely on them.',
  requirements: 'Give reviewers a checklist instead of a 200-page PDF.',
  'bid-generation': 'Start from a complete draft that admits what it does not know.',
  'proposal-builder': 'Every submission follows the same professional structure.',
  compliance: 'Decline unwinnable bids early, on evidence.',
  risk: 'Price the exposure that the tender text actually creates.',
  financial: 'Submit numbers that reconcile line by line.',
  review: 'Make approval a recorded decision, not an email.',
  versions: 'Recover any revision without guessing.',
  exports: 'Produce the submission package without reformatting.',
};

const PREVIEWS = {
  'tender-analysis': 'analysis',
  compliance: 'compliance',
  'bid-generation': 'bid',
  financial: 'finance',
};

export default function FeaturesPage() {
  return (
    <>
      <section className="border-b border-line bg-surface">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-16">
          <SectionHeading
            eyebrow="Features"
            title="Twelve capabilities, one tender record."
            description="Each capability below is implemented in this platform and operates on the same tender, the same evidence base and the same approval rules. Nothing here is a roadmap item."
          />
          <div className="mt-8 flex flex-wrap gap-2">
            {FEATURES.map((feature) => (
              <a
                key={feature.key}
                href={`#${feature.key}`}
                className="rounded-full border border-line bg-bg px-3 py-1 text-caption text-fg-muted transition hover:border-line-strong hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                {feature.title}
              </a>
            ))}
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        {FEATURES.map((feature, index) => {
          const Icon = feature.icon;
          const preview = PREVIEWS[feature.key];
          return (
            <section
              key={feature.key}
              id={feature.key}
              className="scroll-mt-24 border-b border-line py-12 last:border-b-0 sm:py-16"
            >
              <div
                className={`grid gap-8 lg:items-start ${
                  preview ? 'lg:grid-cols-2 lg:gap-12' : 'lg:grid-cols-[0.8fr_1.2fr] lg:gap-12'
                }`}
              >
                <div className={preview && index % 2 === 1 ? 'lg:order-2' : ''}>
                  <div className="flex items-center gap-3">
                    <span className="inline-flex rounded-lg bg-primary-soft p-2 text-primary">
                      <Icon size={18} aria-hidden="true" />
                    </span>
                    <span className="text-eyebrow uppercase tracking-[0.08em] text-fg-subtle">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                  </div>
                  <h2 className="mt-4 text-h2 text-fg">{feature.title}</h2>
                  <p className="mt-3 text-body leading-relaxed text-fg-muted">{feature.detail}</p>
                  <ul className="mt-5 grid gap-2 sm:grid-cols-2">
                    {feature.bullets.map((bullet) => (
                      <li key={bullet} className="flex items-start gap-2 text-caption text-fg-muted">
                        <Check size={14} className="mt-0.5 shrink-0 text-success" aria-hidden="true" />
                        {bullet}
                      </li>
                    ))}
                  </ul>
                  <p className="mt-5 rounded-lg border border-line bg-surface-muted px-3.5 py-2.5 text-caption text-fg-muted">
                    <span className="font-medium text-fg">Why it matters: </span>
                    {BENEFITS[feature.key]}
                  </p>
                </div>

                <div className={preview && index % 2 === 1 ? 'lg:order-1' : ''}>
                  {preview ? (
                    <AppPreview variant={preview} />
                  ) : (
                    <div className="rounded-xl border border-line bg-surface p-5">
                      <p className="text-sm font-semibold text-fg">{feature.summary}</p>
                      <div className="mt-4 space-y-2.5">
                        {[72, 100, 88, 96, 64].map((width, row) => (
                          <div key={row} className="flex items-center gap-2">
                            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-line-strong" aria-hidden="true" />
                            <span
                              className="h-1.5 rounded-full bg-line"
                              style={{ width: `${width}%` }}
                              aria-hidden="true"
                            />
                          </div>
                        ))}
                      </div>
                      <p className="mt-4 text-[11px] text-fg-subtle">Sample document structure</p>
                    </div>
                  )}
                </div>
              </div>
            </section>
          );
        })}
      </div>

      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-line bg-surface p-6">
          <div>
            <h2 className="text-h3 text-fg">See how these capabilities sequence together</h2>
            <p className="mt-1 text-caption text-fg-muted">
              The workflow page walks through all eight stages with their guardrails.
            </p>
          </div>
          <div className="flex gap-2">
            <Button as={Link} to="/how-it-works" iconRight={ArrowRight}>
              How it works
            </Button>
            <Button as={Link} to="/pricing" variant="secondary">
              Pricing
            </Button>
          </div>
        </div>
      </section>

      <CtaBand />
    </>
  );
}
