import { useId, useState, type ReactNode } from 'react'
import { Icon } from '../components/Icon'
import { Blocks, Rich } from './Blocks'
import { plainText } from './catalog'
import {
  LETTERS,
  correctParts,
  gradeChoice,
  gradeItems,
  gradeSum,
  itemLabels,
  itemWords,
  optionCount,
  sumExpression,
  twoDigits,
  type Mark,
} from './grade'
import { recordAttempt, type Attempt } from './store'
import {
  KIND_CODE,
  KIND_LABEL,
  type BankQuestion,
  type Block,
  type Chapter,
  type ChoiceQuestion,
  type OpenQuestion,
  type SumQuestion,
  type TrueFalseQuestion,
} from './types'

type Report = (correct: boolean) => void

function Verdict({ correct, children, onRetry }: { correct: boolean; children?: ReactNode; onRetry: () => void }) {
  return (
    <div className={`feedback ${correct ? 'feedback-right' : 'feedback-wrong'}`} role="status">
      <p className="feedback-title">{correct ? 'Certo.' : 'Não foi dessa vez.'}</p>
      {children}
      <button type="button" className="bq-retry" onClick={onRetry}>
        <Icon name="refresh" size={16} /> Responder de novo
      </button>
    </div>
  )
}

/* ---------- múltipla escolha ---------- */

function ChoiceAnswer({ q, report, labelledBy }: { q: ChoiceQuestion; report: Report; labelledBy: string }) {
  const [chosen, setChosen] = useState<number | null>(null)
  const [revealed, setRevealed] = useState(false)
  const count = optionCount(q)
  const correct = chosen !== null && gradeChoice(q, chosen)

  const answer = () => {
    if (chosen === null) return
    setRevealed(true)
    report(gradeChoice(q, chosen))
  }

  return (
    <>
      <div className={q.opts ? 'options' : 'bq-letters'} role="radiogroup" aria-labelledby={labelledBy}>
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
              onClick={() => setChosen(i)}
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
      {revealed ? (
        <Verdict
          correct={correct}
          onRetry={() => {
            setChosen(null)
            setRevealed(false)
          }}
        >
          {!correct && <p>O gabarito é a alternativa {LETTERS[q.ans]}.</p>}
        </Verdict>
      ) : (
        <div className="bq-actions">
          <button type="button" className="btn btn-primary" disabled={chosen === null} onClick={answer}>
            Responder
          </button>
          {chosen === null && <span className="bq-hint">Escolha uma alternativa.</span>}
        </div>
      )}
    </>
  )
}

/* ---------- certo ou errado ---------- */

function MarkButtons({
  q,
  value,
  onChange,
  disabled,
  label,
}: {
  q: TrueFalseQuestion
  value: Mark
  onChange: (v: 0 | 1) => void
  disabled: boolean
  label: string
}) {
  const [yes, no] = itemLabels(q)
  const [yesWord, noWord] = itemWords(q)
  return (
    <span className="bq-marks" role="radiogroup" aria-label={label}>
      <button type="button" role="radio" aria-checked={value === 1} aria-label={yesWord} className="bq-mark mono" disabled={disabled} onClick={() => onChange(1)}>
        {yes}
      </button>
      <button type="button" role="radio" aria-checked={value === 0} aria-label={noWord} className="bq-mark mono" disabled={disabled} onClick={() => onChange(0)}>
        {no}
      </button>
    </span>
  )
}

const stripMarker = (text: string) => text.replace(/^\(\s*\)\s*/, '')

