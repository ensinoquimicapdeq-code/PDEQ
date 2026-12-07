import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { BankChoiceCard } from '../bank/BankChoiceCard'
import { CHAPTERS, CHAPTER_BY_ID, INDEX, loadChapters } from '../bank/catalog'
import { recordAttempt } from '../bank/store'
import type { ChoiceQuestion } from '../bank/types'
import { ExamSheet } from '../components/ExamSheet'
import { Icon } from '../components/Icon'
import { QuestionCard } from '../components/QuestionCard'
import { PageHeader } from '../components/ui'
import { AREAS, QUESTIONS, QUESTION_BY_ID, TOPICS, type AreaId } from '../content'
import {
  buildMixedExam,
  correctDisplayed,
  examMinutes,
  MINUTES,
  SOURCE_LABEL,
  toOriginal,
  type BankEntry,
  type ExamItemQ,
  type ExamSource,
} from '../domain/exam'
import { addExam, type ExamRecord } from '../domain/progress'
import { nowISO, useProgress } from '../services/progress-store'

const SIZES = [10, 20, 30, 45]

interface Setup {
  areas: AreaId[]
  count: number
  source: ExamSource
}

interface Running {
  items: ExamItemQ[]
  /** Alternativa marcada, na ordem exibida */
  answers: Array<number | null>
  startedAt: number
  setup: Setup
  deadline: number | null
}

/** Questões de múltipla escolha do banco nas áreas escolhidas (carrega os assuntos sob demanda). */
async function bankEntries(areas: AreaId[]): Promise<BankEntry[]> {
  const chapters = CHAPTERS.filter((c) => areas.includes(c.area))
  const loaded = await loadChapters(chapters.map((c) => c.id))
  const out: BankEntry[] = []
  for (const [id, q] of loaded) {
    if (q.kind !== 'multipla') continue
    out.push({ id, chapter: CHAPTER_BY_ID[id.split(':')[0]], q: q as ChoiceQuestion })
  }
  return out
}

async function draw(setup: Setup): Promise<ExamItemQ[]> {
  const bank = setup.source === 'pdeq' ? [] : await bankEntries(setup.areas)
  return buildMixedExam(setup, TOPICS, QUESTIONS, bank)
}

/** Quantas questões existem para a escolha (sem carregar o banco: o índice basta). */
function available(areas: AreaId[], source: ExamSource) {
  let n = 0
  if (source !== 'banco') {
    const topicIds = new Set(TOPICS.filter((t) => areas.includes(t.area)).map((t) => t.id))
    n += QUESTIONS.filter((q) => topicIds.has(q.topic)).length
  }
  if (source !== 'pdeq') {
    const chapterIds = new Set(CHAPTERS.filter((c) => areas.includes(c.area)).map((c) => c.id))
    n += INDEX.filter((r) => r.kind === 'm' && chapterIds.has(r.chapter)).length
  }
  return n
}

interface Printing {
  items: ExamItemQ[]
  setup: Setup
}

export default function ExamPage() {
  const [running, setRunning] = useState<Running | null>(null)
  const [printing, setPrinting] = useState<Printing | null>(null)
  if (running) return <ExamRun state={running} setState={setRunning} />
  if (printing) {
    return (
      <ExamSheet
        items={printing.items}
        areas={printing.setup.areas}
        source={printing.setup.source}
        minutes={examMinutes(printing.items)}
        onReshuffle={() => draw(printing.setup).then((items) => setPrinting({ ...printing, items }))}
        onBack={() => setPrinting(null)}
      />
    )
  }
  return (
    <ExamSetup
      onStart={(setup, items, timed) => {
        const now = Date.now()
        setRunning({
          items,
          setup,
          answers: items.map(() => null),
          startedAt: now,
          deadline: timed ? now + examMinutes(items) * 60_000 : null,
        })
      }}
      onPrint={(setup, items) => setPrinting({ setup, items })}
    />
  )
}

