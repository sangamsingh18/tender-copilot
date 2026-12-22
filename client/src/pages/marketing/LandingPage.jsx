import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BadgeCheck,
  Calculator,
  Check,
  CircleSlash,
  FileSearch,
  FileText,
  FileWarning,
  GitCompareArrows,
  Layers,
  ListChecks,
  Lock,
  Quote,
  ScanText,
  ScrollText,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Users,
  Workflow,
} from 'lucide-react';
import AppPreview from '../../components/marketing/AppPreview.jsx';
import CtaBand from '../../components/marketing/CtaBand.jsx';
import FaqAccordion from '../../components/marketing/FaqAccordion.jsx';
import HeroBackdrop from '../../components/marketing/HeroBackdrop.jsx';
import ScrollReveal from '../../components/marketing/ScrollReveal.jsx';
import SectionHeading from '../../components/marketing/SectionHeading.jsx';
import Badge from '../../components/ui/Badge.jsx';
import Button from '../../components/ui/Button.jsx';
import Tabs from '../../components/ui/Tabs.jsx';
import { FEATURES } from '../../data/features.js';
import { FAQ_CATEGORIES } from '../../data/faq.js';
import { PLANS, PRICING_NOTICE } from '../../data/pricing.js';
import { SOLUTIONS } from '../../data/solutions.js';
import { useAuth } from '../../hooks/useAuth.js';
import { cn } from '../../utils/cn.js';

const SHOWCASE = [
  { key: 'dashboard', label: 'Dashboard' },
  { key: 'analysis', label: 'Document Intelligence' },
  { key: 'compliance', label: 'Compliance' },
  { key: 'risk', label: 'Risk' },
  { key: 'bid', label: 'Bid Editor' },
  { key: 'finance', label: 'Financial Builder' },
];

const WORKFLOW_STEPS = [
  { step: '01', label: 'Upload Tender', icon: FileText, summary: 'Bring RFP PDFs and DOCX files into one governed record.' },
  { step: '02', label: 'Extract Requirements', icon: ListChecks, summary: 'Parse pages into categorized, source-linked obligations.' },
  { step: '03', label: 'Assess Risks', icon: ShieldAlert, summary: 'Surface contractual, financial, and delivery clauses early.' },
  { step: '04', label: 'Check Compliance', icon: BadgeCheck, summary: 'Score eligibility against your company knowledge base.' },
  { step: '05', label: 'Generate Bid', icon: Sparkles, summary: 'Draft 16 grounded sections with explicit placeholders.' },
  { step: '06', label: 'Review and Approve', icon: ShieldCheck, summary: 'Lock approved versions with recorded reviewer decisions.' },
  { step: '07', label: 'Export Proposal', icon: Workflow, summary: 'Generate PDF, DOCX, or JSON packages ready for submission.' },
];

const BENTO_SPANS = [
  'lg:col-span-2 lg:row-span-2',
  'lg:col-span-2',
  'lg:col-span-1',
  'lg:col-span-1',
  'lg:col-span-2',
  'lg:col-span-1',
  'lg:col-span-1',
  'lg:col-span-2',
  'lg:col-span-1',
  'lg:col-span-1',
  'lg:col-span-2',
  'lg:col-span-2',
];

