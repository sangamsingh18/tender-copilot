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
  Users,
} from 'lucide-react';
import AppPreview from '../../components/marketing/AppPreview.jsx';
import CtaBand from '../../components/marketing/CtaBand.jsx';
import FaqAccordion from '../../components/marketing/FaqAccordion.jsx';
import SectionHeading from '../../components/marketing/SectionHeading.jsx';
import Badge from '../../components/ui/Badge.jsx';
import Button from '../../components/ui/Button.jsx';
import Tabs from '../../components/ui/Tabs.jsx';
import { FEATURES } from '../../data/features.js';
import { FAQ_CATEGORIES } from '../../data/faq.js';
import { PLANS, PRICING_NOTICE } from '../../data/pricing.js';
import { useAuth } from '../../hooks/useAuth.js';
import { cn } from '../../utils/cn.js';

const WORKFLOW_STEPS = [
  { step: '01', label: 'Upload Tender', summary: 'Bring RFP PDFs and DOCX files into one governed record.' },
  { step: '02', label: 'Extract Requirements', summary: 'Parse pages into categorized, source-linked obligations.' },
  { step: '03', label: 'Analyze Risks', summary: 'Surface contractual, financial, and delivery clauses early.' },
  { step: '04', label: 'Check Compliance', summary: 'Score eligibility against your company knowledge base.' },
  { step: '05', label: 'Generate Bid', summary: 'Draft 16 grounded sections with explicit placeholders.' },
  { step: '06', label: 'Review and Approve', summary: 'Lock approved versions with recorded reviewer decisions.' },
  { step: '07', label: 'Export Proposal', summary: 'Generate PDF, DOCX, or JSON packages ready for submission.' },
];

const PROBLEMS = [
  {
    problem: 'Long, dense tender packs',
    solution: 'Page-level extraction converts PDF and DOCX documents into searchable, attributable text.',
  },
  {
    problem: 'Manual requirement tracking',
    solution: 'Obligations are extracted and categorized with the source page preserved for verification.',
  },
  {
    problem: 'Hidden compliance gaps',
    solution: 'A weighted matrix scores eligibility against your company evidence and flags what is missing.',
  },
  {
    problem: 'Repetitive proposal drafting',
    solution: 'A consistent 16-section scaffold drafts directly from your verified company knowledge base.',
  },
  {
    problem: 'Commercial arithmetic errors',
    solution: 'Financial schedules compute subtotals, tax, and totals server-side in decimal minor units.',
  },
  {
    problem: 'Unclear review history',
    solution: 'Revision snapshots, comparison views, and approval locks preserve every decision.',
  },
];

const SHOWCASE = [
  { key: 'dashboard', label: 'Dashboard' },
  { key: 'analysis', label: 'Document Intelligence' },
  { key: 'compliance', label: 'Compliance' },
  { key: 'risk', label: 'Risk' },
  { key: 'bid', label: 'Bid Editor' },
  { key: 'finance', label: 'Financial Builder' },
];

const SECURITY = [
  {
    icon: ShieldCheck,
    title: 'Role-based permissions',
    body: 'Workspace routes require authentication and administrator routes require an admin role, enforced by the API.',
  },
  {
    icon: Lock,
    title: 'Protected owner-scoped workspaces',
    body: 'Tenders, documents, bids, and exports are scoped to their owner and served with private, no-store caching.',
  },
  {
    icon: ScrollText,
    title: 'Audit logging',
    body: 'Tender updates, document processing, review decisions, and exports are recorded with actor and timestamp.',
  },
  {
    icon: BadgeCheck,
    title: 'Explicit approval workflows',
    body: 'Approved bids lock editing and preserve revision snapshots. Reopening requires a deliberate reviewer action.',
  },
  {
    icon: CircleSlash,
    title: 'No automatic submission',
    body: 'BidQuiver prepares and exports submission packages. Submitting to the buyer always remains with your team.',
  },
  {
    icon: FileWarning,
    title: 'Untrusted document handling',
    body: 'Instructions embedded inside uploaded tender files are treated as document data, never executed as commands.',
  },
];

