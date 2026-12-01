import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BadgeCheck,
  Calculator,
  Check,
  CircleSlash,
  Clock,
  FileWarning,
  GitCompareArrows,
  Layers,
  Lock,
  ScrollText,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import AppPreview from '../../components/marketing/AppPreview.jsx';
import CtaBand from '../../components/marketing/CtaBand.jsx';
import FaqAccordion from '../../components/marketing/FaqAccordion.jsx';
import SectionHeading from '../../components/marketing/SectionHeading.jsx';
import Button from '../../components/ui/Button.jsx';
import Tabs from '../../components/ui/Tabs.jsx';
import { FEATURES } from '../../data/features.js';
import { FAQ_CATEGORIES } from '../../data/faq.js';
import { WORKFLOW } from '../../data/workflow.js';
import { useAuth } from '../../hooks/useAuth.js';

const CAPABILITIES = [
  'Evidence-grounded drafting',
  'Decimal-safe financials',
  'Approval-locked versions',
  'Owner-scoped exports',
  'Prompt-injection isolation',
  'Recorded audit trail',
];

const PROBLEMS = [
  {
    problem: 'Complex tender documents',
    solution: 'Page-level extraction turns a 200-page pack into searchable, attributable text.',
  },
  {
    problem: 'Manual requirement analysis',
    solution: 'Requirements are extracted and categorised, with the source page kept for every line.',
  },
  {
    problem: 'Missing compliance information',
    solution: 'A weighted matrix reports the verdict and the exact evidence gaps behind it.',
  },
  {
    problem: 'Repetitive proposal preparation',
    solution: 'A consistent 16-section structure is drafted from your own knowledge base.',
  },
  {
    problem: 'Financial calculation errors',
    solution: 'Totals are computed server-side in decimal minor units, not in the browser.',
  },
  {
    problem: 'Collaboration difficulties',
    solution: 'Section-level review states make ownership and decisions explicit.',
  },
  {
    problem: 'Version management challenges',
    solution: 'Every save snapshots a revision you can compare and restore, with the approved one marked.',
  },
];

const SHOWCASE = [
  { key: 'dashboard', label: 'Dashboard' },
  { key: 'analysis', label: 'AI analysis' },
  { key: 'compliance', label: 'Compliance' },
  { key: 'bid', label: 'Bid editor' },
  { key: 'finance', label: 'Financials' },
];

const SECURITY = [
  {
    icon: ShieldCheck,
    title: 'Role-based access',
    body: 'Workspace routes require authentication; administrator routes require an administrator role, enforced by the API.',
  },
  {
    icon: Lock,
    title: 'Owner-scoped data and exports',
    body: 'Tenders, documents, bids and exports are scoped to their owner and served with private, no-store caching.',
  },
  {
    icon: ScrollText,
    title: 'Audit logging',
    body: 'Tender and document changes, review decisions and exports are written to an activity log with actor and timestamp.',
  },
  {
    icon: BadgeCheck,
    title: 'Explicit approval gates',
    body: 'Approval locks the bid and preserves the version. Reopening is a deliberate, recorded reviewer action.',
  },
  {
    icon: CircleSlash,
    title: 'No automatic submission',
    body: 'The platform prepares and exports responses. It never submits a bid on your behalf.',
  },
  {
    icon: FileWarning,
    title: 'Untrusted document handling',
    body: 'Instructions embedded in uploaded files are treated as document content, not commands, and output still passes grounding checks.',
  },
];