function ItemsQuestion({ q, report }: { q: TrueFalseQuestion; report: Report }) {
  const [marks, setMarks] = useState<Mark[]>(() => q.ans.map(() => null))
  const [revealed, setRevealed] = useState(false)
  const [yes, no] = itemLabels(q)
  const result = gradeItems(q, marks)
  const missing = marks.filter((m) => m === null).length
  const setMark = (k: number, v: 0 | 1) => setMarks((prev) => prev.map((m, i) => (i === k ? v : m)))

  const row = (k: number, body: ReactNode) => {
    const ok = marks[k] === q.ans[k]
    return (
      <div className="bq-item" data-state={revealed ? (ok ? 'right' : 'wrong') : undefined}>
        <MarkButtons q={q} value={marks[k]} onChange={(v) => setMark(k, v)} disabled={revealed} label={`Item ${k + 1}`} />
        <div className="bq-item-text">{body}</div>
        {revealed && (
          <span className="bq-item-key mono">
            {ok ? <Icon name="check" size={16} title="Você acertou este item" /> : <Icon name="close" size={16} title="Você errou este item" />}
            {q.ans[k] ? yes : no}
          </span>
        )}
      </div>
    )
  }

  const position = new Map(q.items?.map((blockIndex, k) => [blockIndex, k]))
  const renderItem = (index: number, block: Block) => {
    const k = position.get(index)
    if (k === undefined || !('t' in block)) return null
    return row(
      k,
      <p>
        <Rich text={stripMarker(block.t)} />
      </p>,
    )
  }

  return (
    <>
      <div className="bq-stem">
        <Blocks blocks={q.stem} renderItem={q.items ? renderItem : undefined} />
      </div>
      {!q.items && (
        <div className="bq-item-grid">
          <p className="bq-hint">
            Marque {yes} ou {no} para cada item, na ordem em que aparecem.
          </p>
          {q.ans.map((_, k) => (
            <div key={k}>{row(k, <p className="mono">Item {k + 1}</p>)}</div>
          ))}
        </div>
      )}
      {revealed ? (
        <Verdict
          correct={result.correct}
          onRetry={() => {
            setMarks(q.ans.map(() => null))
            setRevealed(false)
          }}
        >
          <p>
            Você acertou {result.right} de {result.total} itens. Gabarito:{' '}
            <span className="mono">{q.ans.map((v) => (v ? yes : no)).join(' – ')}</span>
          </p>
        </Verdict>
      ) : (
        <div className="bq-actions">
          <button
            type="button"
            className="btn btn-primary"
            disabled={missing > 0}
            onClick={() => {
              setRevealed(true)
              report(result.correct)
            }}
          >
            Responder
          </button>
          {missing > 0 && <span className="bq-hint">{missing === 1 ? 'Falta 1 item.' : `Faltam ${missing} itens.`}</span>}
        </div>
      )}
    </>
  )
}

/* ---------- somatória ---------- */

const stripValue = (text: string) => text.replace(/^\(?\s*\d{1,2}\s*[).\-–]?\s*/, '')

function SumQuestionView({ q, report }: { q: SumQuestion; report: Report }) {
  const [picked, setPicked] = useState<number[]>([])
  const [typed, setTyped] = useState('')
  const [revealed, setRevealed] = useState(false)
  const inputId = useId()
  const hasItems = Boolean(q.vals && q.items)
  const sum = hasItems ? picked.reduce((a, b) => a + b, 0) : Number.parseInt(typed, 10)
  const ready = hasItems ? true : Number.isFinite(sum)
  const correct = ready && gradeSum(q, sum)
  const rightParts = correctParts(q)

  const toggle = (value: number) => setPicked((prev) => (prev.includes(value) ? prev.filter((v) => v !== value) : [...prev, value]))

  const position = new Map(q.items?.map((blockIndex, k) => [blockIndex, k]))
  const renderItem = (index: number, block: Block) => {
    const k = position.get(index)
    if (k === undefined || !q.vals || !('t' in block)) return null
    const value = q.vals[k]
    const on = picked.includes(value)
    const isRight = rightParts.includes(value)
    let state: string | undefined
    if (revealed) state = isRight ? (on ? 'right' : 'missed') : on ? 'wrong' : undefined
    return (
      <button type="button" role="checkbox" aria-checked={on} className="bq-sum-item" data-state={state} disabled={revealed} onClick={() => toggle(value)}>
        <span className="bq-sum-value mono">{twoDigits(value)}</span>
        <span className="bq-item-text">
          <Rich text={stripValue(block.t)} />
        </span>
      </button>
    )
  }

  return (
    <>
      <div className="bq-stem">
        <Blocks blocks={q.stem} renderItem={hasItems ? renderItem : undefined} />
      </div>
      {!revealed && (
        <div className="bq-actions">
          {hasItems ? (
            <p className="bq-sum-total" aria-live="polite">
              Sua soma <span className="mono">{twoDigits(sum)}</span>
            </p>
          ) : (
            <label className="bq-sum-input" htmlFor={inputId}>
              Sua soma
              <input
                id={inputId}
                className="mono"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={3}
                value={typed}
                onChange={(e) => setTyped(e.target.value.replace(/\D/g, ''))}
              />
            </label>
          )}
          <button
            type="button"
            className="btn btn-primary"
            disabled={!ready}
            onClick={() => {
              setRevealed(true)
              report(correct)
            }}
          >
            Responder
          </button>
        </div>
      )}
      {revealed && (
        <Verdict
          correct={correct}
          onRetry={() => {
            setPicked([])
            setTyped('')
            setRevealed(false)
          }}
        >
          <p>
            Sua soma foi <span className="mono">{twoDigits(sum)}</span>. Gabarito: <span className="mono">{sumExpression(q)}</span>
          </p>
        </Verdict>
      )}
    </>
  )
}

