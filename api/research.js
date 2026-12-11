// Vercel Node function. No new package or secret in the browser bundle.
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
  try {
    const upstream = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ secret, payload }), redirect: 'follow', signal: AbortSignal.timeout(35_000) });
    const result = await upstream.json();
    if (upstream.ok && result?.ok === true && typeof result.receiptId === 'string' && result.receiptId) return res.status(200).json({ ok: true, receiptId: result.receiptId });
  } catch { /* Do not log raw responses or secrets. */ }
  return res.status(502).json({ ok: false });
}
