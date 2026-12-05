// Config comes from the URL fragment so secrets never reach the server logs:
//   #key=<HUB_KEY>&api=<Apps Script web app URL>
export function parseHash(hash) {
  const q = new URLSearchParams((hash || '').replace(/^#/, ''));
  return { key: q.get('key') || '', api: q.get('api') || '' };
}
export function parseQuery(search) {
  const q = new URLSearchParams(search || '');
  return { date: q.get('date') || '', time: q.get('time') || '', page: q.get('page') || '', debug: q.get('debug') || '' };
}
export async function getJSON(url, { timeout = 10_000, signal } = {}) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), timeout);
  try {
    const r = await fetch(url, { signal: signal || ctl.signal, cache: 'no-store' });
    if (!r.ok) { const e = new Error('HTTP ' + r.status); e.status = r.status; throw e; }
    return await r.json();
  } finally { clearTimeout(t); }
}
export function hubUrl(cfg, page, extra = {}) {
  const u = new URL(cfg.api); u.searchParams.set('key', cfg.key); u.searchParams.set('page', page);
  for (const [k, v] of Object.entries(extra)) u.searchParams.set(k, v);
  return u.toString();
}
