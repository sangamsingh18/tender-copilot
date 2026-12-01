import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Loader2, XCircle } from 'lucide-react';
import api from '../services/api.js';

function StatusRow({ label, ok, value }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-line py-2 last:border-0">
      <dt className="text-fg-muted">{label}</dt>
      <dd className="flex items-center gap-2 text-right">
        {ok ? (
          <CheckCircle2 className="text-primary" size={16} />
        ) : (
          <XCircle className="text-danger" size={16} />
        )}
        <span className="capitalize">{value}</span>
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
          error: err.response ? null : 'Cannot reach the API server on port 5000.',
        })
      );
  }, []);

  if (state.loading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-fg-muted">
        <Loader2 className="mr-2 animate-spin" size={18} /> Checking system health…
      </div>
    );
  }

  const data = state.data;
  const ok = data?.status === 'ok';

  return (
    <div className="mx-auto min-h-screen max-w-xl px-4 py-12">
      <Link to="/" className="mb-6 inline-flex items-center gap-2 text-sm text-fg-muted hover:text-fg">
        <ArrowLeft size={16} /> Back
      </Link>
      <h1 className="text-2xl font-semibold text-fg">System health</h1>
      <div className="mt-6 rounded-xl border border-line bg-surface p-6 shadow-xs">
        <div className="flex items-center gap-2 border-b border-line pb-4 font-medium">
          {ok ? (
            <CheckCircle2 className="text-primary" size={20} />
          ) : (
            <XCircle className="text-danger" size={20} />
          )}
          {state.error ?? `Status: ${data?.status ?? 'unknown'}`}
        </div>
        <dl className="mt-2 text-sm">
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
          <p className="mt-4 rounded-lg bg-warning-soft px-3 py-2 text-xs text-warning">
            {data.databaseError}
          </p>
        )}
      </div>
    </div>
  );
}
