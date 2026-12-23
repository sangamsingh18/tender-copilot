import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Loader2, XCircle } from 'lucide-react';
import BrandMark from '../components/BrandMark.jsx';
import api from '../services/api.js';

function StatusRow({ label, ok, value }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-line py-3 last:border-0">
      <dt className="text-sm text-fg-muted">{label}</dt>
      <dd className="flex items-center gap-2 text-right">
        {ok ? (
          <CheckCircle2 className="text-success" size={16} aria-hidden="true" />
        ) : (
          <XCircle className="text-danger" size={16} aria-hidden="true" />
        )}
        <span className="font-mono text-caption capitalize text-fg">{value}</span>
      </dd>
    </div>
  );
}

export default function HealthPage() {
  const [state, setState] = useState({ loading: true, data: null, error: null });

  useEffect(() => {
    api
      .get('/health')
      .then((res) => setState({ loading: false, data: res.data, error: null }))
      .catch((err) =>
        setState({
          loading: false,
          data: err.response?.data ?? null,
          error: err.response ? null : 'Cannot reach the API server.',
        })
      );
  }, []);

  if (state.loading) {
    return (
      <div className="hero-wash flex min-h-screen items-center justify-center text-fg-muted">
        <Loader2 className="mr-2 animate-spin text-primary" size={18} aria-hidden="true" /> Checking system health…
      </div>
    );
  }

  const data = state.data;
  const ok = data?.status === 'ok';

  return (
    <div className="hero-wash relative min-h-screen overflow-hidden">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <div className="absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-transparent via-[#38BDF8]/70 to-transparent" />
        <div className="cinematic-grid absolute inset-0 opacity-60" />
      </div>

      <div className="relative mx-auto max-w-xl px-4 py-8 sm:px-6 sm:py-12">
        <div className="mb-8 flex items-center justify-between gap-3">
          <Link to="/" aria-label="BidQuiver home" className="rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
            <BrandMark variant="wordmark" height={22} />
          </Link>
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-label text-fg-muted transition-colors hover:text-fg"
          >
            <ArrowLeft size={15} aria-hidden="true" /> Back
          </Link>
        </div>

        <p className="hero-pill mb-4">
          <span className={`h-1.5 w-1.5 rounded-full ${ok ? 'bg-success' : 'bg-danger'}`} aria-hidden="true" />
          System status
        </p>
        <h1 className="font-display text-display font-semibold text-[#0F172A] dark:text-fg">System health</h1>
        <p className="mt-3 text-sm leading-relaxed text-fg-muted">
          Live diagnostics for the BidQuiver API, database and AI service.
        </p>

        <div className="mt-7 rounded-2xl border border-line bg-surface p-6 shadow-md">
          <div className="flex items-center gap-2 border-b border-line pb-4 text-sm font-medium text-fg">
            {ok ? (
              <CheckCircle2 className="text-success" size={20} aria-hidden="true" />
            ) : (
              <XCircle className="text-danger" size={20} aria-hidden="true" />
            )}
            {state.error ?? `Status: ${data?.status ?? 'unknown'}`}
          </div>
          <dl className="mt-1 text-sm">
            <StatusRow label="Database" ok={data?.database === 'connected'} value={data?.database ?? '—'} />
            <StatusRow label="AI service" ok={data?.aiService === 'ok'} value={data?.aiService ?? '—'} />
            <StatusRow
              label="Authentication"
              ok={data?.auth?.mode === 'local'}
              value={data?.auth?.mode === 'local' ? 'local email + password' : (data?.auth?.mode ?? '—')}
            />
            <StatusRow label="Environment" ok value={data?.environment ?? '—'} />
          </dl>
          {data?.databaseError && (
            <p className="mt-4 rounded-lg border border-warning/25 bg-warning-soft px-3 py-2 text-xs text-warning">
              {data.databaseError}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
