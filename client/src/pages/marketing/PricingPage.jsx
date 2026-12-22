import { Link } from 'react-router-dom';
import { ArrowRight, Check, Info, Minus } from 'lucide-react';
import CtaBand from '../../components/marketing/CtaBand.jsx';
import FaqAccordion from '../../components/marketing/FaqAccordion.jsx';
import PageHero from '../../components/marketing/PageHero.jsx';
import ScrollReveal from '../../components/marketing/ScrollReveal.jsx';
import Badge from '../../components/ui/Badge.jsx';
import Button from '../../components/ui/Button.jsx';
import { FAQ_CATEGORIES } from '../../data/faq.js';
import { CAPABILITY_MATRIX, PLANS, PRICING_NOTICE } from '../../data/pricing.js';
import { cn } from '../../utils/cn.js';

function Cell({ value }) {
  return value ? (
    <Check size={16} className="mx-auto text-primary" aria-label="Included" />
  ) : (
    <Minus size={16} className="mx-auto text-fg-subtle/50" aria-label="Not included" />
  );
}

export default function PricingPage() {
  const pricingFaqs = FAQ_CATEGORIES.filter((cat) =>
    ['getting-started', 'security-and-access'].includes(cat.key)
  )
    .flatMap((cat) => cat.items)
    .slice(0, 4);

  return (
    <>
      <PageHero
        align="center"
        eyebrow="Pricing"
        title="Plans structured around capability, not seat counts"
        description="The Starter, Professional, and Enterprise tiers below clarify how BidQuiver capabilities are organized. No commercial price list is configured in this deployment."
      >
        <div className="mx-auto mt-8 flex max-w-3xl items-start gap-2.5 rounded-2xl border border-warning/30 bg-warning-soft px-4 py-3 text-left text-caption leading-relaxed text-warning">
          <Info size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
          <p>{PRICING_NOTICE}</p>
        </div>
      </PageHero>

      <section className="marketing-section py-14 sm:py-20">
        <div className="grid gap-5 lg:grid-cols-3">
          {PLANS.map((plan, index) => (
            <ScrollReveal
              key={plan.key}
              delay={index * 70}
              className={cn(
                'relative flex flex-col rounded-2xl border p-6 sm:p-7',
                plan.highlight
                  ? 'border-primary/55 bg-surface shadow-glow'
                  : 'border-line bg-surface'
              )}
            >
              {plan.highlight && (
                <span className="absolute -top-3 left-6">
                  <Badge tone="accent">Recommended</Badge>
                </span>
              )}
              <h2 className="font-display text-lg font-semibold tracking-[-0.015em] text-fg">{plan.name}</h2>
              <p className="mt-1.5 text-caption text-fg-muted">{plan.tagline}</p>
              <div className="mt-6 border-t border-line pt-5">
                <p className="text-2xl font-semibold tracking-[-0.025em] text-fg">{plan.price}</p>
                <p className="mt-1 text-caption text-fg-subtle">{plan.priceNote}</p>
              </div>
              <ul className="mt-6 flex-1 space-y-2.5">
                {plan.features.map((feature) => (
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
                className="btn-pill mt-8"
                fullWidth
                iconRight={ArrowRight}
              >
                {plan.cta.label}
              </Button>
            </ScrollReveal>
          ))}
        </div>
      </section>

      <section className="border-y border-line bg-bg-subtle/60">
        <div className="marketing-section py-14 sm:py-20">
          <h2 className="font-display text-h2 tracking-[-0.025em] text-fg">Capability comparison</h2>
          <p className="mt-2 max-w-2xl text-sm text-fg-muted">
            Every row corresponds to a capability implemented in BidQuiver. Tier grouping is
            illustrative.
          </p>
          <ScrollReveal className="mt-7 scroll-x rounded-xl border border-line bg-surface shadow-xs">
            <table className="min-w-full divide-y divide-line text-sm">
              <thead className="bg-surface-muted/80">
                <tr>
                  <th scope="col" className="px-5 py-3.5 text-left text-caption font-medium text-fg-subtle">
                    Capability
                  </th>
                  {PLANS.map((plan) => (
                    <th
                      key={plan.key}
                      scope="col"
                      className="w-32 px-4 py-3.5 text-center text-caption font-medium text-fg-subtle"
                    >
                      {plan.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-line bg-surface">
                {CAPABILITY_MATRIX.map((row) => (
                  <tr key={row.capability} className="transition-colors hover:bg-primary-soft/20">
                    <th scope="row" className="px-5 py-3.5 text-left text-caption font-medium text-fg">
                      {row.capability}
                    </th>
                    <td className="px-4 py-3.5">
                      <Cell value={row.starter} />
                    </td>
                    <td className="px-4 py-3.5">
                      <Cell value={row.professional} />
                    </td>
                    <td className="px-4 py-3.5">
                      <Cell value={row.enterprise} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </ScrollReveal>
        </div>
      </section>

      <section className="marketing-section py-14 sm:py-16">
        <div className="grid gap-5 sm:grid-cols-2">
          <ScrollReveal className="rounded-xl border border-line bg-surface p-7 shadow-xs">
            <h2 className="font-heading text-h3 text-fg">Included across every tier</h2>
            <ul className="mt-5 space-y-3 text-caption text-fg-muted">
              {[
                'Role-based access control on every workspace route',
                'Owner-scoped documents, bids, and exports',
                'Activity logging for significant actions',
                'Citation-backed generation with explicit placeholders',
                'PDF and JSON export of the saved bid',
              ].map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <Check size={14} className="mt-0.5 shrink-0 text-primary" aria-hidden="true" />
                  {item}
                </li>
              ))}
            </ul>
          </ScrollReveal>
          <ScrollReveal delay={80} className="rounded-xl border border-line bg-surface p-7 shadow-xs">
            <h2 className="font-heading text-h3 text-fg">Single source of truth</h2>
            <p className="mt-3 text-caption leading-relaxed text-fg-muted">
              Plan definitions live in a dedicated configuration file so deployment owners can supply
              commercial pricing later without changing application code. Until configured,
              BidQuiver displays “On request” rather than inventing figures or trial terms.
            </p>
            <Button as={Link} to="/faq" variant="secondary" size="sm" className="btn-pill mt-6 px-4" iconRight={ArrowRight}>
              Read full FAQ
            </Button>
          </ScrollReveal>
        </div>
      </section>

      <section className="marketing-section max-w-4xl pb-16">
        <h2 className="font-display text-h2 tracking-[-0.025em] text-fg">Common questions</h2>
        <FaqAccordion items={pricingFaqs} className="mt-7" defaultOpen={0} />
      </section>

      <CtaBand
        title="Start with the workflow. Configure commercials later."
        description="Create an account to evaluate BidQuiver with a real tender. Plan tiers do not gate workspace features in this deployment."
      />
    </>
  );
}
