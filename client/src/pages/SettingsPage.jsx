import { useApi } from "../hooks/useApi.js";
import { money } from "../data/pricing.js";
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  BadgeCheck,
  Bell,
  Building2,
  CheckCircle2,
  Download,
  Eye,
  EyeOff,
  Globe2,
  KeyRound,
  Laptop,
  LifeBuoy,
  Monitor,
  Moon,
  Palette,
  ShieldCheck,
  Smartphone,
  Sun,
  UserRound,
} from 'lucide-react';
import { publishProfile } from '../features/auth/AuthProvider.jsx';
import Badge, { RoleBadge } from '../components/ui/Badge.jsx';
import Button from '../components/ui/Button.jsx';
import Avatar from '../components/ui/Avatar.jsx';
import { Card, CardBody, CardHeader } from '../components/ui/Card.jsx';
import { Field, Input, Select, Switch } from '../components/ui/Field.jsx';
import Modal from '../components/ui/Modal.jsx';
import { ErrorAlert, LoadingState, PageHeader } from '../components/ui/States.jsx';
import Tabs from '../components/ui/Tabs.jsx';
import { useToast } from '../components/ui/Toast.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { saveBlob } from '../mobile/download.js';
import api from '../services/api.js';
import { saveSession } from '../services/auth-session.js';
import { useTheme } from '../theme/ThemeProvider.jsx';
import { apiErrorMessage } from '../utils/api-error.js';
import { downloadJson } from '../utils/export.js';
import { formatDateTime, resolveAssetUrl, timeAgo } from '../utils/format.js';
import { persistThemePreference, setStoredTimezone } from '../utils/preferences.js';

const THEMES = [
  { value: 'light', label: 'Light', icon: Sun, hint: 'Titanium surfaces, navy text' },
  { value: 'dark', label: 'Dark', icon: Moon, hint: 'Black and charcoal surfaces' },
  { value: 'system', label: 'System', icon: Monitor, hint: 'Follows your device' },
];

const TIMEZONES = [
  'UTC',
  'Asia/Kolkata',
  'Asia/Dubai',
  'Asia/Singapore',
  'Asia/Tokyo',
  'Europe/London',
  'Europe/Berlin',
  'Europe/Paris',
  'America/New_York',
  'America/Chicago',
  'America/Los_Angeles',
  'Australia/Sydney',
];

const NOTIFICATION_ROWS = [
  { key: 'inApp', label: 'In-app notifications', description: 'Shows alerts in the notification bell.', icon: Bell },
  { key: 'tenderAlerts', label: 'Tender alerts', description: 'Deadline reminders for open tenders in your workspace.', icon: AlertCircle },
  { key: 'bidDeadlines', label: 'Bid review and export reminders', description: 'Alerts when a bid awaits review or is ready for export.', icon: BadgeCheck },
  { key: 'aiRecommendations', label: 'AI recommendations', description: 'Notifies you when generated sections need more evidence or a document fails processing.', icon: CheckCircle2 },
  { key: 'security', label: 'Account security notifications', description: 'Password changes, email changes and session revocations.', icon: ShieldCheck },
];

const SECTIONS = [
  { key: 'appearance', label: 'Appearance', icon: Palette },
  { key: 'notifications', label: 'Notifications', icon: Bell },
  { key: 'security', label: 'Security', icon: ShieldCheck },
  { key: 'preferences', label: 'Preferences', icon: Globe2 },
  { key: 'privacy', label: 'Privacy & data', icon: Download },
  { key: 'billing', label: 'Billing', icon: BadgeCheck },
  { key: 'support', label: 'Support', icon: LifeBuoy },
];

function passwordScore(value) {
  let score = 0;
  if (value.length >= 8) score += 1;
  if (value.length >= 12) score += 1;
  if (/[a-z]/.test(value) && /[A-Z]/.test(value)) score += 1;
  if (/\d/.test(value)) score += 1;
  if (/[^A-Za-z0-9]/.test(value)) score += 1;
  return Math.min(4, score);
}

