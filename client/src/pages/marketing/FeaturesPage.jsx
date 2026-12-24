import { Link } from 'react-router-dom';
import { ArrowRight, Check } from 'lucide-react';
import AppPreview from '../../components/marketing/AppPreview.jsx';
import CtaBand from '../../components/marketing/CtaBand.jsx';
import PageHero from '../../components/marketing/PageHero.jsx';
import ScrollReveal from '../../components/marketing/ScrollReveal.jsx';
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
  'tender-chat': 'assistant',
  compliance: 'compliance',
  risk: 'risk',
  'bid-generation': 'bid',
  financial: 'finance',
  'versions': 'analytics',
};

export default function FeaturesPage() {
  return (
    <>
      <PageHero
        eyebrow="Features"
        title="Tender analysis and bid management tools"
        description="Search buyer documents, trace requirements to source pages and compare them with company evidence. Keep risk findings and proposal revisions alongside the tender."
      >
        <div className="mt-9 flex flex-wrap gap-2">
          {FEATURES.map((feature) => (
            <a
              key={feature.key}
              href={`#${feature.key}`}
              className="hero-pill transition-colors hover:border-primary/45 hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              {feature.title}
            </a>
          ))}
        </div>
      </PageHero>

      <div className="marketing-section">
        {FEATURES.map((feature, index) => {
          const Icon = feature.icon;
          const preview = PREVIEWS[feature.key];
          return (
            <section
              key={feature.key}
              id={feature.key}
              className="scroll-mt-24 border-b border-line py-14 last:border-b-0 sm:py-20"
            >
              <ScrollReveal
                className={`grid gap-8 lg:items-start ${
                  preview ? 'lg:grid-cols-2 lg:gap-12' : 'lg:grid-cols-[0.85fr_1.15fr] lg:gap-12'
                }`}
              >
                <div className={preview && index % 2 === 1 ? 'lg:order-2' : ''}>
                  <div className="flex items-center gap-3">
                    <span className="inline-flex rounded-xl border border-primary/25 bg-primary-soft p-2.5 text-primary">
                      <Icon size={19} strokeWidth={1.7} aria-hidden="true" />
                    </span>
                    <span className="font-mono text-caption text-fg-subtle">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                  </div>
                  <h2 className="font-display mt-5 text-h2 tracking-[-0.025em] text-fg sm:text-[2rem] sm:leading-[1.18]">
                    {feature.title}
                  </h2>
                  <p className="mt-3 text-body leading-relaxed text-fg-muted">{feature.detail}</p>
                  <ul className="mt-6 grid gap-2.5 sm:grid-cols-2">
                    {feature.bullets.map((bullet) => (
                      <li key={bullet} className="flex items-start gap-2 text-caption text-fg-muted">
                        <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary">
                          <Check size={10} strokeWidth={2.4} aria-hidden="true" />
                        </span>
                        {bullet}
                      </li>
                    ))}
                  </ul>
                  <p className="mt-6 rounded-xl border border-line bg-bg-subtle/60 px-4 py-3.5 text-caption leading-relaxed text-fg-muted">
                    <span className="font-medium text-fg">Practical impact: </span>
                    {BENEFITS[feature.key]}
                  </p>
                </div>

                <div className={preview && index % 2 === 1 ? 'lg:order-1' : ''}>
                  {preview ? (
                    <AppPreview variant={preview} />
                  ) : (
                    <div className="rounded-xl border border-line bg-surface p-6 shadow-xs sm:p-7">
                      <p className="text-sm font-semibold text-fg">{feature.summary}</p>
                      <ul className="mt-4 divide-y divide-line">
                        {feature.bullets.map((bullet) => (
                          <li key={bullet} className="flex items-center gap-2.5 py-3 text-caption text-fg-muted">
                            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#38BDF8]" aria-hidden="true" />
                            <span>{bullet}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </ScrollReveal>
            </section>
          );
        })}
      </div>

      <section className="marketing-section py-12 sm:py-16">
        <ScrollReveal className="flex flex-wrap items-center justify-between gap-5 rounded-xl border border-line bg-surface p-7 shadow-xs sm:p-9">
          <div>
            <SectionHeading
              title="See how these stages connect"
              description="Walk through the end-to-end tender workflow and review guardrails."
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button as={Link} to="/how-it-works" className="btn-pill px-5" iconRight={ArrowRight}>
              How It Works
            </Button>
            <Button as={Link} to="/pricing" variant="secondary" className="btn-pill px-5">
              Pricing
            </Button>
          </div>
        </ScrollReveal>
      </section>

      <CtaBand />
    </>
  );
}
