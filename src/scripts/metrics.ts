const OFFICIAL_HOST = 'note.echohaoran.top';
const ENDPOINT = '/api/metrics/track';
const ALLOWED = new Set([
  'pageview',
  'copy',
  'search',
  'tool_run',
  'detail_open',
  'book_turn',
  'submit',
  'outbound',
]);

export type MetricType = 'pageview' | 'copy' | 'search' | 'tool_run' | 'detail_open' | 'book_turn' | 'submit' | 'outbound';

const lastSent = new Map<string, number>();
let lastPvPath = '';
let pvBound = false;

function cleanPath(p: string): string {
  return (p || '/').split('?')[0].split('#')[0].slice(0, 200);
}

export function trackMetric(metricType: MetricType | string, targetLabel = '', targetPath?: string): void {
  try {
    if (typeof window === 'undefined' || window.location.hostname.toLowerCase() !== OFFICIAL_HOST) return;
    if (!ALLOWED.has(metricType)) return;
    const path = cleanPath(targetPath || window.location.pathname);
    if (!path.startsWith('/') || path.startsWith('//') || path === '/admin' || path.startsWith('/admin/') || path.startsWith('/api/')) return;

    const now = Date.now();
    const dedupeKey = `${metricType}:${path}:${targetLabel.slice(0, 40)}`;
    const minGap = metricType === 'pageview' ? 0 : metricType === 'search' ? 1500 : 350;
    if (minGap > 0 && now - (lastSent.get(dedupeKey) || 0) < minGap) return;
    lastSent.set(dedupeKey, now);
    if (lastSent.size > 300) lastSent.clear();

    const body = JSON.stringify({
      metric_type: metricType,
      target_path: path,
      target_label: String(targetLabel || '').slice(0, 120),
    });
    void fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
      keepalive: true,
      credentials: 'omit',
    }).catch(() => {});
  } catch {}
}

export function initMetrics(): void {
  if (typeof window === 'undefined' || window.location.hostname.toLowerCase() !== OFFICIAL_HOST) return;
  if (pvBound) return;
  pvBound = true;

  const reportPv = () => {
    const path = cleanPath(window.location.pathname);
    if (path === lastPvPath) return;
    lastPvPath = path;
    trackMetric('pageview', '', path);
  };

  window.addEventListener('echonote:metric', ((ev: CustomEvent<{ metric_type?: string; target_label?: string; target_path?: string }>) => {
    const d = ev.detail || {};
    if (d.metric_type) trackMetric(d.metric_type, d.target_label || '', d.target_path);
  }) as EventListener);

  window.addEventListener('echo-copy-recorded', ((ev: CustomEvent<{ slug?: string }>) => {
    const slug = ev.detail?.slug || '';
    trackMetric('copy', slug ? `slug:${slug}` : '');
  }) as EventListener);

  document.addEventListener('astro:page-load', reportPv);
  reportPv();
}

initMetrics();
