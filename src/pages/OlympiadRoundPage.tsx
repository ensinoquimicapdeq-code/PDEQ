import { useState, type CSSProperties } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Icon } from '../components/Icon'
import { QUESTION_BY_ID } from '../content'
import { useAction, useLoad } from '../classroom/hooks'
import { ErrorNote, Loading } from '../classroom/ui'
import type { OlympiadAnswer, OlympiadAnswerResult } from '../classroom/types'
import { RequireClassroom } from '../olympiad/ConsentForm'
import { nextQuestion } from '../olympiad/logic'
import { useAuth } from '../services/auth'

export default function OlympiadRoundPage() {
  return (
    <RequireClassroom>
      <Round />
    </RequireClassroom>
  )
}

const LETTERS = 'ABCDE'
const fmt = (n: number) => n.toLocaleString('pt-BR')
const CHEERS = ['Mandou bem!', 'Isso!', 'Certinho!', 'Boa!', 'Perfeito!']

function Round() {
  const { api } = useAuth()
  const { olympiadId = '', roundId = '' } = useParams()
  const data = useLoad(async () => {
    const [o, answers] = await Promise.all([api!.olympiad(olympiadId), api!.myRoundAnswers(roundId)])
    return { o, answers }
  }, [api, olympiadId, roundId])

  if (data.loading) return <div className="page"><Loading label="Abrindo a fase…" /></div>
  const back = (
    <Link to={`/olimpiadas/${olympiadId}`} className="back-link">
      <Icon name="arrowLeft" size={16} /> Voltar à olimpíada
    </Link>
  )
  if (!data.data) {
    return (
      <div className="page">
        <ErrorNote>{data.error ?? 'Fase não encontrada.'}</ErrorNote>
        {back}
      </div>
    )
  }
  const round = data.data.o.rounds.find((r) => r.id === roundId)
  if (!round?.question_ids) {
    return (
      <div className="page">
        <ErrorNote>Esta fase ainda não abriu.</ErrorNote>
        {back}
      </div>
    )
  }
  // Questão que saiu do banco do PDEQ não trava a fase: fica de fora.
  const ids = round.question_ids.filter((id) => QUESTION_BY_ID.has(id))
  return <Play olympiadId={olympiadId} roundId={roundId} title={round.title} ids={ids} initial={data.data.answers.filter((a) => ids.includes(a.question_id))} />
}

