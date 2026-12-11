import type { Answer, Answers, Question } from '../../research/types';
import { toggleOption, visibleOptions } from '../../research/state';
import AnswerCard from './AnswerCard';
import RankSelected from './RankSelected';
interface Props { question: Question; answer: Answer; answers: Answers; onChange: (answer: Answer) => void; onSinglePick?: (answer: Answer) => void; labelledBy: string; compact?: boolean }
export default function QuestionControls({ question, answer, answers, onChange, onSinglePick, labelledBy, compact = false }: Props) {
  if (question.type === 'text') return <textarea className="research-textarea" aria-labelledby={labelledBy} rows={compact ? 4 : 6} maxLength={8000} value={answer.text} placeholder={compact ? 'Tell us a little more…' : 'Go on, tell us everything…'} onChange={e => onChange({ ...answer, text: e.target.value, status: 'draft' })} />;
  const options = visibleOptions(question, answers);
  const illustrated = options.some(o => o.image);
  return <>
    <fieldset className="research-fieldset" aria-labelledby={labelledBy}>
      <div className={`research-options ${illustrated && !compact ? 'research-options--grid' : ''} ${question.id === 'wardrobe-size' ? 'research-options--scale' : ''}`}>
        {options.map(option => <AnswerCard key={option.id} option={option} name={`research-${question.id}`} multiple={question.type === 'multi'} checked={answer.selectedOptionIds.includes(option.id)} onPick={() => {
          const next = toggleOption(question, answer, option);
          if (question.type === 'single' && option.id !== 'other' && onSinglePick) onSinglePick(next); else onChange(next);
        }} />)}
      </div>
      {answer.selectedOptionIds.includes('other') && <label className="research-other">Other details (optional)<input type="text" maxLength={500} value={answer.otherText} onChange={e => onChange({ ...answer, otherText: e.target.value, status: 'draft' })} /></label>}
    </fieldset>
    {question.type === 'multi' && <RankSelected question={question} answer={answer} onChange={onChange} />}
  </>;
}
