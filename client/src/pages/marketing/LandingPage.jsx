import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BadgeCheck,
  Bot,
  Check,
  CircleSlash,
  FileSearch,
  FileText,
  FileWarning,
  GitCompareArrows,
  Layers,
  Lock,
  Quote,
  ScanText,
  ScrollText,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import AppPreview from '../../components/marketing/AppPreview.jsx';
import CtaBand from '../../components/marketing/CtaBand.jsx';
import FaqAccordion from '../../components/marketing/FaqAccordion.jsx';
import HeroBackdrop from '../../components/marketing/HeroBackdrop.jsx';
import ScrollReveal from '../../components/marketing/ScrollReveal.jsx';
import SectionHeading from '../../components/marketing/SectionHeading.jsx';
import Badge from '../../components/ui/Badge.jsx';
import Button from '../../components/ui/Button.jsx';
import { FAQ_CATEGORIES } from '../../data/faq.js';
import { PLANS, PRICING_NOTICE } from '../../data/pricing.js';
import { SOLUTIONS } from '../../data/solutions.js';
import { WORKFLOW } from '../../data/workflow.js';
import { useAuth } from '../../hooks/useAuth.js';
import { cn } from '../../utils/cn.js';

const SHOWCASE = [
  {
    key: 'dashboard',
    label: 'Tender Intelligence',
    to: '/features#tender-analysis',
    blurb: 'One overview of every tender, its status, and the review queue waiting on a human decision.',
  },
  {
    key: 'analysis',
    label: 'Document Analysis',
    to: '/features#document-processing',
    blurb: 'Pages become source-linked extracted text and categorised requirements, with scanned pages flagged.',
  },
  {
    key: 'assistant',
    label: 'AI Assistant',
    to: '/features#tender-chat',
    blurb: 'Ask focused questions across a tender. Answers stream back with citations to document pages and excerpts.',
  },
  {
    key: 'compliance',
    label: 'Compliance Assessment',
    to: '/features#compliance',
    blurb: 'A weighted matrix scores each requirement against your company knowledge base and explains every gap.',
  },
  {
    key: 'risk',
    label: 'Risk Analysis',
    to: '/features#risk',
    blurb: 'Contractual, financial and delivery risks surface early with severity, likelihood and mitigation notes.',
  },
  {
    key: 'bid',
    label: 'Bid Generation',
    to: '/features#bid-generation',
    blurb: 'A consistent 16-section proposal grounded in recorded evidence, with citations or explicit placeholders.',
  },
  {
    key: 'finance',
    label: 'Financial Builder',
    to: '/features#financial',
    blurb: 'Itemised commercial schedules with server-side decimal arithmetic and half-up rounding.',
  },
  {
    key: 'analytics',
    label: 'Analytics',
    to: '/features#versions',
    blurb: 'Workspace analytics computed from stored tender records: volumes, status split and compliance scores.',
  },
];

