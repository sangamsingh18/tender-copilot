import { Link } from 'react-router-dom';
import { ArrowRight, Check, Info, Minus } from 'lucide-react';
import CtaBand from '../../components/marketing/CtaBand.jsx';
import FaqAccordion from '../../components/marketing/FaqAccordion.jsx';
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
      <section className="hero-wash border-b border-line bg-surface">
        <div className="mx-auto max-w-6xl px-4 py-14 text-center sm:px-6 sm:py-16">
          <p className="eyebrow mb-2">Pricing</p>
          <h1 className="mx-auto max-w-3xl text-display text-fg">
            Plans structured around capability, not seat counts
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-body leading-relaxed text-fg-muted">
            The Starter, Professional, and Enterprise tiers below clarify how BidQuiver
            capabilities are organized. No commercial price list is configured in this deployment.
          </p>
          <div className="mx-auto mt-8 flex max-w-3xl items-start gap-2.5 rounded-xl border border-warning/30 bg-warning-soft px-4 py-3 text-left text-caption leading-relaxed text-warning">
            <Info size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
            <p>{PRICING_NOTICE}</p>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
        <div className="grid gap-5 lg:grid-cols-3">
          {PLANS.map((plan) => (
            <div
              key={plan.key}
              className={cn(
                'relative flex flex-col rounded-2xl border bg-surface p-6',
                plan.highlight ? 'border-primary shadow-md' : 'border-line'
              )}
            >
              {plan.highlight && (
                <span className="absolute -top-2.5 left-6">
                  <Badge tone="primary">Most complete structure</Badge>
                </span>
              )}
              <h2 className="text-h3 text-fg">{plan.name}</h2>
              <p className="mt-1 text-caption text-fg-muted">{plan.tagline}</p>
              <div className="mt-5 border-t border-line pt-5">
                <p className="text-2xl font-semibold tracking-[-0.025em] text-fg">{plan.price}</p>
                <p className="mt-1 text-caption text-fg-subtle">{plan.priceNote}</p>
              </div>
              <ul className="mt-6 flex-1 space-y-2.5">
                {plan.features.map((feature) => (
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
                className="mt-7"
                fullWidth
                iconRight={ArrowRight}
              >
                {plan.cta.label}
              </Button>
            </div>
          ))}
        </div>
      </section>

      <section className="border-y border-line bg-surface">
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
          <h2 className="text-h2 text-fg">Capability comparison</h2>
          <p className="mt-2 max-w-2xl text-sm text-fg-muted">
            Every row corresponds to a capability implemented in BidQuiver. Tier grouping is
            illustrative.
          </p>
          <div className="mt-6 scroll-x rounded-xl border border-line">
            <table className="min-w-full divide-y divide-line text-sm">
              <thead className="bg-surface-muted">
                <tr>
                  <th scope="col" className="px-5 py-3 text-left text-caption font-medium text-fg-subtle">
                    Capability
                  </th>
                  {PLANS.map((plan) => (
                    <th
                      key={plan.key}
                      scope="col"
                      className="w-32 px-4 py-3 text-center text-caption font-medium text-fg-subtle"
                    >
                      {plan.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-line bg-surface">
                {CAPABILITY_MATRIX.map((row) => (
                  <tr key={row.capability} className="transition-colors hover:bg-bg-subtle/60">
                    <th scope="row" className="px-5 py-3 text-left text-caption font-medium text-fg">
                      {row.capability}
                    </th>
                    <td className="px-4 py-3">
                      <Cell value={row.starter} />
                    </td>
                    <td className="px-4 py-3">
                      <Cell value={row.professional} />
                    </td>
                    <td className="px-4 py-3">
                      <Cell value={row.enterprise} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="grid gap-5 sm:grid-cols-2">
          <div className="rounded-xl border border-line bg-surface p-6">
            <h2 className="text-h3 text-fg">Included across every tier</h2>
            <ul className="mt-4 space-y-2.5 text-caption text-fg-muted">
              {[
                'Role-based access control on every workspace route',
                'Owner-scoped documents, bids, and exports',
                'Activity logging for significant actions',
                'Citation-backed generation with explicit placeholders',
                'PDF and JSON export of the saved bid',
              ].map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <Check size={14} className="mt-0.5 shrink-0 text-primary" aria-hidden="true" />
                  {item}
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-xl border border-line bg-surface p-6">
            <h2 className="text-h3 text-fg">Single source of truth</h2>
            <p className="mt-3 text-caption leading-relaxed text-fg-muted">
              Plan definitions live in a dedicated configuration file so deployment owners can supply
              commercial pricing later without changing application code. Until configured,
              BidQuiver displays “On request” rather than inventing figures or trial terms.
            </p>
            <Button as={Link} to="/faq" variant="secondary" size="sm" className="mt-5" iconRight={ArrowRight}>
              Read full FAQ
            </Button>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-4xl px-4 pb-16 sm:px-6">
        <h2 className="text-h2 text-fg">Common questions</h2>
        <FaqAccordion items={pricingFaqs} className="mt-6" defaultOpen={0} />
      </section>

      <CtaBand
        title="Start with the workflow, configure commercials later."
        description="Create an account to evaluate BidQuiver with a real tender. Plan tiers do not gate workspace features in this deployment."
      />
    </>
  );
}
