import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Icon } from '../../components/Icon'
import { useClass } from '../../classroom/ClassContext'
import { useAction } from '../../classroom/hooks'
import { LETTERS } from '../../classroom/quiz'
import type { ClassroomApi, QuizAction, QuizStanding, QuizState } from '../../classroom/types'
import { ErrorNote, Loading } from '../../classroom/ui'
import { ClassShell } from './ClassShell'

export default function QuizLivePage() {
  return (
    <ClassShell>
      <QuizLive />
    </ClassShell>
  )
}

const fmt = (n: number) => n.toLocaleString('pt-BR')

/** Relógio que anda sozinho (para o cronômetro). */
function useNow(everyMs = 200) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), everyMs)
    return () => clearInterval(t)
  }, [everyMs])
  return now
}

/** Estado da partida, buscado a cada segundo. offset acerta o relógio do aparelho com o do servidor. */
function useQuizState(api: ClassroomApi, sid: string) {
  const [state, setState] = useState<QuizState | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [offset, setOffset] = useState(0)
  // Pedidos podem se sobrepor (internet lenta): vale a resposta mais nova que chegar,
  // e uma resposta mais antiga que chegue depois é ignorada.
  const counter = useRef(0)
  const applied = useRef(0)
  const refresh = useCallback(async () => {
    const n = ++counter.current
    try {
      const s = await api.quizState(sid)
      if (n <= applied.current) return
      applied.current = n
      setState(s)
      setOffset(Date.parse(s.now) - Date.now())
      setError(null)
    } catch (e) {
      if (n > applied.current) setError(e instanceof Error ? e.message : 'Algo deu errado.')
    }
  }, [api, sid])
  const finished = state?.status === 'finished'
  useEffect(() => {
    // Busca de dados: o estado só muda depois da resposta do servidor.
    // oxlint-disable-next-line react/set-state-in-effect
    void refresh()
    if (finished) return
    const t = setInterval(refresh, 1000)
    return () => clearInterval(t)
  }, [refresh, finished])
  return { state, error, offset, refresh }
}

