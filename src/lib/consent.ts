// Analytics (Google Analytics, Ahrefs) load only after the visitor accepts.
const KEY = 'gee-analytics-consent';
const GA_ID = 'G-E9ETXRQE7Y';
const AHREFS_KEY = '7dG/vUizahWMFpBC0b6h9A';

export type Consent = 'granted' | 'denied' | null;

export function getConsent(): Consent {
  try {
    const v = localStorage.getItem(KEY);
    return v === 'granted' || v === 'denied' ? v : null;
  } catch {
    return null;
  }
}

export function setConsent(v: 'granted' | 'denied') {
  try {
    localStorage.setItem(KEY, v);
  } catch { /* private mode: choice just lasts this visit */ }
  if (v === 'granted') loadAnalytics();
}

let loaded = false;
export function loadAnalytics() {
  if (loaded) return;
  loaded = true;
  const w = window as unknown as { dataLayer: unknown[]; gtag: (...a: unknown[]) => void };
  w.dataLayer = w.dataLayer || [];
  w.gtag = function () { w.dataLayer.push(arguments); };
  w.gtag('js', new Date());
  w.gtag('config', GA_ID);

  const ga = document.createElement('script');
  ga.async = true;
  ga.src = `https://www.googletagmanager.com/gtag/js?id=${GA_ID}`;
  document.head.appendChild(ga);

  const ah = document.createElement('script');
  ah.async = true;
  ah.src = 'https://analytics.ahrefs.com/analytics.js';
  ah.setAttribute('data-key', AHREFS_KEY);
  document.head.appendChild(ah);
}
