import { track } from '../services/analytics.js';
import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import AuthLayout from '../layouts/AuthLayout.jsx';
import Button from '../components/ui/Button.jsx';
import { Field, Input } from '../components/ui/Field.jsx';
import { ErrorAlert } from '../components/ui/States.jsx';
import { login } from '../services/auth.js';
import { apiErrorMessage } from '../utils/api-error.js';

export default function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const handleChange = (event) =>
    setForm((prev) => ({ ...prev, [event.target.name]: event.target.value }));

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError(null);
    if (!form.email.trim() || !form.password) {
      setError('Enter your email and password.');
      return;
    }
    setBusy(true);
    try {
      await login({ email: form.email.trim(), password: form.password });
      track('login');
      navigate(location.state?.from || '/dashboard', { replace: true });
    } catch (err) {
      setError(apiErrorMessage(err, 'Sign-in failed. Check your email and password.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout
      eyebrow="Welcome back"
      title="Sign in"
      subtitle="Access your tender workspace with your email and password."
      footer={
        <span>
          No account yet?{' '}
          <Link to="/register" className="link">
            Create one
          </Link>
        </span>
      }
    >
      <form className="space-y-4" onSubmit={handleSubmit} noValidate>
        {error && <ErrorAlert message={error} />}

        <Field label="Email" htmlFor="email" required>
          <Input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="you@company.com"
            value={form.email}
            onChange={handleChange}
            aria-invalid={Boolean(error) || undefined}
          />
        </Field>

        <Field label="Password" htmlFor="password" required>
          <div className="relative">
            <Input
              id="password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="••••••••"
              value={form.password}
              onChange={handleChange}
              className="pr-11"
              aria-invalid={Boolean(error) || undefined}
            />
            <button
              type="button"
              onClick={() => setShowPassword((value) => !value)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              aria-pressed={showPassword}
              className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-fg-subtle transition hover:bg-bg-subtle hover:text-fg focus-visible:ring-2 focus-visible:ring-primary"
            >
              {showPassword ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
            </button>
          </div>
        </Field>

        <div className="flex justify-end">
          <Link to="/forgot-password" className="link text-caption">
            Forgot password?
          </Link>
        </div>

        <Button type="submit" className="w-full" loading={busy} disabled={busy}>
          Sign in
        </Button>

        <p className="text-[11px] leading-relaxed text-fg-subtle">
          Accounts are stored in this workspace&apos;s own database. Your password is salted and hashed
          with scrypt and never leaves the server in plain text.
        </p>
      </form>
    </AuthLayout>
  );
}