function QuizLive() {
  const { api, cls, isTeacher } = useClass()
  const { sessionId = '' } = useParams()
  const { state, error, offset, refresh } = useQuizState(api, sessionId)
  const now = useNow()
  const stage = useRef<HTMLDivElement>(null)

  // Logo depois de trocar de conta, o estado ainda pode ser do outro papel: espera o próximo.
  if (!state || isTeacher !== (state.me === null)) {
    return (
      <div className="page">
        {error ? <ErrorNote>{error}</ErrorNote> : <Loading label="Abrindo o quiz…" />}
        <Link to={`/turmas/${cls.id}?aba=quiz`} className="back-link">
          <Icon name="arrowLeft" size={16} /> Voltar à turma
        </Link>
      </div>
    )
  }

  const totalMs = (state.seconds ?? 0) * 1000
  const remaining = state.started_at && state.status === 'question' ? Math.max(0, Date.parse(state.started_at) + totalMs - (now + offset)) : 0

  return (
    <div ref={stage} className={`quiz-stage is-${state.status}${isTeacher ? ' is-host' : ' is-player'}`}>
      <header className="stage-top">
        <Link to={`/turmas/${cls.id}?aba=quiz`} className="stage-back" aria-label="Voltar à turma">
          <Icon name="arrowLeft" size={18} />
        </Link>
        <div className="stage-title">
          <span className="stage-kicker">{cls.name}</span>
          <span className="stage-name">{state.title}</span>
        </div>
        {state.current >= 0 && state.status !== 'finished' && (
          <span className="stage-count mono">
            {state.current + 1}/{state.total}
          </span>
        )}
        {isTeacher && (
          <button
            type="button"
            className="stage-icon"
            aria-label="Tela cheia"
            title="Tela cheia (para o projetor)"
            onClick={() => (document.fullscreenElement ? document.exitFullscreen() : stage.current?.requestFullscreen?.())}
          >
            <Icon name="expand" size={18} />
          </button>
        )}
      </header>
      {error && <p className="stage-warn">Conexão instável: {error}</p>}
      {isTeacher ? (
        <Host state={state} remaining={remaining} totalMs={totalMs} refresh={refresh} />
      ) : (
        <Player state={state} remaining={remaining} totalMs={totalMs} refresh={refresh} />
      )}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Peças                                                               */
/* ------------------------------------------------------------------ */

/** Cronômetro: o nível do líquido baixa, como numa bureta. */
function Timer({ remaining, totalMs }: { remaining: number; totalMs: number }) {
  const frac = totalMs ? remaining / totalMs : 0
  const secs = Math.ceil(remaining / 1000)
  return (
    <div className={`timer${secs <= 5 ? ' is-low' : ''}`} role="timer" aria-label={`${secs} segundos`}>
      <span className="timer-num mono" aria-hidden="true">
        {secs}
      </span>
      <span className="timer-tube" aria-hidden="true">
        <span className="timer-fill" style={{ transform: `scaleX(${frac})` }} />
      </span>
    </div>
  )
}

function Tiles({
  options,
  answer,
  counts,
  picked,
  onPick,
  disabled,
}: {
  options: string[]
  answer?: number
  counts?: number[]
  picked?: number | null
  onPick?: (k: number) => void
  disabled?: boolean
}) {
  const max = counts ? Math.max(1, ...counts) : 1
  const revealed = answer !== undefined
  return (
    <div className={`tiles n-${options.length}${revealed ? ' is-revealed' : ''}`}>
      {options.map((o, k) => {
        const cls = [
          'tile',
          `opt-${k}`,
          revealed && k === answer ? 'is-right' : '',
          revealed && k !== answer ? 'is-wrong' : '',
          picked === k ? 'is-picked' : '',
        ]
          .filter(Boolean)
          .join(' ')
        const body = (
          <>
            <span className="tile-letter" aria-hidden="true">
              {revealed && k === answer ? <Icon name="check" size={26} /> : LETTERS[k]}
            </span>
            <span className="tile-text">{o}</span>
            {counts && (
              <span className="tile-count mono" aria-label={`${counts[k]} respostas`}>
                <span className="tile-bar" style={{ '--w': counts[k] / max } as CSSProperties} />
                {counts[k]}
              </span>
            )}
          </>
        )
        return onPick ? (
          <button key={k} type="button" className={cls} style={{ '--i': k } as CSSProperties} disabled={disabled} onClick={() => onPick(k)} aria-label={`${LETTERS[k]}: ${o}`}>
            {body}
          </button>
        ) : (
          <div key={k} className={cls} style={{ '--i': k } as CSSProperties}>
            {body}
          </div>
        )
      })}
    </div>
  )
}

function Board({ rows, title = 'Placar', start = 1 }: { rows: QuizStanding[]; title?: string; start?: number }) {
  return (
    <section className="board" aria-label={title}>
      <h2 className="board-title">{title}</h2>
      {rows.length === 0 ? (
        <p className="board-empty">Ninguém pontuou ainda.</p>
      ) : (
        <ol>
          {rows.map((r, i) => (
            <li key={r.name + i} className={r.me ? 'is-me' : undefined} style={{ '--i': i } as CSSProperties}>
              <span className="board-pos mono">{start + i}</span>
              <span className="board-name">
                {r.name}
                {r.me && <span className="board-you"> (você)</span>}
              </span>
              <span className="board-score mono">{fmt(r.score)}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}

/** Pódio: três tubos que enchem até a altura da pontuação. */
function Podium({ rows }: { rows: QuizStanding[] }) {
  const top = rows.slice(0, 3)
  const max = Math.max(1, ...top.map((r) => r.score))
  const order = [1, 0, 2].filter((i) => top[i])
  return (
    <div className="podium" aria-label="Pódio">
      {order.map((i) => {
        const r = top[i]
        return (
          <div key={i} className={`podium-col place-${i + 1}${r.me ? ' is-me' : ''}`} style={{ '--h': 0.35 + (0.65 * r.score) / max, '--d': `${(2 - i) * 0.35}s` } as CSSProperties}>
            <span className="podium-name">{r.name}</span>
            <span className="podium-score mono">{fmt(r.score)}</span>
            <span className="podium-tube">
              <span className="podium-liquid" />
              <span className="podium-place">{i + 1}º</span>
            </span>
          </div>
        )
      })}
    </div>
  )
}

function Confetti() {
  // posições fixas (sem sorteio na renderização)
  return (
    <div className="confetti" aria-hidden="true">
      {Array.from({ length: 28 }, (_, i) => (
        <span key={i} style={{ '--x': `${(i * 37) % 100}%`, '--d': `${(i % 7) * 0.18}s`, '--r': `${(i * 53) % 360}deg`, '--c': i % 3 } as CSSProperties} />
      ))}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Telão do professor                                                  */
/* ------------------------------------------------------------------ */

function Host({ state, remaining, totalMs, refresh }: { state: QuizState; remaining: number; totalMs: number; refresh: () => Promise<void> }) {
  const { api, cls } = useClass()
  const { busy, error, run } = useAction()
  const control = useCallback(
    (action: QuizAction) =>
      run(async () => {
        await api.quizControl(state.id, action)
        await refresh()
      }),
    [api, state.id, refresh, run],
  )

  // Fecha a pergunta sozinho quando o tempo acaba ou todo mundo respondeu.
  const revealed = useRef(-1)
  const { status, current } = state
  const everyone = state.players > 0 && state.answered >= state.players
  const timeUp = status === 'question' && state.started_at !== null && remaining <= 0
  useEffect(() => {
    if (status === 'question' && (timeUp || everyone) && revealed.current !== current) {
      revealed.current = current
      void control('reveal')
    }
  }, [status, current, timeUp, everyone, control])

  const last = state.current + 1 >= state.total

  if (state.status === 'lobby') {
    return (
      <main className="stage-body lobby">
        <p className="lobby-how">
          No celular: <strong>PDEQ › Turmas › {cls.name}</strong> e toque em <strong>Entrar</strong>.
        </p>
        <p className="lobby-count">
          <span className="mono">{state.players}</span> {state.players === 1 ? 'estudante na sala' : 'estudantes na sala'}
        </p>
        <ul className="lobby-names">
          {(state.names ?? []).map((n, i) => (
            <li key={n + i}>{n}</li>
          ))}
        </ul>
        {error && <ErrorNote>{error}</ErrorNote>}
        <div className="stage-actions">
          <button type="button" className="btn stage-btn" disabled={busy} onClick={() => control('next')}>
            <Icon name="play" size={20} /> Começar
          </button>
        </div>
      </main>
    )
  }

  if (state.status === 'finished') {
    const rows = state.leaderboard ?? []
    return (
      <main className="stage-body finale">
        <h1 className="finale-title">Fim de jogo</h1>
        <Podium rows={rows} />
        {rows.length > 3 && <Board rows={rows.slice(3)} title="Classificação" start={4} />}
        <div className="stage-actions">
          <Link to={`/turmas/${cls.id}?aba=quiz`} className="btn stage-btn">
            Voltar à turma
          </Link>
        </div>
      </main>
    )
  }

  const q = state.question!
  return (
    <main className="stage-body play">
      {state.status === 'question' ? (
        <Timer remaining={remaining} totalMs={totalMs} />
      ) : (
        <p className="stage-label">Resposta</p>
      )}
      <h1 className="question-prompt">{q.prompt}</h1>
      <div className={state.status === 'reveal' ? 'reveal-grid' : undefined}>
        <Tiles options={q.options} answer={state.reveal?.answer} counts={state.reveal?.counts} />
        {state.status === 'reveal' && <Board rows={state.leaderboard ?? []} />}
      </div>
      {error && <ErrorNote>{error}</ErrorNote>}
      <div className="stage-actions">
        {state.status === 'question' ? (
          <>
            <span className="stage-answered">
              <span className="mono">{state.answered}</span> de <span className="mono">{state.players}</span> responderam
            </span>
            <button type="button" className="btn stage-btn stage-btn-quiet" disabled={busy} onClick={() => control('reveal')}>
              Mostrar resposta
            </button>
          </>
        ) : (
          <>
            <button type="button" className="btn stage-btn stage-btn-quiet" disabled={busy} onClick={() => window.confirm('Encerrar o quiz agora?') && control('finish')}>
              Encerrar
            </button>
            <button type="button" className="btn stage-btn" disabled={busy} onClick={() => control('next')}>
              {last ? (
                <>
                  <Icon name="trophy" size={20} /> Ver o pódio
                </>
              ) : (
                <>
                  Próxima pergunta <Icon name="arrowRight" size={20} />
                </>
              )}
            </button>
          </>
        )}
      </div>
    </main>
  )
}

/* ------------------------------------------------------------------ */
/* Celular do aluno                                                    */
/* ------------------------------------------------------------------ */

function Player({ state, remaining, totalMs, refresh }: { state: QuizState; remaining: number; totalMs: number; refresh: () => Promise<void> }) {
  const { api, cls } = useClass()
  const { error, run, setError } = useAction()
  const me = state.me!
  const [sent, setSent] = useState<{ q: number; k: number } | null>(null)

  // Entra na partida ao abrir a página.
  const joining = useRef(false)
  useEffect(() => {
    if (!me.joined && state.status !== 'finished' && !joining.current) {
      joining.current = true
      void run(async () => {
        await api.joinQuiz(state.id)
        await refresh()
      }).finally(() => {
        joining.current = false
      })
    }
  }, [me.joined, state.status, state.id, api, refresh, run])

  const pick = (k: number) => {
    setSent({ q: state.current, k })
    void run(async () => {
      try {
        await api.answerQuiz(state.id, state.current, k)
      } catch (e) {
        setSent(null)
        throw e
      }
      await refresh()
    })
  }

  const choice = me.choice ?? (sent?.q === state.current ? sent.k : null)

  if (state.status === 'lobby') {
    return (
      <main className="stage-body player-wait">
        <span className="wait-flask" aria-hidden="true">
          <Icon name="flask" size={56} />
        </span>
        <h1 className="player-big">{me.joined ? 'Você está na sala!' : 'Entrando…'}</h1>
        <p>Espere o professor começar. As perguntas aparecem aqui.</p>
        <p className="muted-on-dark">{state.players} na sala</p>
        {error && <ErrorNote>{error}</ErrorNote>}
      </main>
    )
  }

  if (state.status === 'finished') {
    const podium = me.score > 0 && me.rank <= 3
    return (
      <main className="stage-body player-end">
        {podium && <Confetti />}
        <p className="stage-label">Fim de jogo</p>
        <h1 className="player-big">
          {me.joined ? (
            <>
              {me.rank}º lugar
            </>
          ) : (
            'Quiz encerrado'
          )}
        </h1>
        {me.joined && <p className="player-score mono">{fmt(me.score)} pontos</p>}
        <Board rows={state.leaderboard ?? []} />
        <Link to={`/turmas/${cls.id}`} className="btn stage-btn">
          Voltar à turma
        </Link>
      </main>
    )
  }

  const q = state.question!

  if (state.status === 'reveal') {
    const right = me.correct === true
    return (
      <main className={`stage-body player-result ${right ? 'is-right' : 'is-wrong'}`}>
        <span className="result-icon" aria-hidden="true">
          <Icon name={right ? 'check' : 'close'} size={64} />
        </span>
        <h1 className="player-big">{right ? 'Acertou!' : me.choice === null ? 'Não deu tempo' : 'Não foi dessa vez'}</h1>
        {right && <p className="result-points mono">+{fmt(me.points ?? 0)}</p>}
        {me.streak >= 2 && <p className="result-streak">🔥 {me.streak} acertos seguidos</p>}
        {!right && (
          <p className="result-answer">
            Resposta: <strong>{LETTERS[state.reveal!.answer]}</strong> · {q.options[state.reveal!.answer]}
          </p>
        )}
        <p className="result-rank">
          {me.rank}º lugar · <span className="mono">{fmt(me.score)}</span> pontos
        </p>
      </main>
    )
  }

  // pergunta aberta
  const timeUp = remaining <= 0
  return (
    <main className="stage-body player-play">
      <Timer remaining={remaining} totalMs={totalMs} />
      <h1 className="question-prompt">{q.prompt}</h1>
      {choice !== null ? (
        <div className="player-sent">
          <Tiles options={q.options} picked={choice} />
          <p className="player-sent-note">
            <Icon name="check" size={20} /> Resposta enviada. Espere a revelação.
          </p>
        </div>
      ) : timeUp ? (
        <p className="player-sent-note">O tempo acabou.</p>
      ) : (
        <Tiles options={q.options} onPick={(k) => (setError(null), pick(k))} />
      )}
      {me.streak >= 2 && choice === null && !timeUp && <p className="result-streak">🔥 {me.streak} seguidas: acerte para ganhar bônus</p>}
      {error && <ErrorNote>{error}</ErrorNote>}
    </main>
  )
}
