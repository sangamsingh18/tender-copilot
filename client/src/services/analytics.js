import { PUBLIC_ROUTES_SEO, SITE_URL } from '../config/seo.js';

const id = import.meta.env.VITE_GA4_MEASUREMENT_ID || '';
export const enabled = /^G-[A-Z0-9]+$/.test(id) && import.meta.env.MODE !== 'android';
const key = 'bq.analytics';
let frame;
let ready = false;
let pending = [];

export function choice() {
  try {
    if (navigator.globalPrivacyControl || navigator.doNotTrack === '1') return 'deny';
    return localStorage.getItem(key);
  } catch {
    return 'deny';
  }
}

export function consent(value) {
  try { localStorage.setItem(key, value); } catch { /* Default to no tracking. */ }
  if (choice() !== 'allow') {
    frame?.remove();
    frame = null;
    ready = false;
    pending = [];
  }
}

function send(event) {
  frame?.contentWindow?.postMessage(event, window.location.origin);
}

// No form values, record identifiers, user-provided URLs or transaction data.
export function track(name) {
  if (!enabled || choice() !== 'allow') return;
  const page = PUBLIC_ROUTES_SEO.find(item => item.path === window.location.pathname);
  if (!page && !['login', 'sign_up'].includes(name)) return;
  const event = { id, name, location: SITE_URL + (page?.path || '/'), title: page?.title || 'BidQuiver' };
  if (!frame) {
    frame = document.createElement('iframe');
    frame.hidden = true;
    frame.title = 'Optional site analytics';
    frame.referrerPolicy = 'no-referrer';
    frame.src = import.meta.env.DEV ? '/metrics.html' : '/metrics';
    frame.onload = () => {
      ready = true;
      pending.forEach(send);
      pending = [];
    };
    document.body.appendChild(frame);
  }
  if (ready) send(event);
  else pending.push(event);
}
