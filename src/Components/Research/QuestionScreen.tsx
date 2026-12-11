import type { Answer, Answers, MainQuestion } from '../../research/types';
import { blankAnswer } from '../../research/state';
import EddieMoment from './EddieMoment';
import FollowupAccordion from './FollowupAccordion';
import QuestionControls from './QuestionControls';
interface Props { question: MainQuestion; answers: Answers; onChange: (id: string, answer: Answer) => void }
export default function QuestionScreen({ question, answers, onChange }: Props) {
  const a = answers[question.id] ?? blankAnswer();
  return <div className="research-question research-reveal">
    <p className="research-eyebrow">{question.section}</p>
    {question.id === 'eddie-finale' && <><EddieMoment pose="microphone"/><p className="research-finale-title">{question.heading}</p></>}
    {question.id === 'photo-frequency' && <EddieMoment pose="commentary">A little photographic evidence, perhaps?</EddieMoment>}
    {question.id === 'style-science' && <EddieMoment pose="thinking">Now, what would you like to know about yourself?</EddieMoment>}
    <h1 id="research-question-heading" tabIndex={-1}>{question.prompt}</h1>
    {question.hint && <p className="research-hint">{question.hint}</p>}
    {question.id === 'photo-use' && answers['photo-frequency']?.selectedOptionIds.includes('never') && <p className="research-hint">You mentioned you don't take outfit photos. You can select that answer or skip this question.</p>}
    <p className="research-hint">{question.type === 'multi' ? 'Select all that apply. Rank your selections if you like.' : question.type === 'text' ? 'Optional. Take as much space as you like.' : 'Select one answer.'}</p>
    <QuestionControls question={question} answer={a} answers={answers} onChange={value => onChange(question.id, value)} labelledBy="research-question-heading" />
    <FollowupAccordion question={question} answers={answers} onChange={onChange} />
  </div>;
}
