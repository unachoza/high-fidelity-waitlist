import { useEffect, useRef, useState } from 'react';
import type { Answer, Answers, MainQuestion } from '../../research/types';
import { blankAnswer, hasAnswer, summarize, visibleFollowups } from '../../research/state';
import QuestionControls from './QuestionControls';
import { newlyRevealed, reserveScrollRoom, scrollElementToTop } from '../../research/scroll';
interface Props { question: MainQuestion; answers: Answers; onChange: (id: string, answer: Answer) => void }
export default function FollowupAccordion({ question, answers, onChange }: Props) {
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [more, setMore] = useState(false);
  const headings = useRef(new Map<string, HTMLHeadingElement>());
  const sectionRef = useRef<HTMLElement>(null);
  const moveFocus = useRef(false);
  const [announcement, setAnnouncement] = useState('');
  const seen = useRef<{ question: string; ids: string[] }>({ question: question.id, ids: [] });
  const expandedByUser = useRef(false);
  const parent = answers[question.id];
  const relevant = hasAnswer(parent) ? visibleFollowups(question, answers) : [];
  // Keep previously answered/visited extras accessible on Back even if More is collapsed.
  const rows = relevant.filter((q, i) => i < 2 || more || !!answers[q.id] || openKey === q.id);
  const active = rows.find(q => q.id === openKey) ?? rows.find(q => !['done', 'skipped'].includes(answers[q.id]?.status ?? 'draft'));
  const activeId = active?.id;
  useEffect(() => {
    if (!moveFocus.current) return;
    moveFocus.current = false;
    const target = activeId ? headings.current.get(activeId) : sectionRef.current;
    if (!target) return;
    target.focus({ preventScroll: true });
    const rect = target.getBoundingClientRect();
    if (rect.top < 80 || rect.bottom > window.innerHeight - 110) target.scrollIntoView({ block: 'nearest', behavior: 'instant' });
  }, [activeId, announcement]);
  // Scroll only when follow-ups newly appear (not on every selection or rerender, and not when
  // returning to a question that already shows them). Focus is left where the user is.
  const visibleKey = rows.map(q => q.id).join('|');
  const initialRender = useRef(true);
  useEffect(() => {
    const ids = visibleKey ? visibleKey.split('|') : [];
    const prev = seen.current.question === question.id ? seen.current.ids : ids;
    seen.current = { question: question.id, ids };
    const skip = initialRender.current || expandedByUser.current;
    initialRender.current = false;
    expandedByUser.current = false;
    if (skip) return;
    const [first] = newlyRevealed(prev, ids);
    if (!first) return;
    const target = prev.length === 0 ? sectionRef.current : headings.current.get(first)?.closest('.research-followup');
    if (!target) return;
    const page = target.closest<HTMLElement>('.research-page');
    if (page) reserveScrollRoom(target, page); // lets the heading reach the top even at the end of the page
    scrollElementToTop(target, 'smooth');
  }, [visibleKey, question.id]);
  if (!relevant.length) return null;
  const close = (id: string, answer: Answer) => {
    moveFocus.current = true;
    onChange(id, answer);
    setOpenKey(null);
    setAnnouncement(answer.status === 'skipped' ? 'Follow-up skipped.' : 'Follow-up answered.');
  };
  return <section className="research-followups" ref={sectionRef} tabIndex={-1} aria-label="Optional follow-up questions">
    <p className="research-eyebrow">A little more about that…</p>
    <p className="research-hint">Optional. Answer what feels relevant.</p>
    {rows.map(q => { const a = answers[q.id] ?? blankAnswer(); const open = q.id === activeId; const done = a.status === 'done' && hasAnswer(a); const skipped = a.status === 'skipped'; return <section className="research-followup" key={q.id}>
      <div className="research-followup__header">
        <span className="research-marker" aria-hidden="true">{done ? '✓' : skipped ? '–' : '·'}</span>
        <div className="research-followup__heading"><h3 id={`${q.id}-prompt`} tabIndex={-1} ref={el => { if (el) headings.current.set(q.id, el); else headings.current.delete(q.id); }}>{q.prompt}</h3>
          {!open && (done || skipped) && <p className="research-summary">{summarize(q, a)}{a.rankedOptionIds.length ? ` · ${a.rankedOptionIds.length} ranked` : ''}</p>}
        </div>
        {!open && <button type="button" className="research-link" aria-expanded={false} aria-label={`${done ? 'Change' : 'Answer'}: ${q.prompt}`} onClick={() => { moveFocus.current = true; setOpenKey(q.id); setAnnouncement(`Editing ${q.prompt}`); }}>{done ? 'Change' : 'Answer'}</button>}
      </div>
      {open && <div className="research-reveal research-followup__body">
        {q.type === 'multi' && <p className="research-hint">Select all that apply, then optionally rank your choices.</p>}
        <QuestionControls question={q} answer={a} answers={answers} labelledBy={`${q.id}-prompt`} compact onChange={value => { setOpenKey(q.id); onChange(q.id, value); }} onSinglePick={value => close(q.id, { ...value, status: 'done' })} />
        <div className="research-actions"><button className="research-link" type="button" onClick={() => close(q.id, { ...blankAnswer(), status: 'skipped' })}>Skip for now</button><button type="button" className="research-secondary" disabled={!hasAnswer(a)} onClick={() => close(q.id, { ...a, status: 'done' })}>Done</button></div>
      </div>}
    </section>; })}
    {relevant.length > rows.length && <button type="button" className="research-link" onClick={() => { expandedByUser.current = true; setMore(true); }}>More optional questions ({relevant.length - rows.length})</button>}
    <span className="research-sr-only" role="status">{announcement}</span>
  </section>;
}
