import type { Option } from '../../research/types';
interface Props { option: Option; name: string; multiple: boolean; checked: boolean; onPick: () => void }
// Reuse native labeled inputs and the existing survey option pattern. Art is decorative.
export default function AnswerCard({ option, name, multiple, checked, onPick }: Props) {
  return <label className={`research-card ${checked ? 'research-card--checked' : ''} ${option.image ? 'research-card--art' : ''}`}>
    {option.image && <img className="research-card__art" src={option.image} alt="" decoding="async" loading="lazy" onError={e => { e.currentTarget.hidden = true; }} />}
    <span className="research-card__caption">
      <input type={multiple ? 'checkbox' : 'radio'} name={name} value={option.id} checked={checked} onChange={onPick} />
      <span><span className="research-card__label">{option.label}</span>{option.description && <span className="research-card__description">{option.description}</span>}</span>
    </span>
  </label>;
}
