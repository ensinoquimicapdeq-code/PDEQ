import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ExamSheet } from '../components/ExamSheet'
import { Icon } from '../components/Icon'
import { QuestionCard } from '../components/QuestionCard'
import { PageHeader } from '../components/ui'
import { AREAS, QUESTIONS, QUESTION_BY_ID, TOPICS, type AreaId } from '../content'
import { addExam, type ExamRecord } from '../domain/progress'
import { buildExam, type PreparedQuestion } from '../domain/quiz'
import { nowISO, useProgress } from '../services/progress-store'

const SIZES = [10, 20, 30]
const MINUTES_PER_QUESTION = 2

interface Running {
  items: PreparedQuestion[]
  answers: Array<number | null>
  startedAt: number
  areas: AreaId[]
  deadline: number | null
}

interface Printing {
  items: PreparedQuestion[]
  areas: AreaId[]
  count: number
}

export default function ExamPage() {
  const [running, setRunning] = useState<Running | null>(null)
  const [printing, setPrinting] = useState<Printing | null>(null)
  if (running) return <ExamRun state={running} setState={setRunning} />
  if (printing) {
    return (
      <ExamSheet
        items={printing.items}
        areas={printing.areas}
        minutes={printing.items.length * MINUTES_PER_QUESTION}
        onReshuffle={() =>
          setPrinting({
            ...printing,
            items: buildExam({ areas: printing.areas, count: printing.count }, TOPICS, QUESTIONS),
          })
        }
        onBack={() => setPrinting(null)}
      />
    )
  }
  return (
    <ExamSetup
      onStart={setRunning}
      onPrint={(areas, count) => setPrinting({ areas, count, items: buildExam({ areas, count }, TOPICS, QUESTIONS) })}
    />
  )
}

function available(areas: AreaId[]) {
  const topicIds = new Set(TOPICS.filter((t) => areas.includes(t.area)).map((t) => t.id))
  return QUESTIONS.filter((q) => topicIds.has(q.topic)).length
}