function StrengthMeter({ password }) {
  const score = passwordScore(password);
  const labels = ['Too short', 'Weak', 'Fair', 'Good', 'Strong'];
  const colors = ['bg-line-strong', 'bg-chart-5', 'bg-chart-4', 'bg-chart-2', 'bg-chart-3'];
  return (
    <div className="mt-2" aria-live="polite">
      <div className="grid grid-cols-4 gap-1">
        {[1, 2, 3, 4].map((step) => (
          <span
            key={step}
            className={`h-1.5 rounded-full ${step <= score ? colors[score] : 'bg-surface-muted'}`}
            aria-hidden="true"
          />
        ))}
      </div>
      <p className="mt-1 text-caption text-fg-subtle">
        {password ? `Password strength: ${labels[score]}` : 'Use 8+ characters with upper and lower case, a number and a symbol.'}
      </p>
    </div>
  );
}

export default function SettingsPage() {
  const { profile, isAdmin } = useAuth();
  const { theme, setTheme, reduceMotion, setReduceMotion } = useTheme();
  const { push } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const requested = searchParams.get('section');
  const [billingBusy,setBillingBusy]=useState(false);
  async function billingAction(action,receiptId) {
    if(action==='cancel' && !window.confirm('Cancel this subscription immediately? This stops renewals. You can then select another plan.')) return;
    setBillingBusy(true);
    try{
      if(receiptId){
        const {data}=await api.get('/billing/payments/'+receiptId+'/receipt',{responseType:'blob'});
        if (data.type !== 'application/pdf') throw new Error('Invalid PDF response');
        await saveBlob(data, 'BidQuiver-Receipt-' + receiptId + '.pdf');
      }else{
        const {data}=await api.post('/billing/subscriptions/'+action);
        push({tone:'success',title:'Subscription · '+data.status});
        subscription.refetch();
        history.refetch();
      }
    }catch(e){push({tone:'error',title:receiptId ? 'Could not download PDF. Please retry.' : e.response?.data?.error || 'Could not update billing. Please retry.'});}
    finally{setBillingBusy(false);}
  }
  const subscription = useApi('/billing/subscription', {enabled: requested === 'billing'});
  const history = useApi('/billing/payments', {enabled: requested === 'billing'});
  const term=subscription.data?.subscription;
  const canCancel=term?.recurring && !['cancelled','completed'].includes(term.status) && !term.closed;
  const section = SECTIONS.some((item) => item.key === requested) ? requested : 'appearance';

  const [prefs, setPrefs] = useState(() => profile?.preferences || {});
  const [savingPref, setSavingPref] = useState('');
  const [prefError, setPrefError] = useState('');

  useEffect(() => {
    if (profile?.preferences) setPrefs(profile.preferences);
  }, [profile?.preferences]);

  const selectSection = (key) => {
    setSearchParams(key === 'appearance' ? {} : { section: key }, { replace: true });
  };

  const patchPreferences = async (patch, successMessage) => {
    setPrefError('');
    setSavingPref(Object.keys(patch)[0] || 'preferences');
    try {
      const { data } = await api.patch('/profile/preferences', patch);
      publishProfile(data.user);
      setPrefs(data.user.preferences);
      if (successMessage) push({ tone: 'success', title: successMessage });
      return true;
    } catch (err) {
      setPrefError(apiErrorMessage(err, 'Could not save this preference.'));
      return false;
    } finally {
      setSavingPref('');
    }
  };

  const changeTheme = (next) => {
    setTheme(next);
    persistThemePreference(next);
    setPrefs((current) => ({ ...current, theme: next }));
  };

  const toggleReduceMotion = async (next) => {
    setReduceMotion(next);
    setPrefs((current) => ({ ...current, reduceMotion: next }));
    if (!(await patchPreferences({ reduceMotion: next }))) setReduceMotion(!next);
  };

  // Keep newer clicks visible while earlier saves are still in flight.
  const notificationQueue = useRef(Promise.resolve());
  const [pendingNotifications, setPendingNotifications] = useState({});
  const toggleNotification = (key, value) => {
    const change = { value };
    setPendingNotifications(current => ({ ...current, [key]: change }));
    notificationQueue.current = notificationQueue.current.then(async () => {
      await patchPreferences({ notifications: { [key]: value } });
      setPendingNotifications(current => {
        if (current[key] !== change) return current;
        const next = { ...current };
        delete next[key];
        return next;
      });
    });
  };

  const changeTimezone = async (timezone) => {
    setStoredTimezone(timezone);
    setPrefs((current) => ({ ...current, timezone }));
    await patchPreferences({ timezone }, 'Time zone saved');
  };

  // Security state
  const [security, setSecurity] = useState({ loading: true, data: null, error: '' });
  const [securityRefresh, setSecurityRefresh] = useState(0);
  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [pwShow, setPwShow] = useState({ current: false, next: false, confirm: false });
  const [pwError, setPwError] = useState('');
  const [pwBusy, setPwBusy] = useState(false);
  const [sessionBusy, setSessionBusy] = useState('');

  useEffect(() => {
    let cancelled = false;
    setSecurity((current) => ({ ...current, loading: true, error: '' }));
    api
      .get('/profile/security')
      .then((response) => {
        if (!cancelled) setSecurity({ loading: false, data: response.data.security, error: '' });
      })
      .catch((err) => {
        if (!cancelled) setSecurity({ loading: false, data: null, error: apiErrorMessage(err, 'Could not load security details.') });
      });
    return () => {
      cancelled = true;
    };
  }, [securityRefresh]);

  const submitPassword = async (event) => {
    event.preventDefault();
    setPwError('');
    if (!pwForm.currentPassword) return setPwError('Enter your current password.');
    if (pwForm.newPassword.length < 8) return setPwError('New password must be at least 8 characters.');
    if (pwForm.newPassword !== pwForm.confirmPassword) return setPwError('New passwords do not match.');
    setPwBusy(true);
    try {
      const { data } = await api.post('/profile/security/password', {
        currentPassword: pwForm.currentPassword,
        newPassword: pwForm.newPassword,
      });
      if (data.token) await saveSession(data.token);
      publishProfile(data.user);
      setPwForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      setSecurityRefresh((value) => value + 1);
      push({ tone: 'success', title: 'Password changed', description: 'Other sessions were signed out.' });
    } catch (err) {
      setPwError(apiErrorMessage(err, 'Could not change your password.'));
    } finally {
      setPwBusy(false);
    }
  };

  const revokeSessions = async (payload) => {
    setSessionBusy(payload.sessionId || 'others');
    try {
      const { data } = await api.post('/profile/security/sessions/revoke', payload);
      if (data.token) await saveSession(data.token);
      if (data.user) publishProfile(data.user);
      setSecurityRefresh((value) => value + 1);
      push({ tone: 'success', title: data.revoked ? `Signed out ${data.revoked} session${data.revoked === 1 ? '' : 's'}` : 'No other sessions to sign out' });
    } catch (err) {
      push({ tone: 'error', title: 'Could not revoke session', description: apiErrorMessage(err, 'Try again.') });
    } finally {
      setSessionBusy('');
    }
  };

  const [exportBusy, setExportBusy] = useState(false);
  const exportData = async () => {
    setExportBusy(true);
    try {
      const { data } = await api.get('/profile/export');
      await downloadJson(`bidquiver-account-export-${new Date().toISOString().slice(0, 10)}.json`, data);
      push({ tone: 'success', title: 'Export downloaded' });
    } catch (err) {
      push({ tone: 'error', title: 'Export failed', description: apiErrorMessage(err, 'Try again.') });
    } finally {
      setExportBusy(false);
    }
  };

  // Email change (same secure endpoint as profile)
  const [emailModal, setEmailModal] = useState(false);
  const [emailForm, setEmailForm] = useState({ newEmail: '', password: '' });
  const [emailBusy, setEmailBusy] = useState(false);
  const [emailError, setEmailError] = useState('');
  const submitEmail = async (event) => {
    event.preventDefault();
    setEmailError('');
    setEmailBusy(true);
    try {
      const { data } = await api.post('/profile/security/email', emailForm);
      publishProfile(data.user);
      setEmailModal(false);
      setEmailForm({ newEmail: '', password: '' });
      setSecurityRefresh((value) => value + 1);
      push({ tone: 'success', title: 'Email address updated', description: data.note, timeout: 9000 });
    } catch (err) {
      setEmailError(apiErrorMessage(err, 'Could not change your email.'));
    } finally {
      setEmailBusy(false);
    }
  };

  const notifications = prefs.notifications || {};
  const timezoneOptions = useMemo(() => {
    const current = prefs.timezone || 'UTC';
    return TIMEZONES.includes(current) ? TIMEZONES : [current, ...TIMEZONES];
  }, [prefs.timezone]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Account"
        title="Settings"
        description="Appearance, notifications, security, preferences and account data."
        action={
          <Button as={Link} to="/profile" variant="secondary" icon={UserRound}>
            Edit profile
          </Button>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[1fr_18rem]">
        <div className="min-w-0 space-y-5">
          <Tabs
            tabs={SECTIONS}
            value={section}
            onChange={selectSection}
            variant="segmented"
            aria-label="Settings sections"
          />

          {prefError && <ErrorAlert message={prefError} onRetry={() => setPrefError('')} retryLabel="Dismiss" />}

          {section === 'appearance' && (
            <Card>
              <CardHeader title="Appearance" subtitle="Theme preferences are saved to your account and applied on every device you sign in from." />
              <CardBody className="space-y-6">
                <div>
                  <p className="mb-2 text-label font-medium text-fg">Theme</p>
                  <div className="grid gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Theme">
                    {THEMES.map((option) => {
                      const Icon = option.icon;
                      const active = theme === option.value;
                      return (
                        <button
                          key={option.value}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => changeTheme(option.value)}
                          className={`flex items-start gap-2.5 rounded-xl border px-3 py-3 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                            active ? 'border-primary bg-primary-soft' : 'border-line hover:border-line-strong hover:bg-bg-subtle'
                          }`}
                        >
                          <Icon size={16} className={`mt-0.5 shrink-0 ${active ? 'text-primary' : 'text-fg-subtle'}`} aria-hidden="true" />
                          <span className="min-w-0">
                            <span className="block text-label font-medium text-fg">{option.label}</span>
                            <span className="block text-[11px] leading-snug text-fg-muted">{option.hint}</span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div className="border-t border-line pt-4">
                  <Switch
                    id="reduce-motion"
                    disabled={savingPref === 'reduceMotion'}
                    checked={Boolean(reduceMotion)}
                    onChange={toggleReduceMotion}
                    label="Reduce motion"
                    description="Removes transitions and entrance animations across the workspace."
                  />
                </div>
              </CardBody>
            </Card>
          )}

          {section === 'notifications' && (
            <Card>
              <CardHeader title="Notification preferences" subtitle="Change these to control alerts in the notification bell. Saved to your account." />
              <CardBody className="divide-y divide-line">
                {NOTIFICATION_ROWS.map((row) => {
                  const Icon = row.icon;
                  return (
                    <div key={row.key} className="py-3.5 first:pt-0 last:pb-0">
                      <div className="flex items-start gap-3">
                        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-surface-muted text-fg-muted" aria-hidden="true">
                          <Icon size={15} />
                        </span>
                        <div className="min-w-0 flex-1">
                          <Switch
                            id={`notif-${row.key}`}
                            checked={pendingNotifications[row.key]?.value ?? Boolean(notifications[row.key] ?? true)}
                            onChange={(value) => toggleNotification(row.key, value)}
                            label={row.label}
                            description={row.description}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
                <div className="py-3.5">
                  <Switch
                    id="notif-email"
                    checked={false}
                    disabled
                    onChange={() => undefined}
                    label="Email notifications"
                    description="Not available: this deployment has no outgoing mail service configured."
                  />
                </div>
                <div className="py-3.5">
                  <Switch
                    id="notif-product"
                    checked={false}
                    disabled
                    onChange={() => undefined}
                    label="Product updates"
                    description="Not available: this deployment has no product update feed configured."
                  />
                </div>
              </CardBody>
            </Card>
          )}

          {section === 'security' && (
            <div className="space-y-5">
              <Card>
                <CardHeader
                  title="Change password"
                  subtitle="Changing your password signs out every other session."
                  action={<Badge tone="primary">Local account</Badge>}
                />
                <CardBody>
                  <form onSubmit={submitPassword} className="space-y-4" noValidate>
                    {pwError && <ErrorAlert message={pwError} />}
                    <Field label="Current password" htmlFor="currentPassword" required>
                      <div className="relative">
                        <Input
                          id="currentPassword"
                          type={pwShow.current ? 'text' : 'password'}
                          value={pwForm.currentPassword}
                          onChange={(event) => setPwForm((current) => ({ ...current, currentPassword: event.target.value }))}
                          autoComplete="current-password"
                          icon={KeyRound}
                          className="pr-10"
                        />
                        <button
                          type="button"
                          onClick={() => setPwShow((current) => ({ ...current, current: !current.current }))}
                          aria-label={pwShow.current ? 'Hide current password' : 'Show current password'}
                          className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-fg-subtle hover:bg-surface-muted hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                        >
                          {pwShow.current ? <EyeOff size={15} aria-hidden="true" /> : <Eye size={15} aria-hidden="true" />}
                        </button>
                      </div>
                    </Field>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <Field label="New password" htmlFor="newPassword" required>
                        <div className="relative">
                          <Input
                            id="newPassword"
                            type={pwShow.next ? 'text' : 'password'}
                            value={pwForm.newPassword}
                            onChange={(event) => setPwForm((current) => ({ ...current, newPassword: event.target.value }))}
                            autoComplete="new-password"
                            className="pr-10"
                          />
                          <button
                            type="button"
                            onClick={() => setPwShow((current) => ({ ...current, next: !current.next }))}
                            aria-label={pwShow.next ? 'Hide new password' : 'Show new password'}
                            className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-fg-subtle hover:bg-surface-muted hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                          >
                            {pwShow.next ? <EyeOff size={15} aria-hidden="true" /> : <Eye size={15} aria-hidden="true" />}
                          </button>
                        </div>
                        <StrengthMeter password={pwForm.newPassword} />
                      </Field>
                      <Field label="Confirm new password" htmlFor="confirmPassword" required>
                        <div className="relative">
                          <Input
                            id="confirmPassword"
                            type={pwShow.confirm ? 'text' : 'password'}
                            value={pwForm.confirmPassword}
                            onChange={(event) => setPwForm((current) => ({ ...current, confirmPassword: event.target.value }))}
                            autoComplete="new-password"
                            className="pr-10"
                          />
                          <button
                            type="button"
                            onClick={() => setPwShow((current) => ({ ...current, confirm: !current.confirm }))}
                            aria-label={pwShow.confirm ? 'Hide confirmation' : 'Show confirmation'}
                            className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-fg-subtle hover:bg-surface-muted hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                          >
                            {pwShow.confirm ? <EyeOff size={15} aria-hidden="true" /> : <Eye size={15} aria-hidden="true" />}
                          </button>
                        </div>
                      </Field>
                    </div>
                    <div className="flex justify-end">
                      <Button type="submit" loading={pwBusy} icon={ShieldCheck}>
                        Update password
                      </Button>
                    </div>
                  </form>
                </CardBody>
              </Card>

              <Card>
                <CardHeader
                  title="Email address"
                  subtitle="Used for sign-in. Changes require your current password."
                  action={
                    <Button variant="secondary" size="sm" onClick={() => setEmailModal(true)}>
                      Change email
                    </Button>
                  }
                />
                <CardBody className="flex flex-wrap items-center justify-between gap-2 text-sm">
                  <span className="font-medium text-fg">{profile?.email}</span>
                  <Badge tone={profile?.emailVerified ? 'success' : 'neutral'} dot>
                    {profile?.emailVerified ? 'Verified' : 'Not verified — no mail service configured'}
                  </Badge>
                </CardBody>
              </Card>

              <Card>
                <CardHeader
                  title="Active sessions"
                  subtitle="Each sign-in creates a session tied to this token. Revoking signs that device out."
                  action={
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => revokeSessions({ others: true })}
                      loading={sessionBusy === 'others'}
                      disabled={Boolean(sessionBusy)}
                    >
                      Sign out other devices
                    </Button>
                  }
                />
                {security.loading ? (
                  <LoadingState label="Loading sessions…" rows={2} />
                ) : !security.data ? (
                  <CardBody><ErrorAlert message={security.error} /></CardBody>
                ) : (
                  <ul className="divide-y divide-line">
                    {security.data.sessions.length === 0 && (
                      <li className="px-5 py-4 text-caption text-fg-muted">
                        No sessions are recorded. Sign out and sign in again to create one.
                      </li>
                    )}
                    {security.data.sessions.map((session) => {
                      const mobile = /mobile|android|iphone|ipad/i.test(session.userAgent);
                      return (
                        <li key={session.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-line bg-surface-muted text-fg-muted" aria-hidden="true">
                            {mobile ? <Smartphone size={16} /> : <Laptop size={16} />}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="flex flex-wrap items-center gap-2 text-label font-medium text-fg">
                              {mobile ? 'Mobile device' : 'Desktop browser'}
                              {session.current && <Badge tone="primary">This device</Badge>}
                            </p>
                            <p className="truncate text-caption text-fg-subtle" title={session.userAgent}>
                              {session.ip || 'IP not recorded'} · signed in {formatDateTime(session.createdAt)} · last active {timeAgo(session.lastSeenAt)}
                            </p>
                          </div>
                          {!session.current && (
                            <Button
                              variant="danger-ghost"
                              size="sm"
                              onClick={() => revokeSessions({ sessionId: session.id })}
                              loading={sessionBusy === session.id}
                              disabled={Boolean(sessionBusy)}
                            >
                              Revoke
                            </Button>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </Card>

              <Card>
                <CardHeader title="Recent security activity" subtitle="Recorded account events with timestamps." />
                {security.loading ? (
                  <LoadingState label="Loading security activity…" rows={3} />
                ) : security.data?.activity?.length ? (
                  <ul className="divide-y divide-line">
                    {security.data.activity.map((item) => (
                      <li key={item.id} className="flex flex-wrap items-start justify-between gap-2 px-5 py-3">
                        <div className="min-w-0">
                          <p className="text-caption font-medium text-fg">{item.description || item.action}</p>
                          <p className="mt-0.5 font-mono text-[10px] uppercase tracking-[0.08em] text-fg-subtle">{item.action}</p>
                        </div>
                        <span className="shrink-0 text-caption text-fg-subtle" title={formatDateTime(item.createdAt)}>
                          {timeAgo(item.createdAt)}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <CardBody><p className="text-caption text-fg-muted">No security activity recorded yet.</p></CardBody>
                )}
              </Card>
            </div>
          )}

          {section === 'preferences' && (
            <Card>
              <CardHeader title="Language and time zone" subtitle="Saved to your account. Time zone applies to dates shown across the workspace." />
              <CardBody className="grid gap-5 sm:grid-cols-2">
                <Field label="Interface language" htmlFor="language" hint="Only English is available in this deployment.">
                  <Select
                    id="language"
                    value={prefs.language || 'en'}
                    onChange={(event) => patchPreferences({ language: event.target.value }, 'Language preference saved')}
                  >
                    <option value="en">English (en)</option>
                  </Select>
                </Field>
                <Field label="Time zone" htmlFor="timezone" hint="Used for dates and times in tables, notes and activity.">
                  <Select
                    id="timezone"
                    value={prefs.timezone || 'UTC'}
                    onChange={(event) => changeTimezone(event.target.value)}
                  >
                    {timezoneOptions.map((zone) => (
                      <option key={zone} value={zone}>{zone.replace('_', ' ')}</option>
                    ))}
                  </Select>
                </Field>
                {savingPref && <p className="text-caption text-fg-subtle sm:col-span-2" role="status">Saving…</p>}
              </CardBody>
            </Card>
          )}

          {section === 'privacy' && (
            <Card>
              <CardHeader title="Privacy and data export" subtitle="Your workspace records are owner-scoped. Export a machine-readable copy at any time." />
              <CardBody className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  {[
                    ['Owner-scoped records', 'Tenders, documents, bids, notes and exports are filtered by your user id on every API request.'],
                    ['Encrypted transport', 'Passwords are stored as scrypt hashes and are never returned by the API. Session tokens sign out on revoke.'],
                    ['Private notes', 'Personal notes are only readable by their owner. Other accounts receive a not-found response.'],
                    ['Data export', 'Downloads account details, preferences, notes, tenders, bid summaries and document metadata as JSON.'],
                  ].map(([title, body]) => (
                    <div key={title} className="rounded-xl border border-line bg-surface-muted/60 p-4">
                      <p className="text-label font-semibold text-fg">{title}</p>
                      <p className="mt-1 text-caption leading-relaxed text-fg-muted">{body}</p>
                    </div>
                  ))}
                </div>
                <div className="flex flex-wrap items-center gap-2 border-t border-line pt-4">
                  <Button onClick={exportData} loading={exportBusy} icon={Download}>
                    Download my data (JSON)
                  </Button>
                  <Button as={Link} to="/notes" variant="secondary">
                    Manage notes
                  </Button>
                </div>
              </CardBody>
            </Card>
          )}

          {section === 'billing' && (
            <Card>
              <CardHeader title="Subscription and billing" subtitle="Review your current term and payment history." />
              <CardBody className="space-y-4 text-sm">
                <div className="rounded-xl border border-line bg-surface-muted/60 p-4">
                  <p className="text-label font-semibold text-fg">{subscription.data?.mode === 'test' ? 'Test subscription · No real charges' : 'Current workspace plan'}</p>
                  <p className="mt-1 text-caption leading-relaxed text-fg-muted">
                    {subscription.loading ? 'Loading…' : subscription.error || (subscription.data?.subscription ?
                      [term.plan, ['created', 'authenticated', 'pending'].includes(term.status) ? 'Payment pending' : term.status, term.nextChargeAt ? 'Next charge '+new Date(term.nextChargeAt).toLocaleDateString() : term.currentPeriodEnd && 'Period ends '+new Date(term.currentPeriodEnd).toLocaleDateString()].filter(Boolean).join(' · ') : 'No subscription yet.')}
                  </p>
                </div>
                {canCancel && <div className="space-y-3">
                  <p className="text-fg-muted">{subscription.data?.mode === 'test' && 'Test mode · '}To upgrade or downgrade, cancel your current subscription first. Select a new plan to start a fresh term.</p>
                  <div className="flex flex-wrap gap-2">
                    <Button disabled={billingBusy} variant="secondary" onClick={()=>billingAction('refresh')}>Refresh status</Button>
                    <Button disabled={billingBusy} variant="ghost" onClick={()=>billingAction('cancel')}>Cancel subscription</Button>
                  </div>
                </div>}
                <h3 className="font-semibold">{history.data?.mode === 'test' ? 'Simulated transactions · No money collected' : 'Recent transactions'}</h3>
                {history.loading ? 'Loading…' : history.error || (!history.data?.payments?.length && 'No transactions yet.')}
                {history.data?.payments?.map(p => <div className="border-b border-line pb-3 text-sm" key={p.id}>
                  <p className="capitalize">{p.plan} · {money(p.amount,p.currency)} · {history.data?.mode === 'test' && 'Test · '}{p.status}</p>
                  <p className="break-all text-xs text-fg-muted">{new Date(p.createdAt).toLocaleDateString()} · {p.invoiceId || p.receipt || p.razorpayOrderId}</p>
                  {['captured','refunded'].includes(p.status) && <button type="button" disabled={billingBusy} className="mt-2 text-accent underline" onClick={()=>billingAction('receipt',p.id)}>Download PDF receipt</button>}
                </div>)}
                <div className="flex flex-wrap gap-2">
                  <Button as={Link} to="/pricing" variant="secondary">
                    View plans
                  </Button>
                  <Button as={Link} to="/faq" variant="ghost">
                    Billing FAQ
                  </Button>
                </div>
              </CardBody>
            </Card>
          )}

          {section === 'support' && (
            <Card>
              <CardHeader title="Help and support" subtitle="Direct links to verified product documentation and diagnostics." />
              <CardBody className="divide-y divide-line">
                {[
                  { to: '/faq', label: 'Frequently asked questions', description: 'Documents, AI grounding, approvals, financials and access control.' },
                  { to: '/how-it-works', label: 'How BidQuiver works', description: 'Walk through tender upload, analysis, approval and export.' },
                  { to: '/features', label: 'Feature guide', description: 'Every implemented capability and its guardrails.' },
                  { to: '/health', label: 'System status', description: 'Live API, database and AI service diagnostics.' },
                  { to: '/company', label: 'Company knowledge base', description: 'Manage the evidence cited in generated proposals.' },
                ].map((item) => (
                  <Link
                    key={item.to}
                    to={item.to}
                    className="flex items-center gap-3 py-3 first:pt-0 last:pb-0 transition hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    <Building2 size={16} className="shrink-0 text-fg-subtle" aria-hidden="true" />
                    <span className="min-w-0 flex-1">
                      <span className="block text-label font-medium text-fg">{item.label}</span>
                      <span className="block text-caption text-fg-muted">{item.description}</span>
                    </span>
                  </Link>
                ))}
                <p className="pt-3 text-caption leading-relaxed text-fg-muted">
                  Account access issues are handled by your workspace administrator, who can reset a password or re-enable an account.
                </p>
              </CardBody>
            </Card>
          )}
        </div>

        {/* Account sidebar */}
        <div className="space-y-5">
          <Card>
            <CardHeader title="Account" />
            <CardBody className="space-y-3 text-sm">
              <div className="flex items-center gap-3">
                <Avatar name={profile?.displayName || profile?.email} src={profile?.photoURL} size="lg" tone="primary" />
                <div className="min-w-0">
                  <p className="truncate font-medium text-fg">{profile?.displayName || 'Account'}</p>
                  <p className="truncate text-caption text-fg-subtle">{profile?.email}</p>
                </div>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-caption text-fg-subtle">Role</span>
                <RoleBadge role={profile?.role} />
              </div>
              <div className="flex items-center justify-between">
                <span className="text-caption text-fg-subtle">Account</span>
                <Badge tone={profile?.status === 'active' ? 'success' : 'danger'} dot>
                  {profile?.status === 'active' ? 'Active' : 'Disabled'}
                </Badge>
              </div>
              {isAdmin && (
                <p className="flex items-start gap-2 rounded-lg bg-primary-soft px-3 py-2 text-caption text-primary">
                  <ShieldCheck size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
                  Administrator access is active. Admin tools appear in the sidebar.
                </p>
              )}
              <Button as={Link} to="/profile" variant="secondary" size="sm" fullWidth>
                Open profile
              </Button>
            </CardBody>
          </Card>
          <Card>
            <CardBody className="space-y-2 text-caption text-fg-muted">
              <p className="text-label font-medium text-fg">Saved to your account</p>
              <p>
                Theme, motion, notification, language and time zone preferences are stored on your user record and
                restored on sign-in. Browser-only fallbacks remain for signed-out visitors.
              </p>
            </CardBody>
          </Card>
        </div>
      </div>

      <Modal
        open={emailModal}
        onClose={emailBusy ? undefined : () => setEmailModal(false)}
        title="Change email address"
        description="Confirm with your current password. Duplicate addresses are rejected."
        icon={KeyRound}
        busy={emailBusy}
      >
        <form onSubmit={submitEmail} className="space-y-4" noValidate>
          {emailError && <ErrorAlert message={emailError} />}
          <Field label="New email address" htmlFor="settings-new-email" required>
            <Input
              id="settings-new-email"
              type="email"
              value={emailForm.newEmail}
              onChange={(event) => setEmailForm((current) => ({ ...current, newEmail: event.target.value }))}
              autoComplete="email"
              required
            />
          </Field>
          <Field label="Current password" htmlFor="settings-email-password" required>
            <Input
              id="settings-email-password"
              type="password"
              value={emailForm.password}
              onChange={(event) => setEmailForm((current) => ({ ...current, password: event.target.value }))}
              autoComplete="current-password"
              required
            />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setEmailModal(false)} disabled={emailBusy}>
              Cancel
            </Button>
            <Button type="submit" loading={emailBusy} icon={CheckCircle2}>
              Update email
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
