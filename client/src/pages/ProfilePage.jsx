import { BadgeCheck, Mail, ShieldCheck, UserRound } from 'lucide-react';
import { RoleBadge, UserStatusBadge } from '../components/ui/Badge.jsx';
import { Card, CardBody, CardHeader } from '../components/ui/Card.jsx';
import { PageHeader } from '../components/ui/States.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { formatDateTime, initials } from '../utils/format.js';

export default function ProfilePage() {
  const { profile } = useAuth();

  return (
    <div className="space-y-6">
      <PageHeader title="Profile" description="Your account details and access level." />

      <div className="grid gap-6 lg:grid-cols-3">
        <Card>
          <CardBody className="flex flex-col items-center py-8 text-center">
            <span className="flex h-20 w-20 items-center justify-center rounded-full bg-primary-solid text-xl font-semibold text-on-primary">
              {initials(profile?.displayName || profile?.email)}
            </span>
            <p className="mt-4 text-lg font-semibold text-fg">
              {profile?.displayName || 'Account'}
            </p>
            <p className="text-sm text-fg-muted">{profile?.email}</p>
            <div className="mt-3 flex items-center gap-2">
              <RoleBadge role={profile?.role} />
              <UserStatusBadge status={profile?.status} />
            </div>
          </CardBody>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader title="Account information" subtitle="Managed by your administrator" />
          <CardBody>
            <dl className="divide-y divide-line">
              <div className="flex items-center gap-3 py-3">
                <UserRound size={16} className="text-fg-subtle" />
                <dt className="w-40 text-sm text-fg-muted">Display name</dt>
                <dd className="text-sm font-medium text-fg">
                  {profile?.displayName || '—'}
                </dd>
              </div>
              <div className="flex items-center gap-3 py-3">
                <Mail size={16} className="text-fg-subtle" />
                <dt className="w-40 text-sm text-fg-muted">Email</dt>
                <dd className="text-sm font-medium text-fg">{profile?.email}</dd>
              </div>
              <div className="flex items-center gap-3 py-3">
                <ShieldCheck size={16} className="text-fg-subtle" />
                <dt className="w-40 text-sm text-fg-muted">Access level</dt>
                <dd className="text-sm font-medium text-fg">
                  {profile?.role === 'admin'
                    ? 'Administrator — full user and tender oversight'
                    : 'Standard user — own tenders and documents'}
                </dd>
              </div>
              <div className="flex items-center gap-3 py-3">
                <BadgeCheck size={16} className="text-fg-subtle" />
                <dt className="w-40 text-sm text-fg-muted">Account status</dt>
                <dd className="text-sm font-medium text-fg">
                  {profile?.status === 'active' ? 'Active' : 'Disabled'}
                </dd>
              </div>
              <div className="flex items-center gap-3 py-3">
                <dt className="w-40 text-sm text-fg-muted">Member since</dt>
                <dd className="text-sm text-fg">{formatDateTime(profile?.createdAt)}</dd>
              </div>
              <div className="flex items-center gap-3 py-3">
                <dt className="w-40 text-sm text-fg-muted">Last sign-in</dt>
                <dd className="text-sm text-fg">{formatDateTime(profile?.lastLoginAt)}</dd>
              </div>
            </dl>
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
