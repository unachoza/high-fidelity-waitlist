import { useState } from 'react';
import type { Answer, Question } from '../../research/types';
import { moveRank, rankableIds, toggleRank } from '../../research/state';
interface Props { question: Question; answer: Answer; onChange: (answer: Answer) => void }
export default function RankSelected({ question, answer, onChange }: Props) {
  const [expanded, setExpanded] = useState(false);
  const ids = rankableIds(question, answer);
  if (!question.rankable || ids.length < 2) return null;
  const order = [...answer.rankedOptionIds, ...ids.filter(id => !answer.rankedOptionIds.includes(id))];
  const label = (id: string) => question.options.find(o => o.id === id)?.label ?? id;
  return <section className="research-rank" aria-label="Optional ranking">
    <button className="research-disclosure" type="button" aria-expanded={expanded} aria-controls={`${question.id}-ranking`} onClick={() => setExpanded(v => !v)}>
      <span><strong>Rank my choices</strong><small>{answer.rankedOptionIds.length ? `${answer.rankedOptionIds.length} of ${ids.length} ranked` : 'Optional · Which matters most?'}</small></span><span aria-hidden="true">{expanded ? '−' : '+'}</span>
    </button>
    {expanded && <div id={`${question.id}-ranking`} className="research-reveal">
      <p className="research-hint">{question.rankingPrompt ?? 'Tap your choices in order of importance.'} Tap again to remove a rank. You can leave any choice unranked.</p>
      <div className="survey__options">
        {order.map(id => { const index = answer.rankedOptionIds.indexOf(id); return <div key={id} className="research-rank__row">
          <button type="button" aria-pressed={index >= 0} aria-label={`${label(id)}${index >= 0 ? `, rank ${index + 1}; remove rank` : ', add rank'}`} className={`survey__option survey__option--rank ${index >= 0 ? 'survey__option--ranked' : ''}`} onClick={() => onChange(toggleRank(question, answer, id))}>
            <span className="survey__rank-badge" aria-hidden="true">{index >= 0 ? index + 1 : '–'}</span><span>{label(id)}</span>
          </button>
          {index >= 0 && <div className="research-rank__arrows">
            <button type="button" aria-label={`Move ${label(id)} up`} disabled={index === 0} onClick={() => onChange(moveRank(answer, index, -1))}>↑</button>
            <button type="button" aria-label={`Move ${label(id)} down`} disabled={index === answer.rankedOptionIds.length - 1} onClick={() => onChange(moveRank(answer, index, 1))}>↓</button>
          </div>}
        </div>; })}
      </div>
      <p className="research-hint" aria-live="polite">{answer.rankedOptionIds.length} of {ids.length} ranked</p>
      <div className="research-actions"><button type="button" className="research-link" onClick={() => onChange({ ...answer, rankedOptionIds: [], status: 'draft' })}>Reset ranking</button><button type="button" className="research-secondary" onClick={() => setExpanded(false)}>Done ranking</button></div>
    </div>}
  </section>;
}
