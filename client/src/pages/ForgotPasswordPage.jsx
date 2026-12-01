import { useState } from 'react';
import { Link } from 'react-router-dom';
import { KeyRound } from 'lucide-react';
import AuthLayout from '../layouts/AuthLayout.jsx';
import Button from '../components/ui/Button.jsx';
import { Field, Input } from '../components/ui/Field.jsx';
import { ErrorAlert, InlineNotice } from '../components/ui/States.jsx';
import { requestPasswordHelp } from '../services/auth.js';
import { apiErrorMessage } from '../utils/api-error.js';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError(null);
    if (!email.trim()) return setError('Enter the email for your account.');

    setBusy(true);
    try {
      setMessage(await requestPasswordHelp(email.trim()));
    } catch (err) {
      setError(apiErrorMessage(err, 'Could not submit your request.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout
      eyebrow="Account recovery"
      title="Reset your password"
      subtitle="Passwords are managed locally in this workspace."
      footer={
        <span>
          Remembered it?{' '}
          <Link to="/login" className="link">
            Back to sign in
          </Link>
        </span>
      }
    >
      {message ? (
        <div className="rounded-xl border border-info/25 bg-info-soft p-5 text-sm text-fg">
          <KeyRound size={20} className="mb-2 text-info" aria-hidden="true" />
          <p className="font-medium">Request noted</p>
          <p className="mt-1 leading-relaxed text-fg-muted">{message}</p>
          <p className="mt-3 text-caption text-fg-muted">
            Ask the administrator to sign in and set a new password for{' '}
            <span className="font-medium text-fg">{email}</span>.
          </p>
        </div>
      ) : (
        <form className="space-y-4" onSubmit={handleSubmit} noValidate>
          {error && <ErrorAlert message={error} />}
          <InlineNotice tone="info">
            This build has no email provider. Password resets are handled by your workspace
            administrator rather than a reset email.
          </InlineNotice>
          <Field label="Email" htmlFor="email" required>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              placeholder="you@company.com"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </Field>
          <Button type="submit" className="w-full" loading={busy} disabled={busy}>
            Request a reset
          </Button>
        </form>
      )}
    </AuthLayout>
  );
}