export default function LandingPage() {
  const { status, isAdmin } = useAuth();
  const authenticated = status === 'authenticated';
  const [showcase, setShowcase] = useState('dashboard');

  const primaryHref = authenticated ? (isAdmin ? '/admin' : '/dashboard') : '/register';
  const primaryLabel = authenticated ? 'Open workspace' : 'Get Started';
  const faqPreview = FAQ_CATEGORIES.flatMap((category) => category.items).slice(0, 4);

  return (
    <>
      {/* Hero */}
      <section className="hero-wash relative overflow-hidden border-b border-line">
        <div
          className="pointer-events-none absolute inset-0 grid-lines opacity-[0.35] [mask-image:radial-gradient(70%_60%_at_50%_0%,black,transparent)]"
          aria-hidden="true"
        />
        <div className="relative mx-auto max-w-6xl px-4 pb-16 pt-14 sm:px-6 sm:pb-20 sm:pt-20">
          <div className="mx-auto max-w-3xl text-center">
            <p className="inline-flex items-center gap-2 rounded-full border border-line bg-surface/80 px-3 py-1 text-caption font-medium text-fg-muted">
              <Sparkles size={13} className="text-accent" aria-hidden="true" />
              Tender intelligence and AI bid generation
            </p>
            <h1 className="mt-5 text-display text-fg">
              Transform Tender Complexity Into Winning Proposals.
            </h1>
            <p className="mx-auto mt-5 max-w-2xl text-body leading-relaxed text-fg-muted sm:text-[1.0625rem]">
              An intelligent tender management and AI-powered bid generation platform that helps
              businesses discover opportunities, analyze requirements, build compliant proposals, and
              manage submissions with confidence.
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Button as={Link} to={primaryHref} size="lg" iconRight={ArrowRight}>
                {primaryLabel}
              </Button>
              <Button as={Link} to="/features" size="lg" variant="secondary">
                Explore Platform
              </Button>
            </div>
            <ul className="mt-7 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-caption text-fg-subtle">
              {['No auto-submission', 'Citations on every claim', 'Decimal-safe totals'].map((item) => (
                <li key={item} className="inline-flex items-center gap-1.5">
                  <Check size={13} className="text-success" aria-hidden="true" />
                  {item}
                </li>
              ))}
            </ul>
          </div>

          <div className="mx-auto mt-12 max-w-4xl">
            <AppPreview variant="dashboard" caption="Illustrative interface preview — sample data" />
          </div>
        </div>
      </section>

      {/* Capability strip */}
      <section aria-label="Platform capabilities" className="border-b border-line bg-surface">
        <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
          <p className="mb-4 text-center text-eyebrow uppercase tracking-[0.08em] text-fg-subtle">
            Platform capabilities, not marketing claims
          </p>
          <ul className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2">
            {CAPABILITIES.map((capability) => (
              <li key={capability} className="inline-flex items-center gap-1.5 text-caption text-fg-muted">
                <BadgeCheck size={14} className="text-primary" aria-hidden="true" />
                {capability}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Problem → solution */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
        <div className="grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16">
          <div>
            <SectionHeading
              eyebrow="The problem"
              title="Tender work breaks down between the document and the deadline."
              description="Formal proposals are won or lost on details that are buried in prose, spread across spreadsheets, and re-typed under time pressure."
            />
            <div className="mt-8 space-y-3">
              {PROBLEMS.slice(0, 4).map((item) => (
                <div key={item.problem} className="flex items-start gap-3 rounded-lg border border-line bg-surface px-4 py-3">
                  <Clock size={15} className="mt-0.5 shrink-0 text-danger" aria-hidden="true" />
                  <p className="text-sm text-fg-muted">{item.problem}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-line bg-surface p-6 sm:p-8">
            <p className="eyebrow mb-2">What changes</p>
            <h2 className="text-h2 text-fg">One record, from requirement to export.</h2>
            <ul className="mt-6 space-y-5">
              {PROBLEMS.map((item) => (
                <li key={item.problem} className="flex gap-3">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-success-soft text-success">
                    <Check size={12} aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-sm font-medium text-fg">{item.problem}</p>
                    <p className="mt-0.5 text-caption leading-relaxed text-fg-muted">{item.solution}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="border-y border-line bg-surface" id="features">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
          <SectionHeading
            align="center"
            eyebrow="Capabilities"
            title="Everything a formal response needs, in one workspace."
            description="Twelve capabilities that share the same tender record, the same evidence base and the same approval rules."
          />
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((feature) => {
              const Icon = feature.icon;
              return (
                <Link
                  key={feature.key}
                  to="/features"
                  className="group rounded-xl border border-line bg-bg p-5 transition hover:border-line-strong hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <span className="inline-flex rounded-lg bg-primary-soft p-2 text-primary">
                    <Icon size={17} aria-hidden="true" />
                  </span>
                  <h3 className="mt-3 text-sm font-semibold text-fg">{feature.title}</h3>
                  <p className="mt-1.5 text-caption leading-relaxed text-fg-muted">{feature.summary}</p>
                  <span className="mt-3 inline-flex items-center gap-1 text-caption font-medium text-primary opacity-0 transition group-hover:opacity-100">
                    Learn more <ArrowRight size={12} aria-hidden="true" />
                  </span>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* Workflow */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
        <SectionHeading
          eyebrow="How it works"
          title="Eight stages, each with a guardrail."
          description="The workflow is deliberately linear: analysis informs drafting, drafting informs review, and review decides what can be exported."
        />
        <ol className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {WORKFLOW.map((stage) => {
            const Icon = stage.icon;
            return (
              <li key={stage.key} className="rounded-xl border border-line bg-surface p-4">
                <div className="flex items-center justify-between">
                  <span className="inline-flex rounded-md bg-surface-muted p-1.5 text-fg-muted">
                    <Icon size={15} aria-hidden="true" />
                  </span>
                  <span className="text-eyebrow tabular text-fg-subtle">{stage.step}</span>
                </div>
                <p className="mt-3 text-sm font-semibold text-fg">{stage.title}</p>
                <p className="mt-1 text-caption leading-relaxed text-fg-muted">{stage.summary}</p>
              </li>
            );
          })}
        </ol>
        <div className="mt-8">
          <Button as={Link} to="/how-it-works" variant="secondary" iconRight={ArrowRight}>
            See the full workflow
          </Button>
        </div>
      </section>

      {/* Product showcase */}
      <section className="border-y border-line bg-surface">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
          <SectionHeading
            align="center"
            eyebrow="Product"
            title="Designed for the way bid teams actually work."
            description="Dense where the work is dense, calm where a decision is needed. Previews below use sample data."
          />
          <div className="mx-auto mt-8 flex max-w-2xl justify-center">
            <Tabs
              variant="segmented"
              tabs={SHOWCASE}
              value={showcase}
              onChange={setShowcase}
              aria-label="Product previews"
            />
          </div>
          <div className="mx-auto mt-8 max-w-4xl">
            <AppPreview variant={showcase} />
          </div>
        </div>
      </section>

      {/* Security */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
        <div className="grid gap-10 lg:grid-cols-[0.85fr_1.15fr]">
          <div>
            <SectionHeading
              eyebrow="Security and governance"
              title="Controls that exist in the product, not in a brochure."
              description="Every statement here maps to behaviour implemented in this deployment. No certification or third-party audit is claimed."
            />
            <div className="mt-6 rounded-xl border border-line bg-surface-muted p-4">
              <p className="flex items-start gap-2 text-caption leading-relaxed text-fg-muted">
                <Layers size={15} className="mt-0.5 shrink-0 text-fg-subtle" aria-hidden="true" />
                Access rules are enforced by the API. Hiding a button is never the only protection.
              </p>
            </div>
          </div>
          <ul className="grid gap-3 sm:grid-cols-2">
            {SECURITY.map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.title} className="rounded-xl border border-line bg-surface p-4">
                  <Icon size={17} className="text-primary" aria-hidden="true" />
                  <p className="mt-2.5 text-sm font-semibold text-fg">{item.title}</p>
                  <p className="mt-1 text-caption leading-relaxed text-fg-muted">{item.body}</p>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      {/* FAQ */}
      <section className="border-t border-line bg-surface">
        <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6 sm:py-20">
          <SectionHeading
            align="center"
            eyebrow="Questions"
            title="Answers before you upload anything."
            description="What the platform does with your documents, your evidence and your approvals."
          />
          <FaqAccordion items={faqPreview} className="mt-8" defaultOpen={0} />
          <div className="mt-6 text-center">
            <Button as={Link} to="/faq" variant="secondary" iconRight={ArrowRight}>
              Read all questions
            </Button>
          </div>
        </div>
      </section>

      {/* Trust-in-context row (no invented logos) */}
      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <div className="grid gap-4 sm:grid-cols-3">
          {[
            { icon: Users, title: 'Built for bid teams', body: 'Roles, review states and ownership on every section.' },
            { icon: Calculator, title: 'Auditable numbers', body: 'Server-side decimal arithmetic with half-up rounding.' },
            { icon: GitCompareArrows, title: 'Reversible changes', body: 'Version snapshots you can compare and restore.' },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="rounded-xl border border-line bg-surface p-5">
                <Icon size={18} className="text-accent" aria-hidden="true" />
                <p className="mt-2 text-sm font-semibold text-fg">{item.title}</p>
                <p className="mt-1 text-caption leading-relaxed text-fg-muted">{item.body}</p>
              </div>
            );
          })}
        </div>
      </section>

      <CtaBand />
    </>
  );
}
