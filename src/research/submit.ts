import type { ResearchPayload } from './types';
// Production builds always submit; local dev stays opt-in via VITE_RESEARCH_SUBMISSION_ENABLED=true.
export const researchEnabled = import.meta.env.PROD || import.meta.env.VITE_RESEARCH_SUBMISSION_ENABLED === 'true';
export async function submitResearch(payload: ResearchPayload): Promise<string> {
  if (!researchEnabled) throw new Error('Research collection is not configured yet. No answers were sent.');
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 45_000);
  try {
  const response = await fetch('/api/research', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload), signal: controller.signal });
  const result: unknown = await response.json().catch(() => null);
  if (response.ok && result && typeof result === 'object' && 'ok' in result && result.ok === true && 'receiptId' in result && typeof result.receiptId === 'string' && result.receiptId) return result.receiptId;
  throw new Error('We could not confirm your response was saved. Your answers are still here. Please try again.');
  } finally { window.clearTimeout(timer); }
}
