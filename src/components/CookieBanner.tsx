import { useEffect, useState } from 'react';
import { getConsent, setConsent, loadAnalytics } from '../lib/consent';

export default function CookieBanner() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    const c = getConsent();
    if (c === 'granted') loadAnalytics();
    if (c === null) setShow(true);
  }, []);

  if (!show) return null;

  const choose = (v: 'granted' | 'denied') => {
    setConsent(v);
    setShow(false);
  };

  return (
    <div
      role="region"
      aria-label="Cookie consent"
      className="fixed bottom-20 lg:bottom-4 left-3 right-3 sm:left-4 sm:right-auto sm:max-w-md z-40 bg-[#1C1917] text-white rounded-xl shadow-2xl p-4 text-xs leading-relaxed"
    >
      <p>
        We use analytics cookies (Google Analytics, Ahrefs) to see which pages are useful. They load only if you accept.
      </p>
      <div className="mt-3 flex gap-2">
        <button
          type="button"
          onClick={() => choose('granted')}
          className="px-4 py-2 rounded-lg bg-[#D5BAA6] text-[#1C1917] font-bold"
        >
          Accept
        </button>
        <button
          type="button"
          onClick={() => choose('denied')}
          className="px-4 py-2 rounded-lg border border-white/40 font-bold"
        >
          Decline
        </button>
      </div>
    </div>
  );
}