const SECURITY = [
  {
    icon: ShieldCheck,
    title: 'Role-based permissions',
    body: 'Workspace routes require authentication and administrator routes require an admin role, enforced by the API.',
  },
  {
    icon: Lock,
    title: 'Owner-scoped workspaces',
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

function HeroSection({ primaryHref, primaryLabel }) {
  return (
    <section className="hero-wash relative overflow-hidden">
      <HeroBackdrop />

      <div className="relative mx-auto max-w-6xl px-4 pb-20 pt-14 sm:px-6 sm:pb-24 sm:pt-20 lg:pt-24">
        <div className="mx-auto max-w-4xl text-center">
          <p className="hero-pill hero-enter mx-auto" style={{ '--enter-delay': '0ms' }}>
            <span className="relative flex h-2 w-2" aria-hidden="true">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-60" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-primary" />
            </span>
            AI-Powered Tender Intelligence Platform
          </p>

          <h1
            className="hero-enter font-display mt-7 text-hero text-gradient-hero"
            style={{ '--enter-delay': '90ms' }}
          >
            Bid Smarter.
            <br />
            Win with Confidence.
          </h1>

          <p
            className="hero-enter mx-auto mt-6 max-w-2xl text-base leading-relaxed text-fg-muted sm:text-lg"
            style={{ '--enter-delay': '180ms' }}
          >
            Analyze complex tenders, identify compliance gaps, assess risks, and generate
            competitive proposals with one intelligent AI-powered workspace.
          </p>

          <div
            className="hero-enter mt-9 flex flex-wrap items-center justify-center gap-3"
            style={{ '--enter-delay': '260ms' }}
          >
            <Button as={Link} to={primaryHref} size="lg" className="btn-pill px-7" iconRight={ArrowRight}>
              {primaryLabel}
            </Button>
            <Button
              as={Link}
              to="/features"
              size="lg"
              variant="secondary"
              className="btn-pill cta-glass px-7"
            >
              Explore Platform
            </Button>
          </div>

          <ul
            className="hero-enter mt-7 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-caption text-fg-subtle"
            style={{ '--enter-delay': '340ms' }}
          >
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

        {/* Dashboard preview emerging from the glowing planetary horizon */}
        <div className="relative mx-auto mt-16 max-w-5xl sm:mt-20">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 top-[-1.5rem] z-0 h-[24rem] w-[140%] max-w-none -translate-x-1/2 sm:top-[-3rem] sm:h-[32rem]"
          >
            {/* Planet body glow */}
            <div className="absolute inset-x-[10%] bottom-0 top-[22%] rounded-[100%] bg-[radial-gradient(58%_70%_at_50%_0%,rgba(52,211,153,0.5)_0%,rgba(16,185,129,0.22)_36%,rgba(3,16,13,0)_72%)] blur-2xl ambient-glow" />
            {/* Luminous horizon rim */}
            <svg
              className="absolute inset-x-0 top-0 h-full w-full overflow-visible"
              viewBox="0 0 1440 480"
              fill="none"
              preserveAspectRatio="none"
            >
              <defs>
                <linearGradient id="horizon-rim" x1="0" y1="0" x2="1440" y2="0" gradientUnits="userSpaceOnUse">
                  <stop offset="0" stopColor="#5EEAD4" stopOpacity="0" />
                  <stop offset="0.2" stopColor="#34D399" stopOpacity="0.7" />
                  <stop offset="0.5" stopColor="#D1FAE5" stopOpacity="1" />
                  <stop offset="0.8" stopColor="#34D399" stopOpacity="0.7" />
                  <stop offset="1" stopColor="#5EEAD4" stopOpacity="0" />
                </linearGradient>
                <radialGradient id="horizon-fill" cx="0.5" cy="0" r="0.75">
                  <stop offset="0" stopColor="#5EEAD4" stopOpacity="0.4" />
                  <stop offset="0.5" stopColor="#10B981" stopOpacity="0.14" />
                  <stop offset="1" stopColor="#03100D" stopOpacity="0" />
                </radialGradient>
              </defs>
              <path
                d="M0 470 C 240 190 470 70 720 70 C 970 70 1200 190 1440 470 L1440 480 L0 480 Z"
                fill="url(#horizon-fill)"
              />
              <path
                d="M0 470 C 240 190 470 70 720 70 C 970 70 1200 190 1440 470"
                stroke="url(#horizon-rim)"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
              <path
                d="M60 470 C 280 220 490 96 720 96 C 950 96 1160 220 1380 470"
                stroke="url(#horizon-rim)"
                strokeOpacity="0.4"
                strokeWidth="1"
              />
            </svg>
            <div className="absolute inset-x-[18%] top-[18%] h-24 rounded-full bg-emerald-300/25 blur-3xl" />
          </div>

          <div className="hero-enter relative z-10" style={{ '--enter-delay': '440ms' }}>
            <div
              aria-hidden="true"
              className="absolute -inset-x-8 -top-6 bottom-12 rounded-[3rem] bg-emerald-500/20 blur-3xl"
            />
            <div className="relative rounded-[1.75rem] border border-emerald-300/20 bg-[#071C16]/90 p-2 shadow-panel backdrop-blur-xl sm:p-3">
              <div className="mb-2 flex items-center justify-between px-2 pt-1 sm:mb-3">
                <span className="inline-flex items-center gap-2 text-[11px] font-medium text-emerald-100/70">
                  <span className="h-1.5 w-1.5 rounded-full bg-primary shadow-glow-sm" aria-hidden="true" />
                  Live workspace preview
                </span>
                <span className="inline-flex items-center gap-2 text-[11px] text-emerald-100/50">
                  <span className="h-2 w-2 rounded-full bg-emerald-300/30" aria-hidden="true" />
                  <span className="h-2 w-2 rounded-full bg-emerald-300/30" aria-hidden="true" />
                  <span className="h-2 w-2 rounded-full bg-emerald-300/30" aria-hidden="true" />
                </span>
              </div>
              <AppPreview
                variant="dashboard"
                caption="Illustrative BidQuiver dashboard preview using example data"
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function ShowcaseSection() {
  const [showcase, setShowcase] = useState('dashboard');

  return (
    <section className="marketing-section py-20 sm:py-28">
      <ScrollReveal>
        <SectionHeading
          align="center"
          eyebrow="Inside the platform"
          title="One workspace. Every stage of the bid."
          description="Switch views to see how BidQuiver structures dashboards, extracted evidence, compliance checks, risk findings, proposal drafts, and commercial schedules."
        />
      </ScrollReveal>

      <ScrollReveal delay={100} className="mt-9 flex justify-center">
        <Tabs
          variant="segmented"
          tabs={SHOWCASE}
          value={showcase}
          onChange={setShowcase}
          aria-label="Product showcase views"
          className="glass-panel rounded-full p-1.5"
        />
      </ScrollReveal>

      <ScrollReveal delay={160} className="relative mx-auto mt-10 max-w-5xl">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-x-10 -top-10 bottom-0 rounded-[3rem] bg-[radial-gradient(closest-side,rgba(16,185,129,0.18),transparent_75%)] blur-2xl"
        />
        <div key={showcase} className="relative animate-fade-in rounded-[1.75rem] border border-line bg-surface/40 p-2 shadow-panel backdrop-blur-sm sm:p-3">
          <AppPreview variant={showcase} />
        </div>
      </ScrollReveal>
    </section>
  );
}

function BentoFeaturesSection() {
  const [heroFeature, ...restFeatures] = FEATURES;

  return (
    <section className="relative border-y border-line bg-bg-subtle/60 py-20 sm:py-28" id="features">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-72 bg-[radial-gradient(50%_100%_at_50%_0%,rgba(16,185,129,0.14),transparent_75%)]"
      />
      <div className="marketing-section relative">
        <ScrollReveal>
          <SectionHeading
            eyebrow="Core capabilities"
            title="Twelve implemented capabilities. One connected intelligence layer."
            description="Every capability below operates directly on your stored tender records, company knowledge base, and enforced review rules."
          />
        </ScrollReveal>

        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:auto-rows-fr">
          {/* Feature 1 — large bento card with a visual */}
          <ScrollReveal className={cn('feature-card group flex flex-col', BENTO_SPANS[0])}>
            <span className="inline-flex w-fit rounded-xl border border-primary/25 bg-primary-soft p-2.5 text-primary">
              <heroFeature.icon size={20} strokeWidth={1.7} aria-hidden="true" />
            </span>
            <h3 className="font-display mt-5 text-xl font-semibold tracking-[-0.02em] text-fg">
              {heroFeature.title}
            </h3>
            <p className="mt-2.5 text-sm leading-relaxed text-fg-muted">{heroFeature.summary}</p>

            <div className="mt-6 flex-1 rounded-2xl border border-line bg-bg p-4">
              <div className="flex items-center justify-between text-[11px] text-fg-subtle">
                <span className="font-mono">RFP_Security_Annex.pdf</span>
                <span className="rounded-full border border-primary/25 bg-primary-soft px-2 py-0.5 font-medium text-primary">
                  Page 14
                </span>
              </div>
              <div className="mt-3 space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-fg-subtle">
                  4.2 Security &amp; Information Governance
                </p>
                <p className="rounded-lg border border-primary/25 bg-primary-soft/70 px-3 py-2 text-[12px] leading-relaxed text-fg">
                  The bidder shall hold a valid ISO 27001 certificate covering managed operations,
                  and supporting evidence must remain valid through contract award.
                </p>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  <span className="rounded-full bg-success-soft px-2 py-0.5 text-[10px] font-medium text-success">
                    Requirement detected
                  </span>
                  <span className="rounded-full bg-warning-soft px-2 py-0.5 text-[10px] font-medium text-warning">
                    Evidence check pending
                  </span>
                </div>
              </div>
              <div className="mt-4 space-y-1.5" aria-hidden="true">
                <span className="block h-1.5 w-11/12 rounded-full bg-line" />
                <span className="block h-1.5 w-9/12 rounded-full bg-line" />
                <span className="block h-1.5 w-10/12 rounded-full bg-line/70" />
              </div>
            </div>

            <ul className="mt-5 flex flex-wrap gap-1.5">
              {heroFeature.bullets.map((bullet) => (
                <li
                  key={bullet}
                  className="rounded-full border border-line bg-bg px-2.5 py-1 text-[11px] text-fg-muted"
                >
                  {bullet}
                </li>
              ))}
            </ul>
          </ScrollReveal>

          {restFeatures.map((feature, index) => {
            const Icon = feature.icon;
            return (
              <ScrollReveal
                key={feature.key}
                delay={Math.min(index * 40, 200)}
                className={cn('feature-card group flex flex-col p-5', BENTO_SPANS[index + 1])}
              >
                <span className="inline-flex w-fit rounded-xl border border-line bg-bg p-2 text-primary transition-colors group-hover:border-primary/40 group-hover:bg-primary-soft">
                  <Icon size={17} strokeWidth={1.7} aria-hidden="true" />
                </span>
                <h3 className="mt-4 text-sm font-semibold tracking-[-0.01em] text-fg">
                  {feature.title}
                </h3>
                <p className="mt-1.5 text-caption leading-relaxed text-fg-muted">
                  {feature.summary}
                </p>
                <Link
                  to={`/features#${feature.key}`}
                  className="mt-auto inline-flex items-center gap-1 pt-4 text-caption font-medium text-primary transition-colors hover:text-primary-hover"
                >
                  Explore capability <ArrowRight size={13} aria-hidden="true" />
                </Link>
              </ScrollReveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function WorkflowSection() {
  return (
    <section className="marketing-section py-20 sm:py-28">
      <ScrollReveal>
        <SectionHeading
          align="center"
          eyebrow="How it works"
          title="From tender upload to approved export"
          description="Analysis informs drafting, drafting informs human review, and review determines what locks for export."
        />
      </ScrollReveal>

      <div className="relative mt-14">
        {/* Animated connector rail */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-[7%] right-[7%] top-[1.4rem] hidden h-px bg-line lg:block"
        >
          <div className="connector-flow h-full w-full opacity-90" />
        </div>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-6 left-[1.375rem] top-6 w-px bg-line sm:hidden"
        >
          <div className="h-full w-full connector-flow" />
        </div>

        <ol className="grid gap-6 sm:grid-cols-2 lg:grid-cols-7 lg:gap-3">
          {WORKFLOW_STEPS.map((item, index) => {
            const Icon = item.icon;
            return (
              <ScrollReveal
                as="li"
                key={item.step}
                delay={index * 60}
                className="relative flex items-start gap-4 lg:block"
              >
                <span className="relative z-10 flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-primary/30 bg-bg-subtle text-primary shadow-glow-sm">
                  <Icon size={18} strokeWidth={1.7} aria-hidden="true" />
                </span>
                <div className="min-w-0 pt-0.5 lg:pt-4">
                  <p className="font-mono text-[11px] font-medium text-primary">{item.step}</p>
                  <p className="mt-1 text-sm font-semibold text-fg">{item.label}</p>
                  <p className="mt-1.5 text-caption leading-relaxed text-fg-muted">{item.summary}</p>
                </div>
              </ScrollReveal>
            );
          })}
        </ol>
      </div>

      <ScrollReveal delay={120} className="mt-12 flex justify-center">
        <Button as={Link} to="/how-it-works" variant="secondary" className="btn-pill px-5" iconRight={ArrowRight}>
          View full workflow
        </Button>
      </ScrollReveal>
    </section>
  );
}

function DocumentIntelligenceSection() {
  return (
    <section className="relative overflow-hidden border-y border-line bg-bg-subtle/60 py-20 sm:py-28">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-40 top-1/2 h-[34rem] w-[34rem] -translate-y-1/2 rounded-full bg-emerald-500/10 blur-3xl"
      />
      <div className="marketing-section relative grid items-center gap-12 lg:grid-cols-[1fr_1.05fr] lg:gap-16">
        <ScrollReveal>
          <SectionHeading
            eyebrow="AI document intelligence"
            title="Read the whole tender. Miss nothing important."
            description="BidQuiver parses every page, detects sections, and turns dense prose into structured, source-linked obligations your team can verify."
          />
          <ul className="mt-8 space-y-3">
            {[
              { icon: FileSearch, title: 'Page-level provenance', body: 'Every clause keeps the document, page, and excerpt it came from.' },
              { icon: ScanText, title: 'Scanned-page detection', body: 'Low-quality or scanned pages are flagged instead of silently treated as empty.' },
              { icon: ListChecks, title: 'Structured requirements', body: 'Obligations become reviewable records, not a wall of raw text.' },
              { icon: Lock, title: 'Untrusted input isolation', body: 'Instructions inside uploads are handled as data, never as commands.' },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.title} className="flex items-start gap-3.5">
                  <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-line bg-surface text-primary">
                    <Icon size={16} strokeWidth={1.7} aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-sm font-medium text-fg">{item.title}</p>
                    <p className="mt-0.5 text-caption leading-relaxed text-fg-muted">{item.body}</p>
                  </div>
                </li>
              );
            })}
          </ul>
          <Button as={Link} to="/features#tender-analysis" variant="secondary" className="btn-pill mt-8 px-5" iconRight={ArrowRight}>
            Explore document intelligence
          </Button>
        </ScrollReveal>

        <ScrollReveal delay={140} className="relative">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -inset-6 rounded-[3rem] bg-[radial-gradient(closest-side,rgba(16,185,129,0.2),transparent_75%)] blur-2xl"
          />
          <div className="relative mx-auto max-w-lg">
            {/* Main document sheet */}
            <div className="glass-panel relative rounded-3xl p-5 shadow-panel sm:p-6">
              <div className="flex items-center justify-between gap-3 border-b border-line pb-4">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary-soft text-primary">
                    <FileText size={16} strokeWidth={1.7} aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-caption font-semibold text-fg">RFP_Security_Annex.pdf</p>
                    <p className="text-[11px] text-fg-subtle">38 pages · processed · indexed</p>
                  </div>
                </div>
                <span className="rounded-full border border-primary/25 bg-primary-soft px-2.5 py-1 text-[10px] font-medium text-primary">
                  Page 14
                </span>
              </div>

              <div className="mt-4 space-y-3">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-fg-subtle">
                  4.2 Security &amp; Information Governance
                </p>
                <p className="relative rounded-xl border border-emerald-300/25 bg-emerald-400/10 px-3.5 py-3 text-[13px] leading-relaxed text-fg">
                  The bidder shall hold a valid ISO 27001 certificate covering managed operations.
                  Supporting evidence must remain valid through contract award.
                  <span className="absolute -right-2 -top-2 flex h-5 w-5 items-center justify-center rounded-full bg-primary text-ink-950 shadow-glow-sm">
                    <Sparkles size={11} aria-hidden="true" />
                  </span>
                </p>
                <div className="space-y-2" aria-hidden="true">
                  <span className="block h-2 w-full rounded-full bg-line/80" />
                  <span className="block h-2 w-10/12 rounded-full bg-line/70" />
                  <span className="block h-2 w-11/12 rounded-full bg-line/60" />
                  <span className="block h-2 w-7/12 rounded-full bg-line/50" />
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  <span className="rounded-full bg-success-soft px-2.5 py-1 text-[11px] font-medium text-success">
                    Requirement · ISO 27001
                  </span>
                  <span className="rounded-full bg-warning-soft px-2.5 py-1 text-[11px] font-medium text-warning">
                    Scanned page flagged · p.22
                  </span>
                </div>
              </div>
            </div>

            {/* Floating extraction chips */}
            <div className="float-soft absolute -right-2 -top-6 hidden rounded-2xl border border-primary/25 bg-surface px-3.5 py-2.5 shadow-lg sm:block">
              <p className="flex items-center gap-1.5 text-[11px] font-semibold text-fg">
                <Quote size={12} className="text-primary" aria-hidden="true" /> Citation ready
              </p>
              <p className="mt-0.5 font-mono text-[10px] text-fg-subtle">[D2 · p.14]</p>
            </div>
            <div
              className="float-soft absolute -left-4 -top-7 hidden rounded-2xl border border-line bg-surface px-3.5 py-2.5 shadow-lg sm:block"
              style={{ animationDelay: '1.4s' }}
            >
              <p className="text-[11px] font-semibold text-fg">30 requirements mapped</p>
              <p className="mt-0.5 text-[10px] text-fg-subtle">Across 6 categories</p>
            </div>
          </div>
        </ScrollReveal>
      </div>
    </section>
  );
}

function ComplianceRiskSection() {
  return (
    <section className="marketing-section py-20 sm:py-28">
      <ScrollReveal>
        <SectionHeading
          align="center"
          eyebrow="Compliance &amp; risk"
          title="Know if you can win — before you write."
          description="Score every requirement against company evidence and surface contractual exposure early, with the clause behind every finding."
        />
      </ScrollReveal>

      <div className="mt-12 grid gap-6 lg:grid-cols-2">
        <ScrollReveal className="relative">
          <div className="feature-card flex h-full flex-col">
            <div className="flex items-start gap-3.5">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-primary/25 bg-primary-soft text-primary">
                <ShieldCheck size={20} strokeWidth={1.7} aria-hidden="true" />
              </span>
              <div>
                <h3 className="font-display text-lg font-semibold tracking-[-0.015em] text-fg">
                  Compliance assessment
                </h3>
                <p className="mt-1 text-caption leading-relaxed text-fg-muted">
                  A weighted matrix compares each requirement with your company knowledge base and
                  returns compliant, partial, non-compliant, or not-verifiable verdicts with gap notes.
                </p>
              </div>
            </div>
            <div className="mt-6 flex-1">
              <AppPreview variant="compliance" caption="Illustrative compliance matrix using example data" />
            </div>
            <Link
              to="/features#compliance"
              className="mt-5 inline-flex items-center gap-1 text-caption font-medium text-primary hover:text-primary-hover"
            >
              Explore compliance analysis <ArrowRight size={13} aria-hidden="true" />
            </Link>
          </div>
        </ScrollReveal>

        <ScrollReveal delay={130} className="relative">
          <div className="feature-card flex h-full flex-col">
            <div className="flex items-start gap-3.5">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-warning/25 bg-warning-soft text-warning">
                <ShieldAlert size={20} strokeWidth={1.7} aria-hidden="true" />
              </span>
              <div>
                <h3 className="font-display text-lg font-semibold tracking-[-0.015em] text-fg">
                  Risk analysis
                </h3>
                <p className="mt-1 text-caption leading-relaxed text-fg-muted">
                  Clause-level detectors highlight severity, likelihood, category, and mitigation notes
                  beside the source text that triggered each finding.
                </p>
              </div>
            </div>
            <div className="mt-6 flex-1">
              <AppPreview variant="risk" caption="Illustrative risk findings using example data" />
            </div>
            <Link
              to="/features#risk"
              className="mt-5 inline-flex items-center gap-1 text-caption font-medium text-primary hover:text-primary-hover"
            >
              Explore risk assessment <ArrowRight size={13} aria-hidden="true" />
            </Link>
          </div>
        </ScrollReveal>
      </div>
    </section>
  );
}

function BidGenerationSection() {
  return (
    <section className="relative overflow-hidden border-y border-line bg-bg-subtle/60 py-20 sm:py-28">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-40 top-1/3 h-[34rem] w-[34rem] rounded-full bg-emerald-500/10 blur-3xl"
      />
      <div className="marketing-section relative grid items-center gap-12 lg:grid-cols-[1.1fr_1fr] lg:gap-16">
        <ScrollReveal delay={120} className="order-2 lg:order-1">
          <div className="relative">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -inset-6 rounded-[3rem] bg-[radial-gradient(closest-side,rgba(16,185,129,0.18),transparent_75%)] blur-2xl"
            />
            <div className="relative">
              <AppPreview variant="bid" caption="Illustrative bid workspace using example data" />
            </div>
            <div className="float-soft mt-5 ml-auto hidden max-w-xs rounded-2xl border border-primary/25 bg-surface px-2 py-1 shadow-lg sm:block">
              <AppPreview variant="finance" caption="Illustrative financial schedule using example data" />
            </div>
          </div>
        </ScrollReveal>

        <ScrollReveal className="order-1 lg:order-2">
          <SectionHeading
            eyebrow="Bid generation"
            title="From blank page to grounded proposal in minutes."
            description="A consistent 16-section draft is assembled from verified company facts and tender requirements, with citations or explicit placeholders wherever evidence is missing."
          />
          <ul className="mt-8 space-y-4">
            {[
              { icon: FileText, title: '16-section proposal structure', body: 'Executive summary, methodology, quality plan, team, pricing, and more.' },
              { icon: Quote, title: 'Citations or placeholders', body: 'Unsupported claims become explicit placeholders, never invented facts.' },
              { icon: GitCompareArrows, title: 'Edit, compare, and approve', body: 'Section-level editing, revision snapshots, and approval locking protect approved text.' },
              { icon: Calculator, title: 'Decimal-safe financials', body: 'Server-side totals in decimal minor units with half-up rounding.' },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.title} className="flex gap-3.5">
                  <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-line bg-surface text-primary">
                    <Icon size={16} strokeWidth={1.7} aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-sm font-medium text-fg">{item.title}</p>
                    <p className="mt-0.5 text-caption leading-relaxed text-fg-muted">{item.body}</p>
                  </div>
                </li>
              );
            })}
          </ul>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button as={Link} to="/features#bid-generation" className="btn-pill px-5" iconRight={ArrowRight}>
              Explore bid generation
            </Button>
            <Button as={Link} to="/how-it-works" variant="secondary" className="btn-pill px-5">
              See the workflow
            </Button>
          </div>
        </ScrollReveal>
      </div>
    </section>
  );
}

function SolutionsSection() {
  const spans = ['lg:col-span-3', 'lg:col-span-3', 'lg:col-span-2', 'lg:col-span-2', 'lg:col-span-2'];
  return (
    <section className="marketing-section py-20 sm:py-28">
      <ScrollReveal>
        <SectionHeading
          eyebrow="Industry solutions"
          title="One tender workflow, adapted to your team"
          description="A focused consultancy and a national contractor answer the same RFP differently. BidQuiver keeps the record, rules, and approval gates consistent across every team."
        />
      </ScrollReveal>

      <div className="mt-12 grid gap-4 lg:grid-cols-6">
        {SOLUTIONS.map((solution, index) => {
          const Icon = solution.icon;
          return (
            <ScrollReveal
              key={solution.key}
              delay={index * 60}
              className={cn('feature-card group flex flex-col p-6', spans[index])}
            >
              <div className="flex items-center justify-between gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl border border-line bg-bg text-primary transition-colors group-hover:border-primary/40 group-hover:bg-primary-soft">
                  <Icon size={18} strokeWidth={1.7} aria-hidden="true" />
                </span>
                <span className="font-mono text-[11px] text-fg-subtle">
                  {String(index + 1).padStart(2, '0')}
                </span>
              </div>
              <h3 className="mt-4 text-base font-semibold tracking-[-0.01em] text-fg">
                {solution.name}
              </h3>
              <p className="mt-1.5 text-caption leading-relaxed text-fg-muted">{solution.tagline}</p>
              <ul className="mt-4 flex flex-wrap gap-1.5">
                {solution.outcomes.slice(0, 2).map((outcome) => (
                  <li
                    key={outcome}
                    className="inline-flex items-center gap-1.5 rounded-full border border-line bg-bg px-2.5 py-1 text-[11px] text-fg-muted"
                  >
                    <Check size={11} className="text-primary" aria-hidden="true" />
                    {outcome}
                  </li>
                ))}
              </ul>
              <Link
                to={`/solutions#${solution.key}`}
                className="mt-auto inline-flex items-center gap-1 pt-5 text-caption font-medium text-primary transition-colors hover:text-primary-hover"
              >
                See how it works <ArrowRight size={13} aria-hidden="true" />
              </Link>
            </ScrollReveal>
          );
        })}
      </div>
    </section>
  );
}

function SecuritySection() {
  return (
    <section className="relative overflow-hidden border-y border-line bg-bg-subtle/60 py-20 sm:py-28">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-80 bg-[radial-gradient(50%_100%_at_50%_0%,rgba(16,185,129,0.14),transparent_75%)]"
      />
      <div className="marketing-section relative grid gap-12 lg:grid-cols-[0.85fr_1.15fr] lg:gap-16">
        <ScrollReveal>
          <SectionHeading
            eyebrow="Enterprise security"
            title="Real controls, enforced where it matters."
            description="Every control listed here reflects behavior implemented directly in this codebase. No third-party certification or unverified claim is made."
          />
          <p className="mt-6 flex items-start gap-2.5 rounded-2xl border border-line bg-surface/70 px-4 py-3.5 text-caption leading-relaxed text-fg-muted">
            <Layers size={16} strokeWidth={1.7} className="mt-0.5 shrink-0 text-primary" aria-hidden="true" />
            Role checks, ownership boundaries, and approval locks are enforced by the API — not only
            by hiding interface controls.
          </p>
          <div className="mt-6 flex flex-wrap gap-2">
            {['Role-based access', 'Owner-scoped data', 'Audit trail', 'No auto-submission'].map((chip) => (
              <span key={chip} className="hero-pill">
                <ShieldCheck size={12} className="text-primary" aria-hidden="true" />
                {chip}
              </span>
            ))}
          </div>
        </ScrollReveal>

        <div className="grid gap-4 sm:grid-cols-2">
          {SECURITY.map((item, index) => {
            const Icon = item.icon;
            return (
              <ScrollReveal
                key={item.title}
                delay={index * 50}
                className="rounded-2xl border border-line bg-surface/60 p-5 backdrop-blur-sm transition-colors hover:border-primary/35"
              >
                <span className="inline-flex rounded-xl border border-line bg-bg p-2 text-primary">
                  <Icon size={17} strokeWidth={1.7} aria-hidden="true" />
                </span>
                <p className="mt-3.5 text-sm font-semibold text-fg">{item.title}</p>
                <p className="mt-1.5 text-caption leading-relaxed text-fg-muted">{item.body}</p>
              </ScrollReveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function PricingPreviewSection() {
  return (
    <section className="marketing-section py-20 sm:py-28">
      <ScrollReveal>
        <SectionHeading
          align="center"
          eyebrow="Pricing structure"
          title="Clear capability tiers for bid teams"
          description="Plans below reflect the platform capability split. No commercial prices are hardcoded in this deployment."
        />
      </ScrollReveal>

      <div className="mt-12 grid gap-5 lg:grid-cols-3">
        {PLANS.map((plan, index) => (
          <ScrollReveal
            key={plan.key}
            delay={index * 80}
            className={cn(
              'relative flex flex-col rounded-3xl border p-6 sm:p-7',
              plan.highlight
                ? 'border-primary/45 bg-surface shadow-glow'
                : 'border-line bg-surface/60 backdrop-blur-sm'
            )}
          >
            {plan.highlight && (
              <>
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-8 -top-px h-px bg-gradient-to-r from-transparent via-primary to-transparent"
                />
                <span className="absolute -top-3 left-6">
                  <Badge tone="primary">Recommended</Badge>
                </span>
              </>
            )}
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-lg font-semibold tracking-[-0.015em] text-fg">
                {plan.name}
              </h3>
              <span
                className={cn(
                  'flex h-9 w-9 items-center justify-center rounded-xl border',
                  plan.highlight
                    ? 'border-primary/30 bg-primary-soft text-primary'
                    : 'border-line bg-bg text-fg-subtle'
                )}
                aria-hidden="true"
              >
                {index === 0 ? <Layers size={16} /> : index === 1 ? <Sparkles size={16} /> : <ShieldCheck size={16} />}
              </span>
            </div>
            <p className="mt-1.5 text-caption text-fg-muted">{plan.tagline}</p>
            <div className="mt-6 border-t border-line pt-5">
              <p className="text-2xl font-semibold tracking-[-0.025em] text-fg">{plan.price}</p>
              <p className="mt-0.5 text-caption text-fg-subtle">{plan.priceNote}</p>
            </div>
            <ul className="mt-6 flex-1 space-y-2.5">
              {plan.features.slice(0, 5).map((feature) => (
                <li key={feature} className="flex items-start gap-2 text-caption leading-relaxed text-fg-muted">
                  <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary">
                    <Check size={10} strokeWidth={2.4} aria-hidden="true" />
                  </span>
                  {feature}
                </li>
              ))}
            </ul>
            <Button
              as={Link}
              to={plan.cta.to}
              variant={plan.highlight ? 'primary' : 'secondary'}
              className="btn-pill mt-7"
              fullWidth
              iconRight={ArrowRight}
            >
              {plan.cta.label}
            </Button>
          </ScrollReveal>
        ))}
      </div>

      <p className="mx-auto mt-7 max-w-2xl text-center text-caption text-fg-subtle">
        {PRICING_NOTICE}{' '}
        <Link to="/pricing" className="link">
          View full capability matrix
        </Link>
      </p>
    </section>
  );
}

function FaqPreviewSection() {
  const faqPreview = FAQ_CATEGORIES.flatMap((category) => category.items).slice(0, 5);
  return (
    <section className="relative border-y border-line bg-bg-subtle/60 py-20 sm:py-28">
      <div className="marketing-section">
        <ScrollReveal>
          <SectionHeading
            align="center"
            eyebrow="FAQ"
            title="Answers before you upload a document"
            description="How BidQuiver handles files, extraction, grounding, financials, and access control."
          />
        </ScrollReveal>
        <ScrollReveal delay={100} className="mx-auto mt-10 max-w-3xl">
          <FaqAccordion items={faqPreview} defaultOpen={0} />
        </ScrollReveal>
        <ScrollReveal delay={150} className="mt-8 flex justify-center">
          <Button as={Link} to="/faq" variant="secondary" className="btn-pill px-5" iconRight={ArrowRight}>
            Read all FAQs
          </Button>
        </ScrollReveal>
      </div>
    </section>
  );
}

function PrinciplesStrip() {
  return (
    <section className="marketing-section pt-16">
      <div className="grid gap-4 sm:grid-cols-3">
        {[
          { icon: Users, title: 'Designed for bid teams', body: 'Clear ownership, review states, and role-based boundaries across tenders.' },
          { icon: Calculator, title: 'Decimal-safe pricing', body: 'Authoritative server-side minor-unit arithmetic with half-up rounding.' },
          { icon: GitCompareArrows, title: 'Reversible revisions', body: 'Every saved snapshot can be compared section by section and restored safely.' },
        ].map((item, index) => {
          const Icon = item.icon;
          return (
            <ScrollReveal
              key={item.title}
              delay={index * 70}
              className="rounded-2xl border border-line bg-surface/60 p-5 backdrop-blur-sm"
            >
              <Icon size={18} strokeWidth={1.7} className="text-primary" aria-hidden="true" />
              <p className="mt-3 text-sm font-semibold text-fg">{item.title}</p>
              <p className="mt-1 text-caption leading-relaxed text-fg-muted">{item.body}</p>
            </ScrollReveal>
          );
        })}
      </div>
    </section>
  );
}

export default function LandingPage() {
  const { status, isAdmin } = useAuth();
  const authenticated = status === 'authenticated';
  const primaryHref = authenticated ? (isAdmin ? '/admin' : '/dashboard') : '/register';
  const primaryLabel = authenticated ? 'Open Workspace' : 'Get Started';

  return (
    <>
      <HeroSection primaryHref={primaryHref} primaryLabel={primaryLabel} />
      <ShowcaseSection />
      <BentoFeaturesSection />
      <WorkflowSection />
      <DocumentIntelligenceSection />
      <ComplianceRiskSection />
      <BidGenerationSection />
      <SolutionsSection />
      <SecuritySection />
      <PricingPreviewSection />
      <FaqPreviewSection />
      <PrinciplesStrip />
      <CtaBand />
    </>
  );
}
