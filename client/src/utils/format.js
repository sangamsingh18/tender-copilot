function storedTimeZone() {
  try {
    return window.localStorage.getItem('tc.timezone') || undefined;
  } catch {
    return undefined;
  }
}

export function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  const timeZone = storedTimeZone();
  try {
    return date.toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      ...(timeZone ? { timeZone } : {}),
    });
  } catch {
    return date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
  }
}

export function formatDateTime(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  const timeZone = storedTimeZone();
  try {
    return date.toLocaleString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      ...(timeZone ? { timeZone } : {}),
    });
  } catch {
    return date.toLocaleString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }
}

export function formatCurrency(value, currency = 'USD') {
  const amount = Number(value) || 0;
  try {
    return amount.toLocaleString(undefined, {
      style: 'currency',
      currency: currency || 'USD',
      maximumFractionDigits: 0,
    });
  } catch {
    return amount.toLocaleString();
  }
}

export function timeAgo(value) {
  if (!value) return '—';
  const diff = Date.now() - new Date(value).getTime();
  if (Number.isNaN(diff)) return '—';
  const minutes = Math.round(diff / 60000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days}d ago`;
  return formatDate(value);
}

export function formatFileSize(bytes) {
  const value = Number(bytes) || 0;
  if (value < 1024) return `${value} B`;
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KB`;
  return `${(value / (1024 * 1024)).toFixed(2)} MB`;
}

export function resolveAssetUrl(src) {
  const value = String(src || '').trim();
  if (!value) return '';
  // Absolute URLs (including data: and blob:) are returned unchanged.
  if (/^(https?:|data:|blob:)/i.test(value)) return value;
  const base = String(import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '');
  if (!base) return value;
  if (value.startsWith('/')) {
    // Avoid duplicating the /api segment when the base already ends in /api.
    if (base.endsWith('/api') && value.startsWith('/api/')) {
      return `${base}${value.slice(4)}`;
    }
    if (base.endsWith('/api') && value === '/api') {
      return base;
    }
    return `${base}${value}`;
  }
  return value;
}

export function initials(nameOrEmail = '') {
  const value = String(nameOrEmail).trim();
  if (!value) return '?';
  const parts = value.split(/[\s@._-]+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}
