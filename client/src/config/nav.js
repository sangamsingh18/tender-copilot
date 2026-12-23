import {
  BarChart3,
  CreditCard,
  Building2,
  ClipboardList,
  FileStack,
  FolderOpen,
  LayoutDashboard,
  ScrollText,
  Settings,
  ShieldCheck,
  StickyNote,
  UserRound,
  Users,
} from 'lucide-react';

export const WORKSPACE_NAV = [
  { to: '/dashboard', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/tenders', label: 'Tenders', icon: FileStack },
  { to: '/bids', label: 'My bids', icon: ClipboardList },
  { to: '/company', label: 'Company knowledge', icon: Building2 },
  { to: '/documents', label: 'Documents', icon: FolderOpen },
  { to: '/notes', label: 'Personal notes', icon: StickyNote },
  { to: '/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/profile', label: 'Profile', icon: UserRound },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export const ADMIN_NAV = [
  { to: '/admin', label: 'Admin overview', icon: ShieldCheck, end: true },
  { to: '/admin/users', label: 'User management', icon: Users },
  { to: '/admin/tenders', label: 'Tender monitoring', icon: FileStack },
  { to: '/admin/billing', label: 'Payments & plans', icon: CreditCard },
  { to: '/admin/activity', label: 'Activity logs', icon: ScrollText },
];

/** Breadcrumb trail per route prefix (deepest match wins). */
export const BREADCRUMBS = [
  { match: '/dashboard', items: [{ label: 'Workspace' }, { label: 'Overview' }] },
  { match: '/tenders/new', items: [{ label: 'Workspace' }, { label: 'Tenders', to: '/tenders' }, { label: 'New tender' }] },
  { match: '/tenders', items: [{ label: 'Workspace' }, { label: 'Tenders' }] },
  { match: '/bids', items: [{ label: 'Workspace' }, { label: 'My bids' }] },
  { match: '/company', items: [{ label: 'Workspace' }, { label: 'Company knowledge' }] },
  { match: '/documents', items: [{ label: 'Workspace' }, { label: 'Documents' }] },
  { match: '/notes', items: [{ label: 'Workspace' }, { label: 'Personal notes' }] },
  { match: '/analytics', items: [{ label: 'Workspace' }, { label: 'Analytics' }] },
  { match: '/settings', items: [{ label: 'Workspace' }, { label: 'Settings' }] },
  { match: '/profile', items: [{ label: 'Workspace' }, { label: 'Profile' }] },
  { match: '/admin/billing', items: [{ label: 'Administration' }, { label: 'Payments & plans' }] },
  { match: '/admin/users', items: [{ label: 'Administration' }, { label: 'Users' }] },
  { match: '/admin/tenders', items: [{ label: 'Administration' }, { label: 'Tender monitoring' }] },
  { match: '/admin/activity', items: [{ label: 'Administration' }, { label: 'Activity logs' }] },
  { match: '/admin', items: [{ label: 'Administration' }, { label: 'Overview' }] },
];

export function breadcrumbsFor(pathname) {
  const found = BREADCRUMBS.filter((entry) => pathname === entry.match || pathname.startsWith(`${entry.match}/`));
  if (!found.length) return [];
  return found.sort((a, b) => b.match.length - a.match.length)[0].items;
}
