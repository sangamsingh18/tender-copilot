import { track } from '../../services/analytics.js';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, Check, Info, Minus } from 'lucide-react';
import CtaBand from '../../components/marketing/CtaBand.jsx';
import FaqAccordion from '../../components/marketing/FaqAccordion.jsx';
import PageHero from '../../components/marketing/PageHero.jsx';
import ScrollReveal from '../../components/marketing/ScrollReveal.jsx';
import Badge from '../../components/ui/Badge.jsx';
import Button from '../../components/ui/Button.jsx';
import { FAQ_CATEGORIES } from '../../data/faq.js';
import { CAPABILITY_MATRIX, PLANS, pricingNotice, priceFor } from '../../data/pricing.js';
import { cn } from '../../utils/cn.js';
import { useApi } from '../../hooks/useApi.js';
import { useState } from 'react';
import { useAuth } from '../../hooks/useAuth.js';
import api from '../../services/api.js';
import { useToast } from '../../components/ui/Toast.jsx';

function Cell({ value }) {
  return value ? (
    <Check size={16} className="mx-auto text-primary" aria-label="Included" />
  ) : (
    <Minus size={16} className="mx-auto text-fg-subtle/50" aria-label="Not included" />
  );
}

function loadRazorpayScript() {
  return new Promise((resolve) => {
    if (window.Razorpay) return resolve(true);
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    const timer = setTimeout(() => {
      script.remove();
      resolve(false);
    }, 12000);
    script.onload = () => {
      clearTimeout(timer);
      resolve(true);
    };
    script.onerror = () => {
      clearTimeout(timer);
      script.remove();
      resolve(false);
    };
    document.body.appendChild(script);
  });
}

