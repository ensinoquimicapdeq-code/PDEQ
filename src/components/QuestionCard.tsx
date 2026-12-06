import { displayedOptions, isCorrect, type PreparedQuestion } from '../domain/quiz'
import { Icon } from './Icon'

const LETTERS = 'ABCDE'
const DIFFICULTY = ['', 'Básica', 'Intermediária', 'Desafio']

interface Props {
  prepared: PreparedQuestion
  /** Alternativa escolhida, na ordem exibida */
  chosen: number | null
  /** Mostra a correção e a explicação */
  revealed: boolean
  onChoose?: (displayedIndex: number) => void
  heading?: string
}

export function QuestionCard({ prepared, chosen, revealed, onChoose, heading }: Props) {
  const options = displayedOptions(prepared)
  const q = prepared.question
  const gotIt = chosen !== null && isCorrect(prepared, chosen)

  return (
    <article className="question" aria-labelledby={`q-${q.id}`}>
      <div className="question-meta mono">
        {heading && <span>{heading}</span>}
        <span>{DIFFICULTY[q.difficulty]}</span>
      </div>
      <p id={`q-${q.id}`} className="question-prompt">
        {q.prompt}
      </p>
      <div className="options" role="radiogroup" aria-labelledby={`q-${q.id}`}>
        {options.map((text, i) => {
          const right = isCorrect(prepared, i)
          let state = ''
          if (revealed && right) state = 'is-right'
          else if (revealed && chosen === i) state = 'is-wrong'
          else if (chosen === i) state = 'is-chosen'
          return (
            <button
              key={i}
              type="button"
              role="radio"
              aria-checked={chosen === i}
              className={`option ${state}`}
              disabled={revealed}
              onClick={() => onChoose?.(i)}
            >
              <span className="option-letter mono" aria-hidden="true">
                {LETTERS[i]}
              </span>
              <span className="option-text">{text}</span>
              {revealed && right && <Icon name="check" size={20} title="Alternativa correta" />}
              {revealed && !right && chosen === i && <Icon name="close" size={20} title="Sua resposta" />}
            </button>
          )
        })}
      </div>
      {revealed && (
        <div className={`feedback ${gotIt ? 'feedback-right' : 'feedback-wrong'}`} role="status">
          <p className="feedback-title">
            {chosen === null ? 'Em branco.' : gotIt ? 'Certo.' : 'Não foi dessa vez.'}{' '}
            {!gotIt && <>A resposta é a {LETTERS[prepared.order.indexOf(q.answer)]}.</>}
          </p>
          <p>{q.explanation}</p>
        </div>
      )}
    </article>
  )
}
