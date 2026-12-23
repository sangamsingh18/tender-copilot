import { useEffect, useRef, useState } from 'react';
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
import { useApi } from '../../hooks/useApi.js';
import { PLANS, PRICING_NOTICE, priceFor } from '../../data/pricing.js';
import { SOLUTIONS } from '../../data/solutions.js';
import { WORKFLOW } from '../../data/workflow.js';
import { useAuth } from '../../hooks/useAuth.js';
import { cn } from '../../utils/cn.js';

const SHOWCASE = [
  {
    key: 'dashboard',
    label: 'Dashboard',
    to: '/features#tender-analysis',
    blurb: 'One overview of every tender, its status, compliance score and the review queue waiting on a human decision.',
  },
  {
    key: 'analysis',
    label: 'Document Intelligence',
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
    label: 'Compliance',
    to: '/features#compliance',
    blurb: 'A weighted matrix scores each requirement against your company knowledge base and explains every gap.',
  },
  {
    key: 'risk',
    label: 'Risk Assessment',
    to: '/features#risk',
    blurb: 'Contractual, financial and delivery risks surface early with severity, likelihood and mitigation notes.',
  },
  {
    key: 'bid',
    label: 'Bid Editor',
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

// Alternating feature sections. Each row pairs a real capability with an illustrative preview.
const FEATURE_ROWS = [
  {
    key: 'intelligence',
    eyebrow: 'Tender document intelligence',
    title: 'Read the whole tender. Miss nothing important.',
    body: 'BidQuiver parses every page, detects sections and tables, and turns dense prose into structured, source-linked obligations your team can verify. PDF and DOCX files are both supported, and scanned or low-quality pages are flagged instead of silently guessed.',
    bullets: [
      'PDF and DOCX processing with page-level extraction',
      'Section, table and scanned-page detection',
      'Every requirement keeps its page reference',
    ],
    preview: 'analysis',
    to: '/features#document-processing',
    linkLabel: 'Explore document intelligence',
  },
  {
    key: 'assistant',
    eyebrow: 'AI-powered tender assistant',
    title: 'Answers grounded in the document, not in guesses.',
    body: 'Ask focused questions across a tender or a single document. Responses stream back in real time and cite the document, page and excerpt behind every claim. When the indexed text does not contain an answer, the assistant says so.',
    bullets: [
      'Streamed answers scoped to the selected tender',
      'Page-level citations with source excerpts',
      'Conversation history stored per workspace',
    ],
    preview: 'assistant',
    to: '/features#tender-chat',
    linkLabel: 'Explore the AI assistant',
  },
  {
    key: 'compliance',
    eyebrow: 'Requirement extraction and compliance',
    title: 'Know whether you can win before you start writing.',
    body: 'Obligations are extracted, categorised and scored against your company knowledge base in a weighted compliance matrix. Every requirement receives a verdict — compliant, partial or non-compliant — with the evidence or the gap behind it.',
    bullets: [
      'Categorised requirements with page provenance',
      'Weighted scoring with eligibility verdict',
      'Gap notes that cite missing evidence',
    ],
    preview: 'compliance',
    to: '/features#compliance',
    linkLabel: 'Explore compliance analysis',
  },
  {
    key: 'risk',
    eyebrow: 'Risk assessment',
    title: 'See contractual exposure beside the clause that created it.',
    body: 'Clause-level detectors and grounded enrichment surface contractual, financial and delivery risk before pricing is committed. Each finding carries severity, likelihood, a mitigation note and the source page.',
    bullets: [
      'Contractual, financial and delivery risk categories',
      'Severity and likelihood with source pages',
      'Mitigation notes ready for bid review',
    ],
    preview: 'risk',
    to: '/features#risk',
    linkLabel: 'Explore risk assessment',
  },
  {
    key: 'bid',
    eyebrow: 'AI bid generation and approvals',
    title: 'A complete draft, with approval built into the workflow.',
    body: 'Sixteen proposal sections are assembled from verified company facts and tender requirements, attaching citations and marking anything it cannot evidence as an explicit placeholder. Reviewers approve or reject per section; approval locks editing and preserves version history for comparison.',
    bullets: [
      'Evidence-grounded 16-section proposal scaffold',
      'Revision snapshots with section comparison',
      'Approval locks editing until deliberately reopened',
    ],
    preview: 'bid',
    to: '/features#bid-generation',
    linkLabel: 'Explore bid generation',
  },
  {
    key: 'finance',
    eyebrow: 'Financial bid preparation and knowledge',
    title: 'Commercial schedules and company evidence in one place.',
    body: 'Build itemised financial schedules with server-side decimal arithmetic and half-up rounding, while a reusable company knowledge base stores credentials, projects and capabilities that every proposal can cite.',
    bullets: [
      'Decimal-safe totals computed on the server',
      'Itemised schedules with tax and grand totals',
      'Reusable company knowledge linked to citations',
    ],
    preview: 'finance',
    to: '/features#financial',
    linkLabel: 'Explore the financial builder',
  },
];

const CAPABILITIES = [
  ['Tender document intelligence', 'Workspace overview of tenders, status, pipeline and compliance scores.'],
  ['PDF and DOCX processing', 'Page-level text, sections, tables and scanned-page flags.'],
  ['AI-powered tender assistant', 'Streamed, cited answers scoped to a tender or document.'],
  ['Requirement extraction', 'Obligations categorised and linked to source pages.'],
  ['Compliance analysis', 'Weighted matrix with eligibility verdict and gap notes.'],
  ['Risk assessment', 'Clause-level findings with severity, likelihood and mitigation.'],
  ['AI bid generation', 'Grounded 16-section drafts with citations or placeholders.'],
  ['Financial bid preparation', 'Decimal-safe schedules with tax and grand totals.'],
  ['Company knowledge management', 'A reusable evidence base for every proposal.'],
  ['Version history and approval workflows', 'Snapshots, comparisons and approval locks on export.'],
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
    title: 'Audit activity',
    body: 'Tender updates, document processing, review decisions and exports are recorded with actor and timestamp.',
  },
  {
    icon: BadgeCheck,
    title: 'Approval-controlled workflows',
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

function HeroSection({ primaryHref, authenticated }) {
  return (
    <section className="hero-wash relative overflow-hidden">
      <HeroBackdrop />

      <div className="relative mx-auto marketing-width px-4 pb-16 pt-12 sm:px-6 sm:pb-20 sm:pt-16 lg:pb-16 lg:pt-14">
        <div className="grid items-center gap-12 lg:grid-cols-[1fr_1.16fr] lg:gap-12">
          <div className="min-w-0">
            <p
              className="hero-enter inline-flex items-center gap-2.5 rounded-full border border-primary/30 bg-primary-soft/60 px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-accent dark:text-primary"
              style={{ '--enter-delay': '0ms' }}
            >
              <Sparkles size={13} className="text-primary" aria-hidden="true" />
              AI tender management
            </p>

            <h1
              className="hero-enter font-display mt-6 text-hero font-bold leading-[1.02] tracking-[-0.035em]"
              style={{ '--enter-delay': '80ms' }}
            >
              <span className="block text-fg">From tender</span>
              <span className="block bg-gradient-to-r from-accent via-primary-hover to-accent bg-clip-text text-transparent dark:from-[#7DD3FC] dark:via-[#38BDF8] dark:to-[#BAE6FD]">
                to final bid.
              </span>
            </h1>

            <p
              className="hero-enter mt-6 max-w-xl text-[16px] leading-[1.7] text-fg-muted sm:text-[17px]"
              style={{ '--enter-delay': '160ms' }}
            >
              Find requirements in tender documents, check compliance and draft proposals with AI. Review every claim against the source before approval.
            </p>

            <div
              className="hero-enter mt-8 flex flex-wrap items-center gap-3 max-sm:[&>*]:w-full"
              style={{ '--enter-delay': '240ms' }}
            >
              <Button as="a" href="#product" size="lg" className="px-7 shadow-glow" iconRight={ArrowRight}>
                Explore the workspace
              </Button>
              <Button
                as={Link}
                to={primaryHref}
                size="lg"
                variant="secondary"
                className="cta-glass px-7 shadow-sm"
              >
                {authenticated ? 'Open Workspace' : 'Get Started'}
              </Button>
            </div>

            <ul
              className="hero-enter mt-8 flex flex-wrap items-center gap-x-6 gap-y-2.5 border-t border-line pt-6 text-caption text-fg-muted"
              style={{ '--enter-delay': '320ms' }}
            >
              {['Page-level source citations', 'Precise bid totals', 'Reviewer approval'].map((item) => (
                <li key={item} className="inline-flex items-center gap-2">
                  <Check size={14} className="text-primary" aria-hidden="true" />
                  {item}
                </li>
              ))}
            </ul>
          </div>

          {/* Dashboard preview */}
          <div className="hero-enter relative min-w-0" style={{ '--enter-delay': '280ms' }}>
            <div
              aria-hidden="true"
              className="absolute -right-3 -top-3 hidden h-full w-full rounded-2xl border border-[#38BDF8]/45 sm:block"
            />
            <div className="relative">
              <div className="mb-2.5 flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.14em] text-fg-subtle">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#38BDF8]" aria-hidden="true" />
                  Illustrative workspace preview
                </span>
                <span className="hidden font-mono text-[10px] text-fg-subtle sm:inline">Example data</span>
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
          className="mx-auto flex max-w-4xl gap-1.5 overflow-x-auto rounded-xl border border-line bg-surface p-1.5 sm:flex-wrap sm:justify-center sm:overflow-visible"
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
                  'shrink-0 rounded-lg px-3.5 py-2 text-label transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
                  isActive
                    ? 'bg-primary-solid font-semibold text-on-primary'
                    : 'text-fg-muted hover:bg-bg-subtle hover:text-primary'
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
          key={showcase}
          id="showcase-panel"
          role="tabpanel"
          aria-labelledby={`showcase-tab-${active.key}`}
          className="relative animate-fade-in rounded-2xl border border-line bg-surface p-2 shadow-md sm:p-3"
        >
          <AppPreview variant={showcase} />
        </div>
        <div className="mx-auto mt-5 flex max-w-2xl flex-col items-center gap-2 text-center">
          <p className="text-sm leading-relaxed text-fg-muted">{active.blurb}</p>
          <Link
            to={active.to}
            className="inline-flex items-center gap-1 text-caption font-semibold text-primary transition-colors hover:text-primary-hover"
          >
            Explore {active.label} <ArrowRight size={13} aria-hidden="true" />
          </Link>
        </div>
      </ScrollReveal>
    </section>
  );
}

function FeaturesSection() {
  return (
    <section id="features" className="relative scroll-mt-20 border-y border-line bg-bg-subtle/60 py-20 sm:py-28">
      <div className="marketing-section">
        <ScrollReveal>
          <SectionHeading
            eyebrow="Core capabilities"
            title="Built for the way formal bids are actually won."
            description="Every capability below is implemented in this repository and operates on your stored tender records and company knowledge base."
          />
        </ScrollReveal>

        <div className="mt-14 space-y-16 sm:space-y-20">
          {FEATURE_ROWS.map((row, index) => {
            const flipped = index % 2 === 1;
            return (
              <ScrollReveal
                key={row.key}
                className="grid items-center gap-8 lg:grid-cols-2 lg:gap-14"
              >
                <div className={cn('min-w-0', flipped && 'lg:order-2')}>
                  <p className="flex items-center gap-2.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-accent">
                    <span className="h-px w-6 bg-[#38BDF8]" aria-hidden="true" />
                    {row.eyebrow}
                  </p>
                  <h3 className="font-display mt-4 text-[1.6rem] font-semibold leading-[1.18] tracking-[-0.015em] text-fg sm:text-[2rem]">
                    {row.title}
                  </h3>
                  <p className="mt-4 text-[15px] leading-relaxed text-fg-muted">{row.body}</p>
                  <ul className="mt-6 space-y-2.5">
                    {row.bullets.map((bullet) => (
                      <li key={bullet} className="flex items-start gap-2.5 text-sm text-fg-muted">
                        <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary">
                          <Check size={10} strokeWidth={2.6} aria-hidden="true" />
                        </span>
                        {bullet}
                      </li>
                    ))}
                  </ul>
                  <Link
                    to={row.to}
                    className="mt-6 inline-flex items-center gap-1.5 text-label font-semibold text-primary transition-colors hover:text-primary-hover"
                  >
                    {row.linkLabel} <ArrowRight size={14} aria-hidden="true" />
                  </Link>
                </div>

                <div className={cn('min-w-0', flipped && 'lg:order-1')}>
                  <div className="rounded-2xl border border-line bg-surface p-2 shadow-sm sm:p-3">
                    <AppPreview variant={row.preview} />
                  </div>
                </div>
              </ScrollReveal>
            );
          })}
        </div>

        {/* Structured capability index */}
        <ScrollReveal className="mt-16 rounded-2xl border border-line bg-surface sm:mt-20">
          <div className="flex flex-wrap items-end justify-between gap-3 border-b border-line px-5 py-4 sm:px-7">
            <div>
              <h3 className="font-heading text-base font-semibold text-fg">Every capability in the platform</h3>
              <p className="mt-0.5 text-caption text-fg-muted">Ten connected modules on one tender record.</p>
            </div>
            <Link
              to="/features"
              className="inline-flex items-center gap-1.5 text-caption font-semibold text-primary hover:text-primary-hover"
            >
              Full feature tour <ArrowRight size={13} aria-hidden="true" />
            </Link>
          </div>
          <ul className="grid divide-y divide-line sm:grid-cols-2 sm:divide-y-0">
            {CAPABILITIES.map(([name, detail], index) => (
              <li
                key={name}
                className={cn(
                  'flex gap-3 px-5 py-4 sm:px-7',
                  index < CAPABILITIES.length - 2 && 'sm:border-b sm:border-line',
                  index % 2 === 0 && 'sm:border-r sm:border-line'
                )}
              >
                <span className="mt-0.5 font-mono text-[11px] font-medium text-accent">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <span>
                  <span className="block text-sm font-semibold text-fg">{name}</span>
                  <span className="mt-0.5 block text-caption leading-relaxed text-fg-muted">{detail}</span>
                </span>
              </li>
            ))}
          </ul>
        </ScrollReveal>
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
        {/* Forest-green connector rail with a gold flow accent */}
        <div aria-hidden="true" className="pointer-events-none absolute left-[7%] right-[7%] top-[1.4rem] hidden h-px bg-primary/25 xl:block">
          <div className="connector-flow h-full w-full opacity-80" />
        </div>
        <div aria-hidden="true" className="pointer-events-none absolute bottom-6 left-[1.375rem] top-6 w-px bg-primary/25 sm:hidden">
          <div className="connector-flow h-full w-full" />
        </div>

        <ol className="grid gap-7 sm:grid-cols-2 xl:grid-cols-7 xl:gap-3">
          {WORKFLOW.map((item, index) => {
            const Icon = item.icon;
            return (
              <ScrollReveal as="li" key={item.key} delay={index * 55} className="relative flex items-start gap-4 xl:block">
                <span className="relative z-10 flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-primary/30 bg-surface text-primary shadow-glow-sm">
                  <Icon size={18} strokeWidth={1.7} aria-hidden="true" />
                  <span className="absolute -right-1 -top-1 h-2 w-2 rounded-full bg-[#38BDF8]" aria-hidden="true" />
                </span>
                <div className="min-w-0 pt-0.5 xl:pt-4">
                  <p className="font-mono text-[11px] font-medium text-accent">{item.step}</p>
                  <p className="mt-1 font-heading text-sm font-semibold text-fg">{item.title}</p>
                  <p className="mt-1.5 text-caption leading-relaxed text-fg-muted">{item.summary}</p>
                </div>
              </ScrollReveal>
            );
          })}
        </ol>
      </div>

      <ScrollReveal delay={120} className="mt-12 flex justify-center">
        <Button as={Link} to="/how-it-works" variant="secondary" className="px-5" iconRight={ArrowRight}>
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
                className={cn('feature-card group flex flex-col p-6', spans[index], wide && 'sm:p-7')}
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-lg border border-primary/20 bg-primary-soft text-primary">
                    <Icon size={18} strokeWidth={1.7} aria-hidden="true" />
                  </span>
                  <span className="font-mono text-[11px] text-fg-subtle">{String(index + 1).padStart(2, '0')}</span>
                </div>
                <h3 className={cn('mt-4 font-heading font-semibold text-fg', wide ? 'text-xl' : 'text-base')}>
                  {solution.name}
                </h3>
                <p className="mt-1.5 font-heading text-caption font-medium text-primary">{solution.tagline}</p>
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
                  className="mt-auto inline-flex items-center gap-1 pt-5 text-caption font-semibold text-primary transition-colors hover:text-primary-hover"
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
      <div className="marketing-section relative grid gap-12 lg:grid-cols-[0.85fr_1.15fr] lg:gap-16">
        <ScrollReveal>
          <SectionHeading
            eyebrow="Security and governance"
            title="Real controls, enforced where it matters."
            description="Every control listed here reflects behavior implemented directly in this codebase. No third-party certification or unverified guarantee is claimed."
          />
          <p className="mt-6 flex items-start gap-2.5 rounded-xl border border-line bg-surface px-4 py-3.5 text-caption leading-relaxed text-fg-muted">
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
                className="rounded-xl border border-line bg-surface p-5 transition-colors hover:border-primary/35"
              >
                <span className="inline-flex rounded-lg border border-primary/20 bg-primary-soft p-2 text-primary">
                  <Icon size={17} strokeWidth={1.7} aria-hidden="true" />
                </span>
                <p className="mt-3.5 font-heading text-sm font-semibold text-fg">{item.title}</p>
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
  const section = useRef(null);
  const [nearby, setNearby] = useState(false);
  useEffect(() => {
    if (!window.IntersectionObserver) { setNearby(true); return; }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { setNearby(true); observer.disconnect(); }
    }, { rootMargin: '600px' });
    observer.observe(section.current);
    return () => observer.disconnect();
  }, []);
  const { data: config } = useApi('/billing/config', {enabled: nearby});
  const [billingCycle, setBillingCycle] = useState('monthly');
  return (
    <section ref={section} id="pricing" className="relative scroll-mt-20 border-y border-line bg-bg-subtle/60 py-20 sm:py-28">
      <div className="marketing-section">
        <ScrollReveal>
          <SectionHeading
            align="center"
            eyebrow="Pricing"
            title="Clear capability tiers for bid teams"
            description="Compare tools for document review, proposal writing and team oversight."
          />
        </ScrollReveal>
        <ScrollReveal delay={60} className="mt-8 flex justify-center">
          <div className="inline-flex rounded-full border border-line bg-surface p-1" role="tablist" aria-label="Billing cycle">
            {['monthly', 'yearly'].map((cycle) => (
              <button
                key={cycle}
                type="button"
                role="tab"
                aria-selected={billingCycle === cycle}
                onClick={() => setBillingCycle(cycle)}
                className={cn(
                  'rounded-full px-5 py-2 text-label font-medium transition-colors',
                  billingCycle === cycle ? 'bg-primary-solid text-on-primary' : 'text-fg-muted hover:text-primary'
                )}
              >
                {cycle === 'monthly' ? 'Monthly' : 'Yearly'}
              </button>
            ))}
          </div>
        </ScrollReveal>

        <div className="mt-12 grid gap-5 lg:grid-cols-3">
          {PLANS.map((plan, index) => (
            <ScrollReveal
              key={plan.key}
              delay={index * 80}
              className={cn(
                'relative flex flex-col rounded-2xl border bg-surface p-6 sm:p-7',
                plan.highlight
                  ? 'border-primary/55 shadow-glow'
                  : 'border-line'
              )}
            >
              {plan.highlight && (
                <>
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-8 top-0 h-[3px] rounded-b bg-gradient-to-r from-[#38BDF8] via-[#7DD3FC] to-[#38BDF8]"
                  />
                  <span className="absolute -top-3 left-6">
                    <Badge tone="accent">Recommended</Badge>
                  </span>
                </>
              )}
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-[1.35rem] font-semibold tracking-[-0.01em] text-primary dark:text-fg">
                  {plan.name}
                </h3>
                <span
                  className={cn(
                    'flex h-9 w-9 items-center justify-center rounded-lg border',
                    plan.highlight ? 'border-[#38BDF8]/45 bg-gold-soft text-accent' : 'border-line bg-bg text-fg-subtle'
                  )}
                  aria-hidden="true"
                >
                  {index === 0 ? <Layers size={16} /> : index === 1 ? <Sparkles size={16} /> : <ShieldCheck size={16} />}
                </span>
              </div>
              <p className="mt-1.5 text-caption text-fg-muted">{plan.tagline}</p>
              <div className="mt-6 border-t border-line pt-5">
                <p className="font-heading text-2xl font-semibold tracking-[-0.02em] text-fg">{priceFor(config, plan, billingCycle)}</p>
                <p className="mt-0.5 text-caption text-fg-subtle">{config?.prices?.[plan.key]?.[billingCycle] ? 'Billed ' + billingCycle : 'Contact your administrator'}</p>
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
                to={`/pricing?cycle=${billingCycle}#${plan.key}`}
                variant={plan.highlight ? 'primary' : 'secondary'}
                className="mt-7"
                fullWidth
                iconRight={ArrowRight}
              >
                View {plan.name} details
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
        <Button as={Link} to="/faq" variant="secondary" className="px-5" iconRight={ArrowRight}>
          Read all FAQs
        </Button>
      </ScrollReveal>
    </section>
  );
}

function HighlightsBand() {
  const items = [
    { icon: FileSearch, label: 'Page-level source citations', body: 'Every requirement keeps its page reference.' },
    { icon: GitCompareArrows, label: 'Approval locks', body: 'Approved bids lock editing until reopened.' },
    { icon: ShieldCheck, label: 'Role-based access', body: 'Admin routes require an admin role.' },
    { icon: Sparkles, label: 'Decimal-safe totals', body: 'Server-side arithmetic, half-up rounding.' },
  ];
  return (
    <section className="relative border-y border-line bg-surface/60 py-10 sm:py-12">
      <div className="marketing-section">
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <li key={item.label} className="flex items-start gap-3 rounded-xl border border-line bg-bg px-4 py-3.5 transition-colors hover:border-primary/35">
                <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-primary/20 bg-primary-soft text-primary">
                  <Icon size={17} strokeWidth={1.7} aria-hidden="true" />
                </span>
                <span>
                  <span className="block text-sm font-semibold text-fg">{item.label}</span>
                  <span className="mt-0.5 block text-caption leading-relaxed text-fg-muted">{item.body}</span>
                </span>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

export default function LandingPage() {
  const { status, isAdmin } = useAuth();
  const authenticated = status === 'authenticated';
  const primaryHref = authenticated ? (isAdmin ? '/admin' : '/dashboard') : '/register';

  return (
    <>
      <HeroSection primaryHref={primaryHref} authenticated={authenticated} />
      <HighlightsBand />
      <ShowcaseSection />
      <FeaturesSection />
      <WorkflowSection />
      <SolutionsSection />
      <SecuritySection />
      <PricingPreviewSection />
      <FaqPreviewSection />
      <CtaBand title="Prepare your next bid with confidence." />
    </>
  );
}