/* ---------- discursiva ---------- */

function OpenAnswer({ q, report }: { q: OpenQuestion; report: Report }) {
  const [shown, setShown] = useState(false)
  const [marked, setMarked] = useState<boolean | null>(null)
  if (!shown) {
    return (
      <div className="bq-actions">
        <button type="button" className="btn btn-primary" onClick={() => setShown(true)}>
          <Icon name="eye" size={18} /> Ver resposta
        </button>
        <span className="bq-hint">Resolva no caderno antes de conferir.</span>
      </div>
    )
  }
  return (
    <div className="bq-key">
      <p className="bq-key-title mono">Resposta do gabarito</p>
      <div className="bq-key-body">
        <Blocks blocks={q.ans} />
      </div>
      <div className="bq-self" role="group" aria-label="Como você se saiu?">
        <span>Como você se saiu?</span>
        <button
          type="button"
          className="bq-self-btn is-right"
          aria-pressed={marked === true}
          onClick={() => {
            setMarked(true)
            report(true)
          }}
        >
          <Icon name="check" size={16} /> Acertei
        </button>
        <button
          type="button"
          className="bq-self-btn is-wrong"
          aria-pressed={marked === false}
          onClick={() => {
            setMarked(false)
            report(false)
          }}
        >
          <Icon name="close" size={16} /> Errei
        </button>
      </div>
    </div>
  )
}

/* ---------- cartão ---------- */

const STATUS: Record<'c' | 'e', string> = { c: 'Você acertou', e: 'Você errou' }

export function BankQuestionCard({
  id,
  question: q,
  chapter,
  attempt,
}: {
  id: string
  question: BankQuestion
  chapter: Chapter
  attempt?: Attempt
}) {
  const titleId = useId()
  const report: Report = (correct) => recordAttempt(id, correct)
  const inFigure = q.kind === 'multipla' && !q.opts
  const summary = plainText(q.stem).slice(0, 80)

  return (
    <article className="bq" data-area={chapter.area} data-status={attempt?.o} aria-labelledby={titleId}>
      <header className="bq-head">
        <p id={titleId} className="bq-title">
          <span className="bq-number mono">Nº {String(q.n).padStart(2, '0')}</span>
          <span className="bq-chapter">{chapter.title}</span>
          <span className="visually-hidden">: {summary}</span>
        </p>
        <p className="bq-tags">
          <span className="bq-source mono">{q.src}</span>
          <span className="bq-kind mono">{KIND_LABEL[KIND_CODE[q.kind]]}</span>
          {attempt && (
            <span className="bq-status mono" data-outcome={attempt.o}>
              <Icon name={attempt.o === 'c' ? 'check' : 'close'} size={14} />
              {STATUS[attempt.o]}
            </span>
          )}
        </p>
      </header>

      <div className="bq-body">
        {q.ctx && (
          <aside className="bq-context" aria-label="Texto de apoio">
            <p className="bq-context-title mono">Texto de apoio</p>
            <Blocks blocks={q.ctx} />
          </aside>
        )}

        {q.kind === 'vf' && <ItemsQuestion q={q} report={report} />}
        {q.kind === 'soma' && <SumQuestionView q={q} report={report} />}
        {(q.kind === 'multipla' || q.kind === 'aberta') && (
          <>
            <div className="bq-stem">
              <Blocks blocks={q.stem} />
            </div>
            {inFigure && <p className="bq-hint">As alternativas estão na figura acima. Marque a letra.</p>}
            {q.kind === 'multipla' ? <ChoiceAnswer q={q} report={report} labelledBy={titleId} /> : <OpenAnswer q={q} report={report} />}
          </>
        )}
      </div>

      <footer className="bq-foot mono">
        {q.src} · coletânea UNO, p. {q.p}
      </footer>
    </article>
  )
}
