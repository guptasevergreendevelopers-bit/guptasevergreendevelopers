// Cookieless first-party page-view ping. No identifiers are stored in the browser.
let last = '';
export function trackView(path: string) {
  if (typeof window === 'undefined') return;
  if (path.startsWith('/admin') || path === last) return;
  if (navigator.doNotTrack === '1') return;
  try { if (localStorage.getItem('gee-no-track')) return; } catch { /* ignore */ }
  last = path;
  const body = JSON.stringify({ path, ref: document.referrer || '' });
  try {
    fetch('/api/track', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
      keepalive: true,
    }).catch(() => undefined);
  } catch {
    /* ignore */
  }
}