function ExamSetup({
  onStart,
  onPrint,
}: {
  onStart: (r: Running) => void
  onPrint: (areas: AreaId[], count: number) => void
}) {
  const [areas, setAreas] = useState<AreaId[]>(AREAS.map((a) => a.id))
  const [size, setSize] = useState(10)
  const [timed, setTimed] = useState(true)
  const max = available(areas)
  const count = Math.min(size, max)

  const toggle = (id: AreaId) => setAreas((a) => (a.includes(id) ? a.filter((x) => x !== id) : [...a, id]))

  const start = () => {
    const items = buildExam({ areas, count }, TOPICS, QUESTIONS)
    const now = Date.now()
    onStart({
      items,
      answers: items.map(() => null),
      startedAt: now,
      areas,
      deadline: timed ? now + items.length * MINUTES_PER_QUESTION * 60_000 : null,
    })
  }

  return (
    <div className="page">
      <PageHeader
        eyebrow="Simulado"
        title="Monte sua prova"
        lead="As questões são sorteadas entre os temas das áreas escolhidas. A correção aparece só no fim, como numa prova de verdade."
      />
      <div className="setup">
        <fieldset className="setup-group">
          <legend>Áreas</legend>
          <div className="filter">
            {AREAS.map((a) => (
              <button
                key={a.id}
                type="button"
                className="chip"
                data-area={a.id}
                aria-pressed={areas.includes(a.id)}
                onClick={() => toggle(a.id)}
              >
                {a.name}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset className="setup-group">
          <legend>Quantidade de questões</legend>
          <div className="filter">
            {SIZES.map((n) => (
              <button key={n} type="button" className="chip" aria-pressed={size === n} onClick={() => setSize(n)}>
                {n}
              </button>
            ))}
          </div>
          {areas.length > 0 && max < size && (
            <p className="setup-note">
              Essas áreas têm {max} questões. O simulado terá {max}.
            </p>
          )}
        </fieldset>

        <fieldset className="setup-group">
          <legend>Tempo</legend>
          <label className="switch">
            <input type="checkbox" checked={timed} onChange={(e) => setTimed(e.target.checked)} />
            <span>
              Cronometrar ({count * MINUTES_PER_QUESTION} minutos, {MINUTES_PER_QUESTION} por questão)
            </span>
          </label>
        </fieldset>

        <div className="setup-go">
          <div className="setup-buttons">
            <button type="button" className="btn btn-primary" disabled={areas.length === 0} onClick={start}>
              <Icon name="play" size={18} /> Começar simulado com {count} questões
            </button>
            <button
              type="button"
              className="btn btn-ghost"
              disabled={areas.length === 0}
              onClick={() => onPrint(areas, count)}
            >
              <Icon name="print" size={18} /> Gerar prova para imprimir
            </button>
          </div>
          {areas.length === 0 && <p className="setup-note">Escolha ao menos uma área.</p>}
        </div>
      </div>
    </div>
  )
}

function formatClock(ms: number) {
  const s = Math.max(0, Math.round(ms / 1000))
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
}

function ExamRun({ state, setState }: { state: Running; setState: (r: Running | null) => void }) {
  const [, update] = useProgress()
  const navigate = useNavigate()
  const [index, setIndex] = useState(0)
  const [now, setNow] = useState(() => Date.now())
  const [confirming, setConfirming] = useState(false)
  const { items, answers } = state
  const blanks = answers.filter((a) => a === null).length
  const remaining = state.deadline ? state.deadline - now : null

  const finish = () => {
    const record: ExamRecord = {
      id: `s${Date.now().toString(36)}`,
      at: nowISO(),
      areas: state.areas,
      durationSec: Math.round((Date.now() - state.startedAt) / 1000),
      items: items.map((p, i) => ({
        questionId: p.question.id,
        chosen: answers[i] === null ? null : p.order[answers[i]!],
      })),
    }
    update((p) => addExam(p, record, QUESTION_BY_ID, record.at))
    setState(null)
    navigate(`/simulado/${record.id}`)
  }

  useEffect(() => {
    if (!state.deadline) return
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [state.deadline])

  // Entrega automática quando o cronômetro zera.
  const timeUp = remaining !== null && remaining <= 0
  const finishRef = useRef(finish)
  useEffect(() => {
    finishRef.current = finish
  })
  useEffect(() => {
    if (timeUp) finishRef.current()
  }, [timeUp])

  useEffect(() => {
    // Avisa antes de sair da página no meio da prova.
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [])

  const choose = (displayed: number) =>
    setState({ ...state, answers: answers.map((a, i) => (i === index ? displayed : a)) })

  return (
    <div className="page exam">
      <div className="exam-bar">
        <span className="mono exam-count">
          Questão {index + 1} de {items.length}
        </span>
        {remaining !== null && (
          <span className={`mono exam-clock ${remaining < 60_000 ? 'is-low' : ''}`} aria-live="off">
            <Icon name="clock" size={18} /> {formatClock(remaining)}
          </span>
        )}
      </div>

      <nav className="exam-map" aria-label="Ir para a questão">
        {items.map((p, i) => (
          <button
            key={p.question.id}
            type="button"
            className={`exam-map-item mono ${answers[i] !== null ? 'is-done' : ''}`}
            aria-current={i === index ? 'step' : undefined}
            aria-label={`Questão ${i + 1}${answers[i] !== null ? ', respondida' : ''}`}
            onClick={() => setIndex(i)}
          >
            {i + 1}
          </button>
        ))}
      </nav>

      <QuestionCard
        key={items[index].question.id}
        prepared={items[index]}
        chosen={answers[index]}
        revealed={false}
        onChoose={choose}
      />

      <div className="action-bar">
        <button type="button" className="btn btn-ghost" disabled={index === 0} onClick={() => setIndex(index - 1)}>
          <Icon name="arrowLeft" size={18} /> Anterior
        </button>
        {index + 1 < items.length ? (
          <button type="button" className="btn btn-primary" onClick={() => setIndex(index + 1)}>
            Próxima <Icon name="arrowRight" size={18} />
          </button>
        ) : (
          <button type="button" className="btn btn-primary" onClick={() => (blanks ? setConfirming(true) : finish())}>
            Entregar simulado
          </button>
        )}
      </div>

      {index + 1 < items.length && (
        <button
          type="button"
          className="btn-text exam-finish"
          onClick={() => (blanks ? setConfirming(true) : finish())}
        >
          Entregar agora
        </button>
      )}

      {confirming && (
        <div className="dialog-backdrop" role="presentation" onClick={() => setConfirming(false)}>
          <div
            className="dialog"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="confirm-title"
            onClick={(e) => e.stopPropagation()}
          >
            <p id="confirm-title" className="dialog-title">
              {blanks === 1 ? '1 questão está em branco.' : `${blanks} questões estão em branco.`}
            </p>
            <p>Questões em branco contam como erro. Quer entregar assim mesmo?</p>
            <div className="dialog-actions">
              <button type="button" className="btn btn-ghost" autoFocus onClick={() => setConfirming(false)}>
                Continuar respondendo
              </button>
              <button type="button" className="btn btn-primary" onClick={finish}>
                Entregar simulado
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
