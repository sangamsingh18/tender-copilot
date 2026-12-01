import { Link } from 'react-router-dom';
import { Activity, Building2, Monitor, Moon, Palette, ShieldCheck, Sun, UserRound } from 'lucide-react';
import Badge, { RoleBadge } from '../components/ui/Badge.jsx';
import Button from '../components/ui/Button.jsx';
import { Card, CardBody, CardHeader } from '../components/ui/Card.jsx';
import { Switch } from '../components/ui/Field.jsx';
import { PageHeader } from '../components/ui/States.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { useTheme } from '../theme/ThemeProvider.jsx';
import { cn } from '../utils/cn.js';

const THEMES = [
  { value: 'system', label: 'System', icon: Monitor, hint: 'Follows your operating system' },
  { value: 'light', label: 'Light', icon: Sun, hint: 'Bright surfaces, ink text' },
  { value: 'dark', label: 'Dark', icon: Moon, hint: 'Low-light workspace' },
];

export default function SettingsPage() {
  const { profile, isAdmin } = useAuth();
  const { theme, setTheme, reduceMotion, setReduceMotion } = useTheme();

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Workspace"
        title="Settings"
        description="Appearance and workspace preferences for this browser, plus your account details."
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader title="Appearance" subtitle="Applies immediately and is stored on this device" />
            <CardBody className="space-y-5">
              <div>
                <p className="mb-2 flex items-center gap-2 text-label font-medium text-fg">
                  <Palette size={15} aria-hidden="true" /> Theme
                </p>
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
                        onClick={() => setTheme(option.value)}
                        className={cn(
                          'flex items-start gap-2.5 rounded-lg border px-3 py-3 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
                          active
                            ? 'border-primary bg-primary-soft'
                            : 'border-line hover:border-line-strong hover:bg-bg-subtle'
                        )}
                      >
                        <Icon
                          size={16}
                          className={cn('mt-0.5 shrink-0', active ? 'text-primary' : 'text-fg-subtle')}
                          aria-hidden="true"
                        />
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
                  checked={reduceMotion}
                  onChange={setReduceMotion}
                  label="Reduce motion"
                  description="Removes transitions and entrance animations across the workspace."
                />
              </div>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Workspace" subtitle="Where your bid data lives" />
            <CardBody className="divide-y divide-line">
              <Link
                to="/company"
                className="flex items-center gap-3 py-3 transition hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <Building2 size={16} className="text-fg-subtle" aria-hidden="true" />
                <span className="min-w-0 flex-1">
                  <span className="block text-label font-medium text-fg">Company knowledge base</span>
                  <span className="block text-caption text-fg-muted">
                    Company profile, evidence documents and searchable citations
                  </span>
                </span>
              </Link>
              <Link
                to="/profile"
                className="flex items-center gap-3 py-3 transition hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <UserRound size={16} className="text-fg-subtle" aria-hidden="true" />
                <span className="min-w-0 flex-1">
                  <span className="block text-label font-medium text-fg">Profile</span>
                  <span className="block text-caption text-fg-muted">Identity, access level and sign-in activity</span>
                </span>
              </Link>
              <Link
                to="/health"
                className="flex items-center gap-3 py-3 transition hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <Activity size={16} className="text-fg-subtle" aria-hidden="true" />
                <span className="min-w-0 flex-1">
                  <span className="block text-label font-medium text-fg">System diagnostics</span>
                  <span className="block text-caption text-fg-muted">
                    API, AI service, database and indexing health
                  </span>
                </span>
              </Link>
            </CardBody>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader title="Access" subtitle="Managed by your administrator" />
            <CardBody className="space-y-3 text-sm">
              <div>
                <p className="text-caption text-fg-subtle">Signed in as</p>
                <p className="mt-0.5 break-words font-medium text-fg">{profile?.email || '—'}</p>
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
                  You have administrator access. Admin tools appear in the sidebar.
                </p>
              )}
              <Button as={Link} to="/profile" variant="secondary" size="sm" fullWidth>
                View profile
              </Button>
            </CardBody>
          </Card>

          <Card>
            <CardBody className="space-y-2 text-caption text-fg-muted">
              <p className="text-label font-medium text-fg">Preferences scope</p>
              <p>
                Theme and motion settings are stored in this browser only. They are not saved to your
                account, so other devices keep their own appearance.
              </p>
            </CardBody>
          </Card>
        </div>
      </div>
    </div>
  );
}
