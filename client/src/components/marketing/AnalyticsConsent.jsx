import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { enabled, choice, consent, track } from '../../services/analytics.js';

export default function AnalyticsConsent() {
  const { pathname } = useLocation();
  const [decision, setDecision] = useState(choice);
  const [open, setOpen] = useState(!decision);

  useEffect(() => {
    if (!enabled || decision !== 'allow') return undefined;
    const timer = setTimeout(() => {
      track('page_view');
      if (pathname === '/pricing') track('pricing_view');
    }, 0);
    return () => clearTimeout(timer);
  }, [pathname, decision]);

  function choose(value) {
    consent(value);
    setDecision(choice());
    setOpen(false);
  }

  if (!enabled) return null;
  return (
    <>
      <button type="button" className="underline" onClick={() => setOpen(true)}>Analytics preferences</button>
      {open && (
        <aside aria-label="Analytics preferences" className="fixed inset-x-3 bottom-3 z-50 mx-auto max-w-xl rounded-xl border border-line bg-surface p-5 text-sm text-fg shadow-lg">
          <p>Allow Google Analytics cookies to measure public page visits, sign-ins, registrations and checkout events? You can change this choice in the footer. Browser privacy signals take priority.</p>
          <div className="mt-3 flex gap-4">
            <button type="button" className="rounded-lg border border-line px-4 py-2" onClick={() => choose('deny')}>Decline</button>
            <button type="button" className="rounded-lg border border-line px-4 py-2" onClick={() => choose('allow')}>Allow analytics</button>
          </div>
        </aside>
      )}
    </>
  );
}