const SECURITY = [
  {
    icon: ShieldCheck,
    title: 'Role-based permissions',
    body: 'Every workspace route requires authentication and administrator routes require an admin role, enforced by the API.',
  },
  {
    icon: Lock,
    title: 'Owner-scoped workspaces',
    body: 'Tenders, documents, bids and exports are scoped to their owner and served with private, no-store caching.',
  },
  {
    icon: ScrollText,
    title: 'Audit logging',
    body: 'Tender updates, document processing, review decisions and exports are recorded with actor and timestamp.',
  },
  {
    icon: BadgeCheck,
    title: 'Approval workflows',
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
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-50" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-primary" />
            </span>
            AI-Powered Tender Intelligence
          </p>

          <h1 className="hero-enter font-display mt-7 text-hero text-gradient-hero" style={{ '--enter-delay': '90ms' }}>
            Bid Smarter.
            <br />
            Win with Confidence.
          </h1>

          <p
            className="hero-enter mx-auto mt-6 max-w-2xl text-base leading-relaxed text-fg-muted sm:text-lg"
            style={{ '--enter-delay': '180ms' }}
          >
            Analyze complex tender documents, identify compliance gaps, assess risks, and generate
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
              as="a"
              href="#product"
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
            {['Page-level source citations', 'Decimal-safe financial totals', 'Human approval locks'].map((item) => (
              <li key={item} className="inline-flex items-center gap-1.5">
                <Check size={14} className="text-primary" aria-hidden="true" />
                {item}
              </li>
            ))}
          </ul>
        </div>

        {/* Dashboard preview emerging from a glowing lime planetary horizon */}
        <div className="relative mx-auto mt-16 max-w-5xl sm:mt-20">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 top-[-2rem] z-0 h-[26rem] w-[150%] max-w-none -translate-x-1/2 sm:top-[-4rem] sm:h-[34rem]"
          >
            {/* Horizon glow */}
            <div className="ambient-glow absolute inset-x-[6%] bottom-0 top-[16%] rounded-[100%] bg-[radial-gradient(58%_70%_at_50%_0%,rgba(217,249,157,0.5)_0%,rgba(190,242,100,0.26)_28%,rgba(101,163,13,0.12)_48%,rgba(16,18,16,0)_72%)] blur-2xl" />
            {/* Luminous horizon rim */}
            <svg
              className="absolute inset-x-0 top-0 h-full w-full overflow-visible"
              viewBox="0 0 1440 480"
              fill="none"
              preserveAspectRatio="none"
            >
              <defs>
                <linearGradient id="horizon-rim" x1="0" y1="0" x2="1440" y2="0" gradientUnits="userSpaceOnUse">
                  <stop offset="0" stopColor="#A3E635" stopOpacity="0" />
                  <stop offset="0.2" stopColor="#BEF264" stopOpacity="0.65" />
                  <stop offset="0.5" stopColor="#F7FEE7" stopOpacity="0.95" />
                  <stop offset="0.8" stopColor="#BEF264" stopOpacity="0.65" />
                  <stop offset="1" stopColor="#A3E635" stopOpacity="0" />
                </linearGradient>
                <radialGradient id="horizon-fill" cx="0.5" cy="0" r="0.75">
                  <stop offset="0" stopColor="#D9F99D" stopOpacity="0.4" />
                  <stop offset="0.45" stopColor="#BEF264" stopOpacity="0.16" />
                  <stop offset="0.8" stopColor="#65A30D" stopOpacity="0.05" />
                  <stop offset="1" stopColor="#101210" stopOpacity="0" />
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
                strokeOpacity="0.38"
                strokeWidth="1"
              />
            </svg>
            {/* Planet body (dark theme) */}
            <div className="absolute inset-x-[4%] top-[40%] hidden h-[115%] rounded-[100%] border-t border-lime-100/50 bg-[radial-gradient(ellipse_at_50%_0%,rgba(217,249,157,0.5)_0%,rgba(163,230,53,0.28)_7%,rgba(101,163,13,0.2)_15%,#1B2116_38%,#101210_64%)] shadow-[0_-30px_80px_-10px_rgba(190,242,100,0.4)] dark:block" />
            {/* Soft horizon wash (light theme) */}
            <div className="absolute inset-x-[2%] top-[42%] block h-[105%] rounded-[100%] bg-[radial-gradient(ellipse_at_50%_0%,rgba(190,242,100,0.5)_0%,rgba(190,242,100,0.14)_38%,transparent_68%)] blur-2xl dark:hidden" />
          </div>

          <div className="hero-enter relative z-10" style={{ '--enter-delay': '440ms' }}>
            <div
              aria-hidden="true"
              className="absolute -inset-x-8 -top-6 bottom-10 rounded-[3rem] bg-[radial-gradient(closest-side,rgba(190,242,100,0.22),transparent_75%)] blur-3xl"
            />
            <div className="relative rounded-[1.5rem] border border-primary/20 bg-surface/70 p-2 shadow-panel backdrop-blur-xl dark:bg-[#171A16]/85 sm:p-3">
              <div className="mb-2 flex items-center justify-between gap-2 px-2 pt-1 sm:mb-3">
                <span className="inline-flex items-center gap-2 text-[11px] font-medium text-fg-muted">
                  <span className="h-1.5 w-1.5 rounded-full bg-primary shadow-glow-sm" aria-hidden="true" />
                  Illustrative workspace preview
                </span>
                <span className="inline-flex items-center gap-1.5" aria-hidden="true">
                  <span className="h-2 w-2 rounded-full bg-line-strong" />
                  <span className="h-2 w-2 rounded-full bg-line-strong" />
                  <span className="h-2 w-2 rounded-full bg-line-strong" />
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
  const [showcase, setShowcase] = useState(SHOWCASE[0].key);
  const active = SHOWCASE.find((tab) => tab.key === showcase) || SHOWCASE[0];

  return (
    <section id="product" className="marketing-section scroll-mt-20 py-20 sm:py-28">
      <ScrollReveal>
        <SectionHeading
          align="center"
          eyebrow="Inside the platform"
          title="One workspace. Every stage of the bid."
          description="Switch views to see how BidQuiver structures tender intelligence, document analysis, AI conversations, compliance checks, risk findings, proposal drafts, commercial schedules and analytics."
        />
      </ScrollReveal>

      <ScrollReveal delay={80} className="mt-9">
        <div
          role="tablist"
          aria-label="Product showcase views"
          className="mx-auto flex max-w-4xl gap-2 overflow-x-auto px-1 pb-2 sm:flex-wrap sm:justify-center sm:overflow-visible"
        >
          {SHOWCASE.map((tab) => {
            const isActive = tab.key === showcase;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                id={`showcase-tab-${tab.key}`}
                aria-selected={isActive}
                aria-controls="showcase-panel"
                onClick={() => setShowcase(tab.key)}
                className={cn(
                  'shrink-0 rounded-full border px-4 py-2 text-label transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
                  isActive
                    ? 'border-primary/45 bg-primary-soft text-primary'
                    : 'border-line bg-surface/60 text-fg-muted hover:border-line-strong hover:text-fg'
                )}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </ScrollReveal>

      <ScrollReveal delay={140} className="relative mx-auto mt-8 max-w-5xl">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-x-10 -top-10 bottom-0 rounded-[3rem] bg-[radial-gradient(closest-side,rgba(190,242,100,0.14),transparent_75%)] blur-2xl"
        />
        <div
          key={showcase}
          id="showcase-panel"
          role="tabpanel"
          aria-labelledby={`showcase-tab-${active.key}`}
          className="relative animate-fade-in rounded-[1.5rem] border border-line bg-surface/40 p-2 shadow-panel backdrop-blur-sm sm:p-3"
        >
          <AppPreview variant={showcase} />
        </div>
        <div className="mx-auto mt-5 flex max-w-2xl flex-col items-center gap-2 text-center">
          <p className="text-sm leading-relaxed text-fg-muted">{active.blurb}</p>
          <Link
            to={active.to}
            className="inline-flex items-center gap-1 text-caption font-medium text-primary transition-colors hover:text-primary-hover"
          >
            Explore {active.label} <ArrowRight size={13} aria-hidden="true" />
          </Link>
        </div>
      </ScrollReveal>
    </section>
  );
}

function BentoSection() {
  return (
    <section id="features" className="relative scroll-mt-20 border-y border-line bg-bg-subtle/60 py-20 sm:py-28">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-72 bg-[radial-gradient(50%_100%_at_50%_0%,rgba(190,242,100,0.12),transparent_75%)]"
      />
      <div className="marketing-section relative">
        <ScrollReveal>
          <SectionHeading
            eyebrow="Core capabilities"
            title="Built for the way formal bids are actually won."
            description="Every panel below reflects a capability implemented in this repository, operating on your stored tender records and company knowledge base."
          />
        </ScrollReveal>

        <div className="mt-12 grid gap-4 lg:grid-cols-6">
          {/* Document extraction — large */}
          <ScrollReveal className="feature-card group flex flex-col lg:col-span-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <span className="inline-flex w-fit rounded-lg border border-primary/25 bg-primary-soft p-2.5 text-primary">
                  <FileSearch size={19} strokeWidth={1.7} aria-hidden="true" />
                </span>
                <h3 className="font-display mt-4 text-xl font-medium tracking-[-0.02em] text-fg">
                  Read the whole tender. Miss nothing important.
                </h3>
                <p className="mt-2 max-w-lg text-sm leading-relaxed text-fg-muted">
                  BidQuiver parses every page, detects sections, and turns dense prose into
                  structured, source-linked obligations your team can verify.
                </p>
              </div>
              <span className="hidden shrink-0 rounded-full border border-line bg-bg px-2.5 py-1 font-mono text-[10px] text-fg-subtle sm:inline">
                Page 14
              </span>
            </div>

            <div className="mt-6 grid flex-1 gap-3 sm:grid-cols-[1.35fr_1fr]">
              <div className="rounded-xl border border-line bg-bg p-4">
                <div className="flex items-center justify-between text-[11px] text-fg-subtle">
                  <span className="inline-flex items-center gap-1.5 font-mono">
                    <FileText size={12} aria-hidden="true" /> RFP_Security_Annex.pdf
                  </span>
                  <span className="inline-flex items-center gap-1 text-primary">
                    <ScanText size={12} aria-hidden="true" /> Indexed
                  </span>
                </div>
                <p className="mt-3 text-[11px] font-medium uppercase tracking-[0.1em] text-fg-subtle">
                  4.2 Security &amp; Information Governance
                </p>
                <p className="mt-2 rounded-lg border border-primary/25 bg-primary-soft/70 px-3 py-2.5 text-[12px] leading-relaxed text-fg">
                  The bidder shall hold a valid ISO 27001 certificate covering managed operations.
                  Supporting evidence must remain valid through contract award.
                </p>
                <div className="mt-3 space-y-1.5" aria-hidden="true">
                  <span className="block h-1.5 w-11/12 rounded-full bg-line" />
                  <span className="block h-1.5 w-9/12 rounded-full bg-line" />
                  <span className="block h-1.5 w-10/12 rounded-full bg-line/70" />
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  <span className="inline-flex items-center gap-1 rounded-full bg-success-soft px-2 py-0.5 text-[10px] font-medium text-success">
                    <Quote size={10} aria-hidden="true" /> Citation ready
                  </span>
                  <span className="rounded-full bg-warning-soft px-2 py-0.5 text-[10px] font-medium text-warning">
                    Scanned page flagged · p.22
                  </span>
                </div>
              </div>
              <div className="rounded-xl border border-line bg-bg p-4">
                <p className="text-[11px] font-medium text-fg">Requirements</p>
                <ul className="mt-2 divide-y divide-line">
                  {[
                    ['ISO 27001 certificate', 'bg-success', 'p.14'],
                    ['5 years sector experience', 'bg-success', 'p.18'],
                    ['Performance bond 10%', 'bg-warning', 'p.27'],
                    ['Regional support desk', 'bg-line-strong', 'p.31'],
                  ].map(([label, tone, page]) => (
                    <li key={label} className="flex items-center gap-2 py-2 text-[11px]">
                      <span className={cn('h-1.5 w-1.5 shrink-0 rounded-full', tone)} aria-hidden="true" />
                      <span className="min-w-0 flex-1 truncate text-fg">{label}</span>
                      <span className="font-mono text-[10px] text-fg-subtle">{page}</span>
                    </li>
                  ))}
                </ul>
                <p className="mt-2 font-mono text-[10px] text-fg-subtle">Example extraction</p>
              </div>
            </div>
          </ScrollReveal>

          {/* AI assistant */}
          <ScrollReveal delay={60} className="feature-card group flex flex-col lg:col-span-2">
            <span className="inline-flex w-fit rounded-lg border border-line bg-bg p-2 text-primary transition-colors group-hover:border-primary/40 group-hover:bg-primary-soft">
              <Bot size={17} strokeWidth={1.7} aria-hidden="true" />
            </span>
            <h3 className="mt-4 text-sm font-semibold tracking-[-0.01em] text-fg">AI Assistant with citations</h3>
            <p className="mt-1.5 text-caption leading-relaxed text-fg-muted">
              Ask focused questions across your tender and receive streamed, source-grounded answers.
            </p>
            <div className="mt-5 flex-1 space-y-2.5 rounded-xl border border-line bg-bg p-3">
              <p className="ml-auto w-fit max-w-[92%] rounded-lg rounded-tr-sm border border-line-strong bg-surface-elevated px-2.5 py-1.5 text-[11px] text-fg">
                Which certificates are mandatory?
              </p>
              <div className="rounded-lg rounded-tl-sm border border-line bg-surface px-2.5 py-2">
                <p className="text-[11px] leading-relaxed text-fg-muted">
                  ISO 27001 covering managed operations; evidence valid through award.
                </p>
                <span className="mt-1.5 inline-flex rounded border border-primary/25 bg-primary-soft px-1.5 py-0.5 font-mono text-[10px] font-medium text-primary">
                  [D1 · p.14]
                </span>
              </div>
              <div className="flex items-center gap-1.5 pl-1" aria-hidden="true">
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-primary [animation-delay:-0.3s]" />
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-primary [animation-delay:-0.15s]" />
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-primary" />
                <span className="ml-1 text-[10px] text-fg-subtle">Streaming answer</span>
              </div>
            </div>
            <Link
              to="/features#tender-chat"
              className="mt-4 inline-flex items-center gap-1 text-caption font-medium text-primary transition-colors hover:text-primary-hover"
            >
              Explore AI assistant <ArrowRight size={13} aria-hidden="true" />
            </Link>
          </ScrollReveal>

          {/* Compliance */}
          <ScrollReveal delay={80} className="feature-card group flex flex-col lg:col-span-2">
            <span className="inline-flex w-fit rounded-lg border border-line bg-bg p-2 text-primary transition-colors group-hover:border-primary/40 group-hover:bg-primary-soft">
              <ShieldCheck size={17} strokeWidth={1.7} aria-hidden="true" />
            </span>
            <h3 className="mt-4 text-sm font-semibold tracking-[-0.01em] text-fg">Compliance indicators</h3>
            <p className="mt-1.5 text-caption leading-relaxed text-fg-muted">
              Score eligibility against company evidence before committing drafting time.
            </p>
            <div className="mt-5 flex-1 rounded-xl border border-line bg-bg p-3">
              <div className="flex items-end justify-between gap-2">
                <div>
                  <p className="text-[10px] text-fg-subtle">Weighted score</p>
                  <p className="text-lg font-semibold tabular text-fg">86%</p>
                </div>
                <span className="rounded-full bg-warning-soft px-2 py-0.5 text-[10px] font-medium text-warning">
                  Partial evidence
                </span>
              </div>
              <div className="mt-3 space-y-2">
                {[
                  ['Financial capacity', 'w-[92%]', 'bg-success'],
                  ['Technical capability', 'w-[86%]', 'bg-primary-solid'],
                  ['Certifications', 'w-[64%]', 'bg-warning'],
                  ['Local presence', 'w-[28%]', 'bg-danger'],
                ].map(([label, width, tone]) => (
                  <div key={label} className="space-y-1">
                    <div className="flex justify-between text-[10px] text-fg-muted">
                      <span>{label}</span>
                    </div>
                    <span className="block h-1.5 w-full rounded-full bg-surface-muted">
                      <span className={cn('block h-1.5 rounded-full', width, tone)} />
                    </span>
                  </div>
                ))}
              </div>
            </div>
            <Link
              to="/features#compliance"
              className="mt-4 inline-flex items-center gap-1 text-caption font-medium text-primary transition-colors hover:text-primary-hover"
            >
              Explore compliance <ArrowRight size={13} aria-hidden="true" />
            </Link>
          </ScrollReveal>

          {/* Risk */}
          <ScrollReveal delay={100} className="feature-card group flex flex-col lg:col-span-2">
            <span className="inline-flex w-fit rounded-lg border border-warning/25 bg-warning-soft p-2 text-warning">
              <ShieldAlert size={17} strokeWidth={1.7} aria-hidden="true" />
            </span>
            <h3 className="mt-4 text-sm font-semibold tracking-[-0.01em] text-fg">Risk visualization</h3>
            <p className="mt-1.5 text-caption leading-relaxed text-fg-muted">
              Surface contractual, financial and delivery exposure with the clause behind each finding.
            </p>
            <div className="mt-5 flex-1 space-y-2 rounded-xl border border-line bg-bg p-3">
              {[
                ['Uncapped liquidated damages', 'Contractual · p.41', 'High', 'bg-danger-soft text-danger'],
                ['120-day payment term', 'Financial · p.52', 'Medium', 'bg-warning-soft text-warning'],
                ['24×7 standby support', 'Delivery · p.63', 'Medium', 'bg-warning-soft text-warning'],
              ].map(([title, meta, level, tone]) => (
                <div key={title} className="flex items-start justify-between gap-2 rounded-lg border border-line bg-surface px-2.5 py-2">
                  <div className="min-w-0">
                    <p className="truncate text-[11px] font-medium text-fg">{title}</p>
                    <p className="mt-0.5 font-mono text-[10px] text-fg-subtle">{meta}</p>
                  </div>
                  <span className={cn('shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-medium', tone)}>
                    {level}
                  </span>
                </div>
              ))}
            </div>
            <Link
              to="/features#risk"
              className="mt-4 inline-flex items-center gap-1 text-caption font-medium text-primary transition-colors hover:text-primary-hover"
            >
              Explore risk analysis <ArrowRight size={13} aria-hidden="true" />
            </Link>
          </ScrollReveal>

          {/* Proposal preview */}
          <ScrollReveal delay={120} className="feature-card group flex flex-col lg:col-span-2">
            <span className="inline-flex w-fit rounded-lg border border-line bg-bg p-2 text-primary transition-colors group-hover:border-primary/40 group-hover:bg-primary-soft">
              <FileText size={17} strokeWidth={1.7} aria-hidden="true" />
            </span>
            <h3 className="mt-4 text-sm font-semibold tracking-[-0.01em] text-fg">Proposal preview</h3>
            <p className="mt-1.5 text-caption leading-relaxed text-fg-muted">
              A 16-section draft grounded in recorded facts, with explicit placeholders where evidence is missing.
            </p>
            <div className="mt-5 flex-1 rounded-xl border border-line bg-bg p-3">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-semibold text-fg">Executive summary</p>
                <span className="rounded-full bg-success-soft px-2 py-0.5 text-[10px] font-medium text-success">
                  Grounded
                </span>
              </div>
              <div className="mt-2.5 space-y-1.5" aria-hidden="true">
                <span className="block h-1.5 w-full rounded-full bg-line" />
                <span className="block h-1.5 w-11/12 rounded-full bg-line" />
                <span className="block h-1.5 w-8/12 rounded-full bg-line/70" />
              </div>
              <p className="mt-3 rounded-md border border-line bg-surface-muted px-2 py-1.5 font-mono text-[10px] font-medium text-primary">
                Citation [D2 · p.7]
              </p>
              <div className="mt-2">
                <span className="inline-flex rounded bg-warning-soft px-2 py-0.5 font-mono text-[10px] font-medium text-warning">
                  [COMPANY INFORMATION REQUIRED]
                </span>
              </div>
            </div>
            <Link
              to="/features#bid-generation"
              className="mt-4 inline-flex items-center gap-1 text-caption font-medium text-primary transition-colors hover:text-primary-hover"
            >
              Explore bid generation <ArrowRight size={13} aria-hidden="true" />
            </Link>
          </ScrollReveal>

          {/* Analytics strip */}
          <ScrollReveal delay={140} className="feature-card group flex flex-col lg:col-span-3">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="inline-flex w-fit rounded-lg border border-line bg-bg p-2 text-primary transition-colors group-hover:border-primary/40 group-hover:bg-primary-soft">
                  <Layers size={17} strokeWidth={1.7} aria-hidden="true" />
                </span>
                <h3 className="text-sm font-semibold tracking-[-0.01em] text-fg">Workspace analytics</h3>
              </div>
              <span className="font-mono text-[10px] text-fg-subtle">Example data</span>
            </div>
            <div className="mt-5 grid flex-1 gap-3 sm:grid-cols-[1.25fr_1fr]">
              <div className="rounded-xl border border-line bg-bg p-3">
                <p className="text-[11px] font-medium text-fg">Bid throughput</p>
                <div className="mt-3 flex h-24 items-end gap-2">
                  {[
                    ['Jul', 42, false],
                    ['Aug', 58, false],
                    ['Sep', 46, false],
                    ['Oct', 72, false],
                    ['Nov', 64, false],
                    ['Dec', 92, true],
                  ].map(([month, height, active]) => (
                    <div key={month} className="flex flex-1 flex-col items-center gap-1">
                      <span
                        className={cn('w-full rounded-t', active ? 'bg-primary-solid' : 'bg-line-strong/80')}
                        style={{ height: `${height}%` }}
                        aria-hidden="true"
                      />
                      <span className="font-mono text-[10px] text-fg-subtle">{month}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="flex flex-col justify-between gap-3">
                <div className="grid grid-cols-2 gap-2">
                  <div className="rounded-lg border border-line bg-bg p-2.5">
                    <p className="text-[10px] text-fg-subtle">Approved</p>
                    <p className="mt-0.5 text-base font-semibold tabular text-success">11</p>
                  </div>
                  <div className="rounded-lg border border-line bg-bg p-2.5">
                    <p className="text-[10px] text-fg-subtle">In review</p>
                    <p className="mt-0.5 text-base font-semibold tabular text-primary">7</p>
                  </div>
                </div>
                <p className="text-caption leading-relaxed text-fg-muted">
                  Pipeline value, status split and compliance scores are computed from stored tender records.
                </p>
              </div>
            </div>
          </ScrollReveal>

          {/* Governance */}
          <ScrollReveal delay={160} className="feature-card group flex flex-col lg:col-span-3">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="inline-flex w-fit rounded-lg border border-line bg-bg p-2 text-primary transition-colors group-hover:border-primary/40 group-hover:bg-primary-soft">
                  <GitCompareArrows size={17} strokeWidth={1.7} aria-hidden="true" />
                </span>
                <h3 className="text-sm font-semibold tracking-[-0.01em] text-fg">Governed review and export</h3>
              </div>
              <span className="rounded-full bg-success-soft px-2 py-0.5 text-[10px] font-medium text-success">
                Locked
              </span>
            </div>
            <ul className="mt-5 flex-1 space-y-2.5">
              {[
                'Section-level review states with recorded decisions',
                'Revision snapshots compared section by section',
                'Approval locks editing until deliberately reopened',
                'PDF, DOCX and JSON export from the approved version',
              ].map((item) => (
                <li key={item} className="flex items-start gap-2.5 rounded-lg border border-line bg-bg px-3 py-2.5 text-caption text-fg-muted">
                  <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary">
                    <Check size={10} strokeWidth={2.4} aria-hidden="true" />
                  </span>
                  {item}
                </li>
              ))}
            </ul>
            <Link
              to="/how-it-works"
              className="mt-4 inline-flex items-center gap-1 text-caption font-medium text-primary transition-colors hover:text-primary-hover"
            >
              See the full workflow <ArrowRight size={13} aria-hidden="true" />
            </Link>
          </ScrollReveal>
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
          eyebrow="Workflow"
          title="From tender upload to approved export"
          description="Analysis informs drafting, drafting informs human review, and review determines what locks for export."
        />
      </ScrollReveal>

      <div className="relative mt-14">
        {/* Animated connector rails */}
        <div aria-hidden="true" className="pointer-events-none absolute left-[7%] right-[7%] top-[1.4rem] hidden h-px bg-line xl:block">
          <div className="connector-flow h-full w-full opacity-90" />
        </div>
        <div aria-hidden="true" className="pointer-events-none absolute bottom-6 left-[1.375rem] top-6 w-px bg-line sm:hidden">
          <div className="connector-flow h-full w-full" />
        </div>

        <ol className="grid gap-6 sm:grid-cols-2 xl:grid-cols-7 xl:gap-3">
          {WORKFLOW.map((item, index) => {
            const Icon = item.icon;
            return (
              <ScrollReveal as="li" key={item.key} delay={index * 55} className="relative flex items-start gap-4 xl:block">
                <span className="relative z-10 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-primary/30 bg-bg-subtle text-primary shadow-glow-sm">
                  <Icon size={18} strokeWidth={1.7} aria-hidden="true" />
                </span>
                <div className="min-w-0 pt-0.5 xl:pt-4">
                  <p className="font-mono text-[11px] font-medium text-primary">{item.step}</p>
                  <p className="mt-1 text-sm font-semibold text-fg">{item.title}</p>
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

function SolutionsSection() {
  const spans = ['lg:col-span-4', 'lg:col-span-2', 'lg:col-span-2', 'lg:col-span-4', 'lg:col-span-3', 'lg:col-span-3'];

  return (
    <section
      id="solutions"
      className="relative scroll-mt-20 overflow-hidden border-y border-line bg-bg-subtle/60 py-20 sm:py-28"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-40 top-1/3 h-[32rem] w-[32rem] rounded-full bg-lime-300/[0.07] blur-3xl"
      />
      <div className="marketing-section relative">
        <ScrollReveal>
          <SectionHeading
            eyebrow="Industry solutions"
            title="One tender workflow, adapted to your team"
            description="A government contractor and an IT service provider answer the same RFP differently. BidQuiver keeps the record, rules and approval gates consistent across every team."
          />
        </ScrollReveal>

        <div className="mt-12 grid gap-4 lg:grid-cols-6">
          {SOLUTIONS.map((solution, index) => {
            const Icon = solution.icon;
            const wide = index === 0 || index === 3;
            return (
              <ScrollReveal
                key={solution.key}
                delay={(index % 3) * 60}
                className={cn(
                  'feature-card group flex flex-col p-6',
                  spans[index],
                  wide && 'sm:p-7'
                )}
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-lg border border-line bg-bg text-primary transition-colors group-hover:border-primary/40 group-hover:bg-primary-soft">
                    <Icon size={18} strokeWidth={1.7} aria-hidden="true" />
                  </span>
                  <span className="font-mono text-[11px] text-fg-subtle">{String(index + 1).padStart(2, '0')}</span>
                </div>
                <h3 className={cn('mt-4 font-semibold tracking-[-0.015em] text-fg', wide ? 'font-display text-xl font-medium' : 'text-base')}>
                  {solution.name}
                </h3>
                <p className="mt-1.5 text-caption leading-relaxed text-fg-muted">{solution.tagline}</p>
                {wide && <p className="mt-3 max-w-xl text-caption leading-relaxed text-fg-muted">{solution.summary}</p>}
                <ul className="mt-4 flex flex-wrap gap-1.5">
                  {solution.outcomes.slice(0, wide ? 3 : 2).map((outcome) => (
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
      </div>
    </section>
  );
}

function SecuritySection() {
  return (
    <section className="relative overflow-hidden py-20 sm:py-28">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-80 bg-[radial-gradient(50%_100%_at_50%_0%,rgba(190,242,100,0.1),transparent_75%)]"
      />
      <div className="marketing-section relative grid gap-12 lg:grid-cols-[0.85fr_1.15fr] lg:gap-16">
        <ScrollReveal>
          <SectionHeading
            eyebrow="Security and trust"
            title="Real controls, enforced where it matters."
            description="Every control listed here reflects behavior implemented directly in this codebase. No third-party certification or unverified guarantee is claimed."
          />
          <p className="mt-6 flex items-start gap-2.5 rounded-xl border border-line bg-surface/70 px-4 py-3.5 text-caption leading-relaxed text-fg-muted">
            <Layers size={16} strokeWidth={1.7} className="mt-0.5 shrink-0 text-primary" aria-hidden="true" />
            Role checks, ownership boundaries and approval locks are enforced by the API — not only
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
                className="rounded-xl border border-line bg-surface/70 p-5 backdrop-blur-sm transition-colors hover:border-primary/35"
              >
                <span className="inline-flex rounded-lg border border-line bg-bg p-2 text-primary">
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
    <section id="pricing" className="relative scroll-mt-20 border-y border-line bg-bg-subtle/60 py-20 sm:py-28">
      <div className="marketing-section">
        <ScrollReveal>
          <SectionHeading
            align="center"
            eyebrow="Pricing"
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
                'relative flex flex-col rounded-2xl border p-6 sm:p-7',
                plan.highlight
                  ? 'border-primary/45 bg-surface shadow-glow'
                  : 'border-line bg-surface/70 backdrop-blur-sm'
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
                <h3 className="font-display text-lg font-medium tracking-[-0.015em] text-fg">{plan.name}</h3>
                <span
                  className={cn(
                    'flex h-9 w-9 items-center justify-center rounded-lg border',
                    plan.highlight ? 'border-primary/30 bg-primary-soft text-primary' : 'border-line bg-bg text-fg-subtle'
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
                {plan.features.slice(0, 6).map((feature) => (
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
      </div>
    </section>
  );
}

function FaqPreviewSection() {
  const faqPreview = FAQ_CATEGORIES.flatMap((category) => category.items).slice(0, 5);
  return (
    <section className="marketing-section py-20 sm:py-28">
      <ScrollReveal>
        <SectionHeading
          align="center"
          eyebrow="FAQ"
          title="Answers before you upload a document"
          description="How BidQuiver handles files, extraction, grounding, financials and access control."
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
      <BentoSection />
      <WorkflowSection />
      <SolutionsSection />
      <SecuritySection />
      <PricingPreviewSection />
      <FaqPreviewSection />
      <CtaBand title="Your Next Winning Bid Starts Here." />
    </>
  );
}
