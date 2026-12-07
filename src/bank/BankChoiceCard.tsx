import { useId } from 'react'
import { Icon } from '../components/Icon'
import { Blocks, Rich } from './Blocks'
import { LETTERS, optionCount } from './grade'
import type { ChoiceQuestion } from './types'

interface Props {
  q: ChoiceQuestion
  /** "Questão 3 · Termoquímica" */
  heading: string
  /** Alternativa marcada (índice original: o banco não embaralha) */
  chosen: number | null
  /** Mostra o gabarito */
  revealed: boolean
  onChoose?: (index: number) => void
}

/**
 * Questão de múltipla escolha do banco no simulado: marca sem ver o gabarito,
 * que só aparece na correção. Usa o mesmo visual das questões do PDEQ.
 */
export function BankChoiceCard({ q, heading, chosen, revealed, onChoose }: Props) {
  const titleId = useId()
  const count = optionCount(q)
  const gotIt = chosen === q.ans

  return (
    <article className="question bq-exam" aria-labelledby={titleId}>
      <div className="question-meta mono">
        <span id={titleId}>{heading}</span>
        <span>{q.src}</span>
      </div>
      {q.ctx && (
        <aside className="bq-context" aria-label="Texto de apoio">
          <p className="bq-context-title mono">Texto de apoio</p>
          <Blocks blocks={q.ctx} />
        </aside>
      )}
      <div className="bq-stem">
        <Blocks blocks={q.stem} />
      </div>
      <div className={q.opts ? 'options' : 'bq-letters'} role="radiogroup" aria-labelledby={titleId}>
        {Array.from({ length: count }, (_, i) => {
          const right = i === q.ans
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
              aria-label={q.opts ? undefined : `Alternativa ${LETTERS[i]}`}
              className={`option ${state}`}
              disabled={revealed}
              onClick={() => onChoose?.(i)}
            >
              <span className="option-letter mono" aria-hidden="true">
                {LETTERS[i]}
              </span>
              {q.opts && (
                <span className="option-text">
                  <Rich text={q.opts[i]} />
                </span>
              )}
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
            {!gotIt && <>O gabarito é a {LETTERS[q.ans]}.</>}
          </p>
          <p>Questão de vestibular ({q.src}). O gabarito é o da coletânea; esta questão não tem resolução comentada.</p>
        </div>
      )}
    </article>
  )
}