export default function LandingPage() {
  const { status, isAdmin } = useAuth();
  const authenticated = status === 'authenticated';
  const [showcase, setShowcase] = useState('dashboard');

  const primaryHref = authenticated ? (isAdmin ? '/admin' : '/dashboard') : '/register';
  const primaryLabel = authenticated ? 'Open Workspace' : 'Get Started';
  const faqPreview = FAQ_CATEGORIES.flatMap((category) => category.items).slice(0, 5);

  return (
    <>
      {/* Hero */}
      <section className="hero-wash relative overflow-hidden border-b border-line">
        <div
          className="pointer-events-none absolute inset-0 grid-lines opacity-[0.4] [mask-image:radial-gradient(75%_65%_at_50%_0%,black,transparent)]"
          aria-hidden="true"
        />
        <div className="relative mx-auto max-w-6xl px-4 pb-16 pt-12 sm:px-6 sm:pb-20 sm:pt-16 lg:pt-20">
          <div className="mx-auto max-w-3xl text-center">
            <p className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1 text-caption font-medium text-fg-muted">
              <span className="h-1.5 w-1.5 rounded-full bg-primary" aria-hidden="true" />
              From Tender Discovery to Winning Proposals
            </p>
            <h1 className="mt-5 text-display text-fg">
              BidQuiver — AI-Powered Tender Intelligence &amp; Bid Management
            </h1>
            <p className="mx-auto mt-5 max-w-2xl text-body leading-relaxed text-fg-muted sm:text-[1.0625rem]">
              Analyze complex tender documents, identify compliance gaps, assess risks, and prepare
              evidence-backed bid proposals in one intelligent workspace.
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Button as={Link} to={primaryHref} size="lg" iconRight={ArrowRight}>
                {primaryLabel}
              </Button>
              <Button as={Link} to="/features" size="lg" variant="secondary">
                Explore Features
              </Button>
            </div>
            <ul className="mt-7 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-caption text-fg-subtle">
              {['Page-level source citations', 'Decimal-safe financial totals', 'Human approval locks'].map(
                (item) => (
                  <li key={item} className="inline-flex items-center gap-1.5">
                    <Check size={14} className="text-primary" aria-hidden="true" />
                    {item}
                  </li>
                )
              )}
            </ul>
          </div>

          <div className="mx-auto mt-12 max-w-5xl">
            <AppPreview
              variant="dashboard"
              caption="Illustrative BidQuiver dashboard preview using example data"
            />
          </div>
        </div>
      </section>

      {/* Value Proposition */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
        <div className="grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:items-start lg:gap-16">
          <div>
            <SectionHeading
              eyebrow="Why BidQuiver"
              title="Reduce repetitive tender review without losing rigor"
              description="Formal proposals break down when requirements stay buried in prose, evidence lives across scattered folders, and reviews happen in email threads. BidQuiver keeps every step on one governed record."
            />
            <div className="mt-8 space-y-2.5">
              {PROBLEMS.slice(0, 3).map((item) => (
                <div
                  key={item.problem}
                  className="flex items-start gap-3 rounded-lg border border-line bg-surface px-4 py-3"
                >
                  <Clock size={16} strokeWidth={1.6} className="mt-0.5 shrink-0 text-fg-subtle" aria-hidden="true" />
                  <p className="text-sm text-fg-muted">{item.problem}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-line bg-surface p-6 sm:p-8">
            <p className="eyebrow mb-2">One structured workspace</p>
            <h2 className="text-h2 text-fg">Consistent review from first upload to final export</h2>
            <ul className="mt-6 space-y-5">
              {PROBLEMS.map((item) => (
                <li key={item.problem} className="flex gap-3">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary">
                    <Check size={12} strokeWidth={2.2} aria-hidden="true" />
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

      {/* Core Features */}
      <section className="border-y border-line bg-surface" id="features">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
          <SectionHeading
            align="center"
            eyebrow="Core capabilities"
            title="Twelve implemented capabilities in one platform"
            description="Every capability below operates directly on your stored tender records, company knowledge base, and enforced review rules."
          />
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((feature) => {
              const Icon = feature.icon;
              return (
                <Link
                  key={feature.key}
                  to={`/features#${feature.key}`}
                  className="group rounded-xl border border-line bg-bg p-5 transition-colors hover:border-line-strong hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <span className="inline-flex rounded-lg border border-line bg-surface p-2 text-primary">
                    <Icon size={17} strokeWidth={1.6} aria-hidden="true" />
                  </span>
                  <h3 className="mt-4 text-sm font-semibold text-fg">{feature.title}</h3>
                  <p className="mt-1.5 text-caption leading-relaxed text-fg-muted">{feature.summary}</p>
                  <span className="mt-4 inline-flex items-center gap-1 text-caption font-medium text-primary transition-opacity group-hover:opacity-100 sm:opacity-80">
                    Explore capability <ArrowRight size={13} aria-hidden="true" />
                  </span>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
        <SectionHeading
          eyebrow="How it works"
          title="From tender upload to exported proposal"
          description="Analysis informs drafting, drafting informs human review, and review determines what locks for export."
        />
        <ol className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {WORKFLOW_STEPS.map((item, idx) => (
            <li
              key={item.step}
              className={cn(
                'relative flex flex-col rounded-xl border border-line bg-surface p-5',
                idx === WORKFLOW_STEPS.length - 1 && 'sm:col-span-2 lg:col-span-2'
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-caption font-medium text-primary">{item.step}</span>
                {idx < WORKFLOW_STEPS.length - 1 && (
                  <ArrowRight size={14} className="hidden text-fg-subtle lg:inline" aria-hidden="true" />
                )}
              </div>
              <p className="mt-3 text-sm font-semibold text-fg">{item.label}</p>
              <p className="mt-1 text-caption leading-relaxed text-fg-muted">{item.summary}</p>
            </li>
          ))}
        </ol>
        <div className="mt-8">
          <Button as={Link} to="/how-it-works" variant="secondary" iconRight={ArrowRight}>
            View full workflow
          </Button>
        </div>
      </section>

      {/* Product Showcase */}
      <section className="border-y border-line bg-surface">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
          <SectionHeading
            align="center"
            eyebrow="Product showcase"
            title="Built around the real bid review workspace"
            description="Switch views to inspect how BidQuiver structures dashboards, extracted evidence, compliance checks, risks, proposal drafts, and commercial schedules."
          />
          <div className="mx-auto mt-8 flex justify-center">
            <Tabs
              variant="segmented"
              tabs={SHOWCASE}
              value={showcase}
              onChange={setShowcase}
              aria-label="Product showcase views"
            />
          </div>
          <div className="mx-auto mt-8 max-w-5xl">
            <AppPreview variant={showcase} />
          </div>
        </div>
      </section>

      {/* Security & Trust */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
        <div className="grid gap-10 lg:grid-cols-[0.85fr_1.15fr] lg:gap-14">
          <div>
            <SectionHeading
              eyebrow="Security and governance"
              title="Real controls enforced by the platform"
              description="Every control listed here reflects behavior implemented directly in this codebase. No third-party certification or unverified claim is made."
            />
            <div className="mt-6 rounded-xl border border-line bg-surface p-4">
              <p className="flex items-start gap-2.5 text-caption leading-relaxed text-fg-muted">
                <Layers size={16} strokeWidth={1.6} className="mt-0.5 shrink-0 text-primary" aria-hidden="true" />
                Role checks, ownership boundaries, and approval locks are enforced by the API — not
                only by hiding interface controls.
              </p>
            </div>
          </div>
          <ul className="grid gap-3 sm:grid-cols-2">
            {SECURITY.map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.title} className="rounded-xl border border-line bg-surface p-5">
                  <Icon size={17} strokeWidth={1.6} className="text-primary" aria-hidden="true" />
                  <p className="mt-3 text-sm font-semibold text-fg">{item.title}</p>
                  <p className="mt-1 text-caption leading-relaxed text-fg-muted">{item.body}</p>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      {/* Pricing Preview */}
      <section className="border-y border-line bg-surface">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
          <SectionHeading
            align="center"
            eyebrow="Pricing structure"
            title="Clear capability tiers for bid teams"
            description="Plans below reflect the platform capability split. No commercial prices are hardcoded in this deployment."
          />
          <div className="mt-10 grid gap-4 lg:grid-cols-3">
            {PLANS.map((plan) => (
              <div
                key={plan.key}
                className={cn(
                  'relative flex flex-col rounded-2xl border bg-bg p-6',
                  plan.highlight ? 'border-primary shadow-md' : 'border-line'
                )}
              >
                {plan.highlight && (
                  <span className="absolute -top-2.5 left-6">
                    <Badge tone="primary">Recommended structure</Badge>
                  </span>
                )}
                <h3 className="text-h3 text-fg">{plan.name}</h3>
                <p className="mt-1 text-caption text-fg-muted">{plan.tagline}</p>
                <div className="mt-5 border-t border-line pt-5">
                  <p className="text-xl font-semibold tracking-[-0.02em] text-fg">{plan.price}</p>
                  <p className="mt-0.5 text-caption text-fg-subtle">{plan.priceNote}</p>
                </div>
                <ul className="mt-5 flex-1 space-y-2">
                  {plan.features.slice(0, 4).map((feature) => (
                    <li key={feature} className="flex items-start gap-2 text-caption text-fg-muted">
                      <Check size={14} className="mt-0.5 shrink-0 text-primary" aria-hidden="true" />
                      {feature}
                    </li>
                  ))}
                </ul>
                <Button
                  as={Link}
                  to={plan.cta.to}
                  variant={plan.highlight ? 'primary' : 'secondary'}
                  className="mt-6"
                  fullWidth
                >
                  {plan.cta.label}
                </Button>
              </div>
            ))}
          </div>
          <p className="mx-auto mt-6 max-w-2xl text-center text-caption text-fg-subtle">
            {PRICING_NOTICE}{' '}
            <Link to="/pricing" className="link">
              View full capability matrix
            </Link>
          </p>
        </div>
      </section>

      {/* FAQ */}
      <section className="mx-auto max-w-4xl px-4 py-16 sm:px-6 sm:py-20">
        <SectionHeading
          align="center"
          eyebrow="FAQ"
          title="Answers before you upload a document"
          description="How BidQuiver handles files, extraction, grounding, financials, and access control."
        />
        <FaqAccordion items={faqPreview} className="mt-8" defaultOpen={0} />
        <div className="mt-6 text-center">
          <Button as={Link} to="/faq" variant="secondary" iconRight={ArrowRight}>
            Read all FAQs
          </Button>
        </div>
      </section>

      {/* Practical principles row (no invented stats or logos) */}
      <section className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
        <div className="grid gap-4 sm:grid-cols-3">
          {[
            { icon: Users, title: 'Designed for bid teams', body: 'Clear ownership, review states, and role-based boundaries across tenders.' },
            { icon: Calculator, title: 'Decimal-safe pricing', body: 'Authoritative server-side minor-unit arithmetic with half-up rounding.' },
            { icon: GitCompareArrows, title: 'Reversible revisions', body: 'Every saved snapshot can be compared section by section and restored safely.' },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="rounded-xl border border-line bg-surface p-5">
                <Icon size={18} strokeWidth={1.6} className="text-primary" aria-hidden="true" />
                <p className="mt-3 text-sm font-semibold text-fg">{item.title}</p>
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