function Play({
  olympiadId,
  roundId,
  title,
  ids,
  initial,
}: {
  olympiadId: string
  roundId: string
  title: string
  ids: string[]
  initial: OlympiadAnswer[]
}) {
  const { api } = useAuth()
  const [answers, setAnswers] = useState(initial)
  const [chosen, setChosen] = useState<number | null>(null)
  const [result, setResult] = useState<OlympiadAnswerResult | null>(null)
  const [combo, setCombo] = useState(0)
  const { busy, error, run } = useAction()

  const done = new Set(answers.map((a) => a.question_id))
  // Durante o retorno, a questão atual continua na tela.
  const index = result ? ids.indexOf(answers[answers.length - 1].question_id) : nextQuestion(ids, done)
  const total = ids.length
  const points = answers.reduce((t, a) => t + a.points, 0)
  const correct = answers.filter((a) => a.correct).length

  if (index < 0) return <End olympiadId={olympiadId} title={title} correct={correct} total={total} points={points} />

  const qid = ids[index]
  const q = QUESTION_BY_ID.get(qid)
  const verify = () =>
    run(async () => {
      let r: OlympiadAnswerResult
      try {
        r = await api!.answerOlympiad(roundId, qid, chosen!)
      } catch (e) {
        // A resposta pode ter sido gravada e o retorno se perdido na rede: retoma do que o servidor tem.
        if (e instanceof Error && /já respondeu/.test(e.message)) {
          const saved = await api!.myRoundAnswers(roundId)
          setAnswers(saved.filter((a) => ids.includes(a.question_id)))
          setChosen(null)
          return
        }
        throw e
      }
      setResult(r)
      setCombo(r.combo)
      setAnswers((list) => [...list, { question_id: qid, choice: chosen!, correct: r.correct, points: r.points }])
    })
  const next = () => {
    setResult(null)
    setChosen(null)
  }

  return (
    <div className="page play">
      <div className="play-top">
        <Link to={`/olimpiadas/${olympiadId}`} className="play-close" aria-label="Sair da fase (o progresso fica salvo)">
          <Icon name="close" size={22} />
        </Link>
        <div className="play-bar" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={answers.length} aria-label="Progresso da fase">
          <span style={{ '--p': answers.length / total } as CSSProperties} />
        </div>
        <span className={`play-combo mono${combo >= 2 ? ' is-on' : ''}`} aria-live="polite">
          {combo >= 2 ? `🔥 ${combo} seguidas` : `${answers.length}/${total}`}
        </span>
      </div>

      {!q ? (
        <ErrorNote>Esta questão não existe mais no PDEQ. Avise o professor.</ErrorNote>
      ) : (
        <>
          <p className="play-label mono">
            {title} · questão {index + 1} de {total}
          </p>
          <h1 className="play-prompt">{q.prompt}</h1>
          <div className="play-options" role="radiogroup" aria-label="Alternativas">
            {q.options.map((text, i) => {
              const state = result ? (i === result.answer ? 'is-right' : i === chosen ? 'is-wrong' : 'is-dim') : chosen === i ? 'is-chosen' : ''
              return (
                <button
                  key={i}
                  type="button"
                  role="radio"
                  aria-checked={chosen === i}
                  className={`play-option ${state}`}
                  disabled={Boolean(result) || busy}
                  onClick={() => setChosen(i)}
                >
                  <span className="play-letter mono" aria-hidden="true">
                    {LETTERS[i]}
                  </span>
                  <span>{text}</span>
                </button>
              )
            })}
          </div>
        </>
      )}
      {error && <ErrorNote>{error}</ErrorNote>}

      <div className={`play-foot${result ? (result.correct ? ' is-right' : ' is-wrong') : ''}`} role={result ? 'status' : undefined}>
        <div className="play-foot-inner">
          {result ? (
            <>
              <div className="play-feedback">
                <p className="play-feedback-title">
                  <Icon name={result.correct ? 'check' : 'close'} size={24} />
                  {result.correct ? `${CHEERS[answers.length % CHEERS.length]} +${result.points}` : `Resposta certa: ${LETTERS[result.answer]}`}
                </p>
                {q && <p className="play-feedback-text">{q.explanation}</p>}
              </div>
              <button type="button" className="btn play-btn" onClick={next} autoFocus>
                Continuar
              </button>
            </>
          ) : (
            <button type="button" className="btn play-btn" disabled={chosen === null || busy || !q} onClick={verify}>
              {busy ? 'Conferindo…' : 'Verificar'}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

function End({ olympiadId, title, correct, total, points }: { olympiadId: string; title: string; correct: number; total: number; points: number }) {
  const { api } = useAuth()
  // pontos da olimpíada e ofensiva já contando esta fase
  const me = useLoad(async () => (await api!.olympiad(olympiadId)).me, [api, olympiadId])
  const perfect = correct === total
  return (
    <div className="page play-end">
      <p className="eyebrow">{title}</p>
      <span className={`play-end-badge${perfect ? ' is-perfect' : ''}`} aria-hidden="true">
        {perfect ? '🏅' : '✅'}
      </span>
      <h1 className="play-end-title">{perfect ? 'Gabaritou!' : 'Fase concluída!'}</h1>
      <dl className="play-end-stats">
        <div>
          <dt>Acertos</dt>
          <dd className="mono">
            {correct}/{total}
          </dd>
        </div>
        <div>
          <dt>Pontos na fase</dt>
          <dd className="mono">+{fmt(points)}</dd>
        </div>
        <div>
          <dt>Ofensiva</dt>
          <dd className="mono">{me.data ? `🔥 ${me.data.streak} ${me.data.streak === 1 ? 'dia' : 'dias'}` : '…'}</dd>
        </div>
      </dl>
      {me.data && <p className="muted">Total na olimpíada: {fmt(me.data.points)} pontos.</p>}
      <div className="practice-actions">
        <Link to={`/olimpiadas/${olympiadId}?aba=ranking`} className="btn btn-primary">
          <Icon name="trophy" size={18} /> Ver o ranking
        </Link>
        <Link to={`/olimpiadas/${olympiadId}`} className="btn btn-ghost">
          Voltar à olimpíada
        </Link>
      </div>
    </div>
  )
}
