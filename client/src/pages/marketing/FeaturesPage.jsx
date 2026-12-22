import { Link } from 'react-router-dom';
import { ArrowRight, Check } from 'lucide-react';
import AppPreview from '../../components/marketing/AppPreview.jsx';
import CtaBand from '../../components/marketing/CtaBand.jsx';
import SectionHeading from '../../components/marketing/SectionHeading.jsx';
import Button from '../../components/ui/Button.jsx';
import { FEATURES } from '../../data/features.js';

const BENEFITS = {
  'tender-analysis': 'Respond to what the document actually specifies, with traceable provenance.',
  'document-processing': 'Spot scanned or low-quality pages before relying on extracted text.',
  requirements: 'Give reviewers an organized checklist instead of hundreds of raw PDF pages.',
  'tender-chat': 'Locate exact obligations across uploaded files in seconds with streamed answers.',
  citations: 'Verify every cited claim against its source page and excerpt without switching apps.',
  compliance: 'Identify eligibility gaps early before committing drafting resources.',
  risk: 'Account for contractual, financial, and delivery exposure during qualification.',
  'bid-generation': 'Begin with a complete grounded draft that surfaces missing facts honestly.',
  versions: 'Protect approved text and inspect exactly what changed between revisions.',
  'knowledge-base': 'Reuse verified company credentials and past projects across every bid.',
  financial: 'Submit itemized commercial totals computed accurately on the server.',
  governance: 'Maintain clear access boundaries, scoring controls, and recorded audit trails.',
};

const PREVIEWS = {
  'tender-analysis': 'analysis',
  compliance: 'compliance',
  risk: 'risk',
  'bid-generation': 'bid',
  financial: 'finance',
};

export default function FeaturesPage() {
  return (
    <>
      <section className="hero-wash border-b border-line bg-surface">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-16">
          <div className="max-w-3xl">
            <p className="eyebrow mb-2">Features</p>
            <h1 className="text-display text-fg">Twelve capabilities on one tender record</h1>
            <p className="mt-4 text-body leading-relaxed text-fg-muted">
              Every capability listed here is implemented in BidQuiver and operates on the same
              stored tenders, company evidence base, and API-enforced approval rules.
            </p>
          </div>
          <div className="mt-8 flex flex-wrap gap-2">
            {FEATURES.map((feature) => (
              <a
                key={feature.key}
                href={`#${feature.key}`}
                className="rounded-lg border border-line bg-bg px-3 py-1.5 text-caption text-fg-muted transition-colors hover:border-line-strong hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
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
                  preview ? 'lg:grid-cols-2 lg:gap-12' : 'lg:grid-cols-[0.85fr_1.15fr] lg:gap-12'
                }`}
              >
                <div className={preview && index % 2 === 1 ? 'lg:order-2' : ''}>
                  <div className="flex items-center gap-3">
                    <span className="inline-flex rounded-lg border border-line bg-surface p-2 text-primary">
                      <Icon size={18} strokeWidth={1.6} aria-hidden="true" />
                    </span>
                    <span className="font-mono text-caption text-fg-subtle">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                  </div>
                  <h2 className="mt-4 text-h2 text-fg">{feature.title}</h2>
                  <p className="mt-3 text-body leading-relaxed text-fg-muted">{feature.detail}</p>
                  <ul className="mt-5 grid gap-2 sm:grid-cols-2">
                    {feature.bullets.map((bullet) => (
                      <li key={bullet} className="flex items-start gap-2 text-caption text-fg-muted">
                        <Check size={14} className="mt-0.5 shrink-0 text-primary" aria-hidden="true" />
                        {bullet}
                      </li>
                    ))}
                  </ul>
                  <p className="mt-5 rounded-lg border border-line bg-surface px-4 py-3 text-caption text-fg-muted">
                    <span className="font-medium text-fg">Practical impact: </span>
                    {BENEFITS[feature.key]}
                  </p>
                </div>

                <div className={preview && index % 2 === 1 ? 'lg:order-1' : ''}>
                  {preview ? (
                    <AppPreview variant={preview} />
                  ) : (
                    <div className="rounded-xl border border-line bg-surface p-6">
                      <p className="text-sm font-semibold text-fg">{feature.summary}</p>
                      <ul className="mt-4 divide-y divide-line">
                        {feature.bullets.map((bullet) => (
                          <li key={bullet} className="flex items-center gap-2.5 py-2.5 text-caption text-fg-muted">
                            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-primary" aria-hidden="true" />
                            <span>{bullet}</span>
                          </li>
                        ))}
                      </ul>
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
            <SectionHeading
              title="See how these stages connect"
              description="Walk through the end-to-end tender workflow and review guardrails."
            />
          </div>
          <div className="flex gap-2">
            <Button as={Link} to="/how-it-works" iconRight={ArrowRight}>
              How It Works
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