export default function PricingPage() {
  const { status } = useAuth();
  const authenticated = status === 'authenticated';
  const navigate = useNavigate();
  const { push } = useToast();
  const [searchParams] = useSearchParams();
  const [cycleChoice, setBillingCycle] = useState(searchParams.get('cycle') || 'monthly');
  const [result, setResult] = useState('');
  const [busyPlan, setBusyPlan] = useState('');
  const { data: config, loading, error } = useApi('/billing/config');
  const subscription = useApi('/billing/subscription', { enabled: authenticated });
  const current = subscription.data?.subscription;
  const live = config?.mode === 'live';
  const yearly = PLANS.some((p) => config?.prices?.[p.key]?.yearly);
  const billingCycle = yearly && cycleChoice === 'yearly' ? 'yearly' : 'monthly';
  const configured = config?.configured && (billingCycle === 'yearly' || config.recurring);
  const open = current?.recurring && !current.closed;
  const manage = current?.status === 'active' || (open && current.status !== 'created');

  const managePlan = (plan) => manage || (open && (current.plan !== plan.key || billingCycle !== 'monthly'));

  const pricingFaqs = FAQ_CATEGORIES.filter((cat) =>
    ['getting-started', 'security-and-access'].includes(cat.key)
  )
    .flatMap((cat) => cat.items)
    .slice(0, 4);

  const subscribe = async (plan) => {
    track('subscription_click');
    if (!authenticated) {
      navigate('/register', { state: { pricing: '/pricing?cycle=' + billingCycle + '#' + plan.key } });
      return;
    }
    if (managePlan(plan)) {
      navigate('/settings?section=billing');
      return;
    }
    if (!configured) {
      push({
        tone: 'error',
        title: 'Payments not configured',
        description: 'This deployment has no payment provider configured.',
      });
      return;
    }
    const amount = config.prices[plan.key]?.monthly;
    if (live && !window.confirm('Authorize ' + priceFor(config, plan, 'monthly') +
      ' per month for ' + plan.name + ' for up to 12 automatic payments? Cancel in Billing to stop renewals. Workspace permissions remain unchanged.')) return;
    setBusyPlan(plan.key);
    try {
      const loaded = await loadRazorpayScript();
      if (!loaded) throw new Error('Could not load the payment checkout.');
      const monthly = billingCycle === 'monthly';
      const { data } = await api.post(monthly ? '/billing/subscriptions' : '/billing/create-order', {
        ...(live ? { mode: 'live', amount, maxCharges: 12 } : {}),
        plan: plan.key,
        billingCycle,
      });
      if (data.keyId !== config.keyId) throw new Error('Checkout settings changed. Reload and try again.');
      let failed = false;
      let verifying = false;
      const razorpay = new window.Razorpay({
        key: data.keyId,
        name: live ? 'BidQuiver' : 'BidQuiver Â· Test mode',
        description: plan.name + (monthly ? ' Â· Monthly, up to 12 payments' : ' Â· One year'),
        ...(monthly
          ? { subscription_id: data.subscriptionId }
          : { order_id: data.orderId, amount: data.amount, currency: data.currency }),
        handler: async (response) => {
          verifying = true;
          setResult('verifying');
          try {
            const verified = await api.post(
              monthly ? '/billing/subscriptions/verify' : '/billing/verify',
              response
            );
            const active = !monthly || verified.data.status === 'active';
            if (active) track(live ? 'payment_verified' : 'test_payment_verified');
            setResult(active ? 'success' : 'pending');
          } catch (error) {
            const status = error.response?.status;
            setResult(!status || status >= 500 || status === 429 ? 'pending' : 'unverified');
          } finally {
            subscription.refetch();
            setBusyPlan('');
          }
        },
        modal: {
          ondismiss: () => {
            if (verifying) return;
            setBusyPlan('');
            if (failed) setResult('failed');
            if (!monthly)
              api.post('/billing/cancel', { orderId: data.orderId }).catch(() => setResult('unverified'));
            subscription.refetch();
          },
        },
        theme: { color: '#0369A1' },
      });
      razorpay.on('payment.failed', () => {
        failed = true;
      });
      razorpay.open();
      track('begin_checkout');
    } catch (err) {
      push({
        tone: 'error',
        title: 'Could not start checkout',
        description: err?.response?.data?.error || err.message,
      });
      setBusyPlan('');
    }
  };

  if (result)
    return (
      <section className="marketing-section py-24 text-center" role="status">
        <Badge tone="accent">Razorpay Â· {live ? 'Live payments' : config ? 'Test mode' : 'Monthly plans'}</Badge>
        <h1 className="mt-6 font-display text-3xl font-semibold">
          {
            {
              verifying: 'Checking payment with Razorpayâ€¦',
              success: live ? 'Subscription active' : 'Simulation complete Â· No money collected',
              pending: 'Activation pending',
              failed: 'Payment failed',
              unverified: 'Payment could not be verified',
            }[result]
          }
        </h1>
        <p className="mx-auto mt-4 max-w-lg text-fg-muted">
          {result === 'success'
            ? live ? 'Your plan and receipt are available in Billing.' : 'This was a test transaction only.'
            : result === 'verifying' ? 'Please wait. Do not pay again.' : result === 'failed'
              ? 'Try again with a different payment method.'
              : 'Check Billing before retrying to avoid a duplicate payment.'}
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Button as={Link} to="/settings?section=billing">
            View billing
          </Button>
          <Button variant="secondary" onClick={() => setResult('')}>
            Back to plans
          </Button>
        </div>
      </section>
    );
  return (
    <>
      <PageHero
        align="center"
        eyebrow="Pricing"
        title="Compare bid management plans"
        description="Compare tools for reviewing requirements, writing bids and overseeing approvals. Your administrator controls access."
      >
        <div className="mx-auto mt-8 flex max-w-3xl items-start gap-2.5 rounded-2xl border border-warning/30 bg-warning-soft px-4 py-3 text-left text-caption leading-relaxed text-warning">
          <Info size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
          <p>
            {error ||
              subscription.error ||
              (!configured ? pricingNotice(config) : current?.status === 'active'
                ? 'Current plan Â· ' +
                  current.plan +
                  ' until ' +
                  new Date(current.currentPeriodEnd).toLocaleDateString()
                : configured
                  ? live ? pricingNotice(config) : 'Test mode only. Use test details only. Up to 12 monthly payments. No real charges.'
                  : pricingNotice(config))}
          </p>
        </div>
      </PageHero>

      <section className="marketing-section py-14 sm:py-20">
        {authenticated && (
          <div className="mb-6 text-center">
            <Link className="font-semibold text-accent underline" to="/settings?section=billing">
              Manage subscription and receipts
            </Link>
          </div>
        )}
        {yearly && (
          <div className="mb-8 flex justify-center">
            <div
              className="inline-flex rounded-full border border-line bg-surface p-1"
              role="tablist"
              aria-label="Billing cycle"
            >
              {['monthly', 'yearly'].map((cycle) => (
                <button
                  key={cycle}
                  type="button"
                  role="tab"
                  aria-selected={billingCycle === cycle}
                  onClick={() => setBillingCycle(cycle)}
                  className={cn(
                    'rounded-full px-5 py-2 text-label font-medium transition-colors',
                    billingCycle === cycle
                      ? 'bg-primary-solid text-on-primary'
                      : 'text-fg-muted hover:text-primary'
                  )}
                >
                  {cycle === 'monthly' ? 'Monthly' : 'Yearly'}
                </button>
              ))}
            </div>
          </div>
        )}
        <div className="grid gap-5 lg:grid-cols-3">
          {PLANS.map((plan, index) => (
            <ScrollReveal
              id={plan.key}
              key={plan.key}
              delay={index * 70}
              className={cn(
                'relative flex flex-col rounded-2xl border p-6 sm:p-7',
                plan.highlight ? 'border-primary/55 bg-surface shadow-glow' : 'border-line bg-surface'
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
                <p className="text-2xl font-semibold tracking-[-0.025em] text-fg">
                  {priceFor(config, plan, billingCycle)}
                </p>
                <p className="mt-1 text-caption text-fg-subtle">
                  {config?.prices?.[plan.key]?.[billingCycle]
                    ? 'Billed ' + billingCycle
                    : 'Per month'}
                </p>
              </div>
              <ul className="mt-6 flex-1 space-y-2.5">
                {plan.features.map((feature) => (
                  <li
                    key={feature}
                    className="flex items-start gap-2 text-caption leading-relaxed text-fg-muted"
                  >
                    <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary">
                      <Check size={10} strokeWidth={2.4} aria-hidden="true" />
                    </span>
                    {feature}
                  </li>
                ))}
              </ul>
              <Button
                type="button"
                onClick={() => subscribe(plan)}
                variant={plan.highlight ? 'primary' : 'secondary'}
                className="btn-pill mt-8"
                fullWidth
                loading={busyPlan === plan.key}
                disabled={
                  !!busyPlan ||
                  loading ||
                  (authenticated &&
                    (subscription.loading || !!subscription.error ||
                      (!managePlan(plan) && (!configured || !config?.prices?.[plan.key]?.[billingCycle]))))
                }
              >
                {!authenticated
                  ? 'Create account'
                  : managePlan(plan)
                    ? 'Manage in Billing'
                    : configured && config.prices?.[plan.key]?.[billingCycle]
                      ? open
                        ? 'Resume checkout'
                        : live ? 'Subscribe monthly' : 'Subscribe now Â· Test'
                      : 'Checkout unavailable'}
              </Button>
            </ScrollReveal>
          ))}
        </div>
      </section>

      <section className="border-y border-line bg-bg-subtle/60">
        <div className="marketing-section py-14 sm:py-20">
          <h2 className="font-display text-h2 tracking-[-0.025em] text-fg">Capability comparison</h2>
          <p className="mt-2 max-w-2xl text-sm text-fg-muted">
            Every row corresponds to a capability implemented in BidQuiver. Tier grouping is illustrative.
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
                      id={plan.key}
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
            <h2 className="font-heading text-h3 text-fg">How billing works</h2>
            <p className="mt-3 text-caption leading-relaxed text-fg-muted">
              Monthly plans run for up to 12 payments, including the first. Cancel anytime. Review
              transactions in Settings under Billing.
            </p>
            <Button
              as={Link}
              to="/faq"
              variant="secondary"
              size="sm"
              className="btn-pill mt-6 px-4"
              iconRight={ArrowRight}
            >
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
        title="Review your first tender"
        description="Create an account to review a document and check its requirements against your records."
      />
    </>
  );
}
