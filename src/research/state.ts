import type { Answer, Answers, Condition, MainQuestion, Option, Question } from './types';

export const blankAnswer = (): Answer => ({ selectedOptionIds: [], rankedOptionIds: [], text: '', otherText: '', status: 'draft' });
export function applies(rule: Condition | undefined, answers: Answers): boolean {
  if (!rule || rule.op === 'always') return true;
  if (rule.op === 'all') return rule.rules.every(r => applies(r, answers));
  const a = answers[rule.questionId];
  const selected = a?.status === 'skipped' ? [] : a?.selectedOptionIds ?? [];
  if (rule.op === 'any') return selected.some(id => rule.ids.includes(id));
  if (rule.op === 'someExcept') return selected.some(id => !rule.ids.includes(id));
  if (rule.op === 'answeredWithout') return selected.length > 0 && selected.every(id => !rule.ids.includes(id));
  return selected.every(id => !rule.ids.includes(id));
}
export const visibleOptions = (q: Question, answers: Answers): Option[] => q.options.filter(o => applies(o.showWhen, answers));
export const visibleFollowups = (q: MainQuestion, answers: Answers): Question[] => q.followups.filter(f => applies(f.showWhen, answers));
export const hasAnswer = (a?: Answer): boolean => !!a && a.status !== 'skipped' && (a.selectedOptionIds.length > 0 || !!a.text.trim());
export const rankableIds = (q: Question, a: Answer): string[] => a.selectedOptionIds.filter(id => !q.options.find(o => o.id === id)?.exclusive);
export function toggleOption(q: Question, a: Answer, option: Option): Answer {
  let ids: string[];
  if (q.type === 'single') ids = [option.id];
  else if (a.selectedOptionIds.includes(option.id)) ids = a.selectedOptionIds.filter(id => id !== option.id);
  else if (option.exclusive) ids = [option.id];
  else ids = [...a.selectedOptionIds.filter(id => !q.options.find(o => o.id === id)?.exclusive), option.id];
  return { ...a, status: 'draft', selectedOptionIds: ids, rankedOptionIds: ids.length > 1 ? a.rankedOptionIds.filter(id => ids.includes(id)) : [], otherText: ids.includes('other') ? a.otherText : '' };
}
export function toggleRank(q: Question, a: Answer, id: string): Answer {
  const candidates = rankableIds(q, a);
  if (!q.rankable || candidates.length < 2 || !candidates.includes(id)) return a;
  return { ...a, status: 'draft', rankedOptionIds: a.rankedOptionIds.includes(id) ? a.rankedOptionIds.filter(x => x !== id) : [...a.rankedOptionIds, id] };
}
export function moveRank(a: Answer, index: number, delta: number): Answer {
  const to = index + delta;
  if (index < 0 || to < 0 || index >= a.rankedOptionIds.length || to >= a.rankedOptionIds.length) return a;
  const ids = [...a.rankedOptionIds]; [ids[index], ids[to]] = [ids[to], ids[index]];
  return { ...a, status: 'draft', rankedOptionIds: ids };
}
export function summarize(q: Question, a: Answer): string {
  if (a.status === 'skipped') return 'Skipped';
  if (q.type === 'text') return a.text.trim();
  return a.selectedOptionIds.map(id => {
    const label = q.options.find(o => o.id === id)?.label ?? id;
    return id === 'other' && a.otherText.trim() ? `${label}: ${a.otherText.trim()}` : label;
  }).join(', ');
}
// Walk in dependency order. All rules reference an earlier question or earlier sibling.
// A hidden branch loses its value AND completion state, not just its displayed summary.
export function prune(questions: MainQuestion[], answers: Answers): Answers {
  const next: Answers = {};
  for (const main of questions) {
    for (const q of [main, ...main.followups]) {
      if (q !== main && !hasAnswer(next[main.id])) continue;
      if (!applies(q.showWhen, next)) continue;
      const a = answers[q.id];
      if (!a) continue;
      if (a.status === 'skipped') { next[q.id] = { ...blankAnswer(), status: 'skipped' }; continue; }
      if (q.type === 'text') { next[q.id] = { ...a, selectedOptionIds: [], rankedOptionIds: [], otherText: '' }; continue; }
      const allowed = visibleOptions(q, next);
      let ids = [...new Set(a.selectedOptionIds)].filter(id => allowed.some(o => o.id === id));
      const exclusive = ids.find(id => allowed.some(o => o.id === id && o.exclusive));
      if (exclusive) ids = [exclusive];
      if (q.type === 'single') ids = ids.slice(0, 1);
      if (!ids.length) continue;
      const ranks = q.rankable && ids.length > 1 ? [...new Set(a.rankedOptionIds)].filter(id => ids.includes(id)) : [];
      next[q.id] = { ...a, selectedOptionIds: ids, rankedOptionIds: ranks, text: '', otherText: ids.includes('other') ? a.otherText : '' };
    }
  }
  return next;
}
// The questionnaire allows optional drafts: an entered value is included, but a missing answer is not invented.
export function submissionAnswers(questions: MainQuestion[], answers: Answers): Answers {
  return Object.fromEntries(Object.entries(prune(questions, answers)).filter(([,a]) => a.status === 'skipped' || hasAnswer(a)).map(([id,a]) => [id, { ...a, text: a.text.trim(), otherText: a.otherText.trim(), status: a.status === 'skipped' ? 'skipped' : 'done' }]));
}
