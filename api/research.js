// Vercel Node function. No new package or secret in the browser bundle.
// Best-effort per-instance limiter: generous so shared campus Wi-Fi is not blocked; the hard caps live in Apps Script.
const WINDOW_MS = 10 * 60_000;
const MAX_PER_WINDOW = 30;
const hits = new Map();
function limited(ip) {
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter(t => now - t < WINDOW_MS);
  if (recent.length >= MAX_PER_WINDOW) { hits.set(ip, recent); return true; }
  hits.set(ip, [...recent, now]);
  if (hits.size > 5000) for (const [k, v] of hits) if (!v.some(t => now - t < WINDOW_MS)) hits.delete(k);
  return false;
}
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ ok: false });
  const endpoint = process.env.NTW_RESEARCH_SCRIPT_URL;
  const secret = process.env.NTW_RESEARCH_SCRIPT_SECRET;
  if (!endpoint || !secret || !/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(endpoint)) return res.status(503).json({ ok: false });
  // Cross-origin form posts are rejected. No browser CORS permission is granted.
  if (req.headers.origin) {
    try { if (new URL(req.headers.origin).host !== req.headers.host) return res.status(403).json({ ok: false }); }
    catch { return res.status(403).json({ ok: false }); }
  }
  if (!String(req.headers['content-type']).startsWith('application/json')) return res.status(415).json({ ok: false });
  let payload;
  try { payload = typeof req.body === 'string' ? JSON.parse(req.body) : req.body; } catch { return res.status(400).json({ ok: false }); }
  if (!payload || typeof payload !== 'object' || Array.isArray(payload) || JSON.stringify(payload).length > 80_000 || typeof payload.submissionId !== 'string' || !/^[a-f0-9-]{36}$/i.test(payload.submissionId)) return res.status(400).json({ ok: false });
  // Honeypot: people never see this field. Bots that fill it get a generic refusal; nothing is forwarded.
  if (typeof payload.website === 'string' && payload.website.trim() !== '') return res.status(400).json({ ok: false });
  const { website: _website, ...clean } = payload;
  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
  if (limited(ip)) return res.status(429).json({ ok: false });
  try {
    const upstream = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ secret, payload: clean }), redirect: 'follow', signal: AbortSignal.timeout(35_000) });
    const result = await upstream.json();
    if (result?.reason === 'limit') return res.status(429).json({ ok: false });
    if (upstream.ok && result?.ok === true && typeof result.receiptId === 'string' && result.receiptId) return res.status(200).json({ ok: true, receiptId: result.receiptId });
  } catch { /* Do not log raw responses or secrets. */ }
  return res.status(502).json({ ok: false });
}