function ExamSetup({
  onStart,
  onPrint,
}: {
  onStart: (setup: Setup, items: ExamItemQ[], timed: boolean) => void
  onPrint: (setup: Setup, items: ExamItemQ[]) => void
}) {
  const [source, setSource] = useState<ExamSource>('banco')
  const [areas, setAreas] = useState<AreaId[]>(AREAS.map((a) => a.id))
  const [size, setSize] = useState(10)
  const [timed, setTimed] = useState(true)
  const [busy, setBusy] = useState<'start' | 'print' | null>(null)
  const [failed, setFailed] = useState(false)
  const max = available(areas, source)
  const count = Math.min(size, max)
  const perQuestion = source === 'pdeq' ? MINUTES.pdeq : source === 'banco' ? MINUTES.banco : null

  const toggle = (id: AreaId) => setAreas((a) => (a.includes(id) ? a.filter((x) => x !== id) : [...a, id]))

  const go = (mode: 'start' | 'print') => {
    const setup = { areas, count, source }
    setBusy(mode)
    setFailed(false)
    draw(setup).then(
      (items) => (mode === 'start' ? onStart(setup, items, timed) : onPrint(setup, items)),
      () => {
        setBusy(null)
        setFailed(true)
      },
    )
  }

  return (
    <div className="page">
      <PageHeader
        eyebrow="Simulado"
        title="Monte sua prova"
        lead="Questões sorteadas entre os assuntos das áreas escolhidas. A correção aparece só no fim, como numa prova de verdade."
      />
      <div className="setup">
        <fieldset className="setup-group">
          <legend>Questões</legend>
          <div className="filter">
            {(['banco', 'pdeq', 'ambos'] as const).map((s) => (
              <button key={s} type="button" className="chip" aria-pressed={source === s} onClick={() => setSource(s)}>
                {SOURCE_LABEL[s]} <span className="chip-count mono">{available(areas, s)}</span>
              </button>
            ))}
          </div>
          <p className="setup-note">
            {source === 'banco'
              ? 'Questões de vestibulares e do ENEM, com o gabarito oficial da coletânea.'
              : source === 'pdeq'
                ? 'Questões do PDEQ, com resolução comentada na correção.'
                : 'Mistura as duas fontes, em rodízio entre os assuntos.'}
          </p>
        </fieldset>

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
              Há {max} questões para essa escolha. O simulado terá {max}.
            </p>
          )}
        </fieldset>

        <fieldset className="setup-group">
          <legend>Tempo</legend>
          <label className="switch">
            <input type="checkbox" checked={timed} onChange={(e) => setTimed(e.target.checked)} />
            <span>
              {perQuestion
                ? `Cronometrar (${count * perQuestion} minutos, ${perQuestion} por questão)`
                : 'Cronometrar (2 minutos por questão do PDEQ e 3 por questão de vestibular)'}
            </span>
          </label>
        </fieldset>

        <div className="setup-go">
          <div className="setup-buttons">
            <button
              type="button"
              className="btn btn-primary"
              disabled={areas.length === 0 || count === 0 || busy !== null}
              onClick={() => go('start')}
            >
              <Icon name="play" size={18} /> {busy === 'start' ? 'Sorteando questões…' : `Começar simulado com ${count} questões`}
            </button>
            <button
              type="button"
              className="btn btn-ghost"
              disabled={areas.length === 0 || count === 0 || busy !== null}
              onClick={() => go('print')}
            >
              <Icon name="print" size={18} /> {busy === 'print' ? 'Montando a folha…' : 'Gerar prova para imprimir'}
            </button>
          </div>
          {areas.length === 0 && <p className="setup-note">Escolha ao menos uma área.</p>}
          {failed && (
            <p className="setup-note" role="alert">
              Não foi possível carregar as questões. Verifique a internet e tente de novo.
            </p>
          )}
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
  const current = items[index]
  const blanks = answers.filter((a) => a === null).length
  const remaining = state.deadline ? state.deadline - now : null

  const finish = () => {
    let correct = 0
    const record: ExamRecord = {
      id: `s${Date.now().toString(36)}`,
      at: nowISO(),
      areas: state.setup.areas,
      source: state.setup.source,
      durationSec: Math.round((Date.now() - state.startedAt) / 1000),
      items: items.map((item, i) => {
        const shown = answers[i]
        if (shown !== null && shown === correctDisplayed(item)) correct++
        return { questionId: item.id, chosen: shown === null ? null : toOriginal(item, shown) }
      }),
    }
    record.result = { correct, total: items.length }
    // As de vestibular também contam no histórico do banco de questões.
    items.forEach((item, i) => {
      if (item.kind === 'banco' && answers[i] !== null) recordAttempt(item.id, answers[i] === item.q.ans)
    })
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
            key={p.id}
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

      {current.kind === 'pdeq' ? (
        <QuestionCard
          key={current.id}
          prepared={current.prepared}
          chosen={answers[index]}
          revealed={false}
          onChoose={choose}
          heading={current.groupTitle}
        />
      ) : (
        <BankChoiceCard
          key={current.id}
          q={current.q}
          heading={current.groupTitle}
          chosen={answers[index]}
          revealed={false}
          onChoose={choose}
        />
      )}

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
