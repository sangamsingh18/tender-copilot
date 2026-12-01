import { Link } from 'react-router-dom';
import { ArrowRight, Check, Info, Minus } from 'lucide-react';
import CtaBand from '../../components/marketing/CtaBand.jsx';
import SectionHeading from '../../components/marketing/SectionHeading.jsx';
import Badge from '../../components/ui/Badge.jsx';
import Button from '../../components/ui/Button.jsx';
import { CAPABILITY_MATRIX, PLANS, PRICING_NOTICE } from '../../data/pricing.js';
import { cn } from '../../utils/cn.js';

function Cell({ value }) {
  return value ? (
    <Check size={15} className="mx-auto text-success" aria-label="Included" />
  ) : (
    <Minus size={15} className="mx-auto text-fg-subtle/60" aria-label="Not included" />
  );
}

export default function PricingPage() {
  return (
    <>
      <section className="border-b border-line bg-surface">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-16">
          <SectionHeading
            align="center"
            eyebrow="Pricing"
            title="Plans structured around capability, not seats."
            description="The tiers below show how capabilities are grouped. They are illustrative: no commercial price list is configured in this deployment."
          />
          <div className="mx-auto mt-8 flex max-w-3xl items-start gap-2.5 rounded-xl border border-warning/30 bg-warning-soft px-4 py-3 text-caption leading-relaxed text-warning">
            <Info size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
            <p>{PRICING_NOTICE}</p>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
        <div className="grid gap-4 lg:grid-cols-3">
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
              <div className="mt-5">
                <p className="text-2xl font-semibold tracking-[-0.02em] text-fg">{plan.price}</p>
                <p className="mt-1 text-[11px] text-fg-subtle">{plan.priceNote}</p>
              </div>
              <ul className="mt-5 flex-1 space-y-2.5">
                {plan.features.map((feature) => (
                  <li key={feature} className="flex items-start gap-2 text-caption text-fg-muted">
                    <Check size={14} className="mt-0.5 shrink-0 text-success" aria-hidden="true" />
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
            Every row maps to a capability implemented in this platform. Grouping is indicative.
          </p>
          <div className="mt-6 scroll-x rounded-xl border border-line">
            <table className="min-w-full divide-y divide-line text-sm">
              <thead className="bg-surface-muted">
                <tr>
                  <th scope="col" className="px-4 py-3 text-left text-eyebrow uppercase tracking-[0.06em] text-fg-subtle">
                    Capability
                  </th>
                  {PLANS.map((plan) => (
                    <th
                      key={plan.key}
                      scope="col"
                      className="w-28 px-4 py-3 text-center text-eyebrow uppercase tracking-[0.06em] text-fg-subtle"
                    >
                      {plan.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-line bg-surface">
                {CAPABILITY_MATRIX.map((row) => (
                  <tr key={row.capability}>
                    <th scope="row" className="px-4 py-2.5 text-left text-caption font-medium text-fg">
                      {row.capability}
                    </th>
                    <td className="px-4 py-2.5">
                      <Cell value={row.starter} />
                    </td>
                    <td className="px-4 py-2.5">
                      <Cell value={row.professional} />
                    </td>
                    <td className="px-4 py-2.5">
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
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-line bg-surface p-5">
            <h2 className="text-h3 text-fg">What is included in every tier</h2>
            <ul className="mt-3 space-y-2 text-caption text-fg-muted">
              {[
                'Role-based access control on every workspace route',
                'Owner-scoped documents, bids and exports',
                'Activity logging for significant actions',
                'Citation-backed generation with explicit placeholders',
                'PDF and JSON export of the saved bid',
              ].map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <Check size={14} className="mt-0.5 shrink-0 text-success" aria-hidden="true" />
                  {item}
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-xl border border-line bg-surface p-5">
            <h2 className="text-h3 text-fg">How pricing would be configured</h2>
            <p className="mt-2 text-caption leading-relaxed text-fg-muted">
              Plan definitions live in a single data file so a deployment owner can replace the
              illustrative structure with a real price list without touching page code. Until that file is
              updated, the interface reports “on request” rather than inventing figures.
            </p>
            <Button as={Link} to="/faq" variant="secondary" size="sm" className="mt-4" iconRight={ArrowRight}>
              Read the FAQ
            </Button>
          </div>
        </div>
      </section>

      <CtaBand
        title="Start with the workflow, decide on commercials later."
        description="Create an account and work through a real tender. Plan configuration does not gate the workspace."
      />
    </>
  );
}
