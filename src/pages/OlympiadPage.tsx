import { useState, type CSSProperties } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { Icon, type IconName } from '../components/Icon'
import { relativeTime, useAction, useLoad } from '../classroom/hooks'
import { ErrorNote, Loading } from '../classroom/ui'
import type { OlympiadDetail } from '../classroom/types'
import { ConsentForm, RequireClassroom } from '../olympiad/ConsentForm'
import { phaseLabel, phaseOf } from '../olympiad/logic'
import { Organize } from '../olympiad/Organize'
import { useAuth } from '../services/auth'

export default function OlympiadPage() {
  return (
    <RequireClassroom>
      <Olympiad />
    </RequireClassroom>
  )
}

type Tab = 'fases' | 'ranking' | 'mural' | 'organizar'
const TABS: Array<{ id: Tab; label: string; icon: IconName; organizer?: boolean }> = [
  { id: 'fases', label: 'Fases', icon: 'list' },
  { id: 'ranking', label: 'Ranking', icon: 'trophy' },
  { id: 'mural', label: 'Mural', icon: 'megaphone' },
  { id: 'organizar', label: 'Organizar', icon: 'gear', organizer: true },
]
const fmt = (n: number) => n.toLocaleString('pt-BR')

function Olympiad() {
  const { api } = useAuth()
  const { olympiadId = '' } = useParams()
  const detail = useLoad(() => api!.olympiad(olympiadId), [api, olympiadId])
  const [params, setParams] = useSearchParams()
  const [now] = useState(() => Date.now())

  if (detail.loading) return <div className="page"><Loading label="Abrindo a olimpíada…" /></div>
  if (!detail.data) {
    return (
      <div className="page">
        <ErrorNote>{detail.error ?? 'Olimpíada não encontrada.'}</ErrorNote>
        <Link to="/olimpiadas" className="back-link">
          <Icon name="arrowLeft" size={16} /> Olimpíadas
        </Link>
      </div>
    )
  }
  const o = detail.data
  const tabs = TABS.filter((t) => !t.organizer || o.organizer)
  const tab = tabs.find((t) => t.id === params.get('aba'))?.id ?? 'fases'
  const needsConsent = o.me.student && !o.me.consent

  return (
    <div className="page olympiad">
      <Link to="/olimpiadas" className="back-link">
        <Icon name="arrowLeft" size={16} /> Olimpíadas
      </Link>
      <header className="olympiad-banner">
        <div className="olympiad-banner-text">
          <p className="olympiad-banner-when">
            {phaseOf(o.starts_at, o.ends_at, now) === 'open' && <span className="live-dot" aria-hidden="true" />}
            {phaseLabel(o.starts_at, o.ends_at, now)} · {o.classes.map((c) => c.name).join(', ')}
          </p>
          <h1 className="olympiad-title">{o.title}</h1>
          {o.description && <p className="olympiad-desc">{o.description}</p>}
        </div>
        {o.me.student && o.me.consent && (
          <dl className="olympiad-stats">
            <div>
              <dt>Pontos</dt>
              <dd className="mono">{fmt(o.me.points)}</dd>
            </div>
            <div className={o.me.streak > 0 ? 'is-hot' : undefined}>
              <dt>Ofensiva</dt>
              <dd className="mono">
                {o.me.streak > 0 && <span aria-hidden="true">🔥</span>}
                {o.me.streak} {o.me.streak === 1 ? 'dia' : 'dias'}
              </dd>
            </div>
          </dl>
        )}
      </header>

      {needsConsent && <ConsentForm onDone={() => void detail.reload()} />}

      <nav className="class-tabs" aria-label="Seções da olimpíada">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            className="class-tab"
            aria-current={tab === t.id ? 'page' : undefined}
            onClick={() => setParams(t.id === 'fases' ? {} : { aba: t.id }, { replace: true })}
          >
            <Icon name={t.icon} size={18} />
            {t.label}
          </button>
        ))}
      </nav>

      {tab === 'fases' && <Rounds o={o} now={now} blocked={needsConsent} />}
      {tab === 'ranking' && <Ranking o={o} reload={detail.reload} />}
      {tab === 'mural' && <Wall olympiadId={o.id} />}
      {tab === 'organizar' && <Organize o={o} reload={detail.reload} />}
    </div>
  )
}

/* ------------------------------------------------------------------ */

function Rounds({ o, now, blocked }: { o: OlympiadDetail; now: number; blocked: boolean }) {
  if (!o.rounds.length) {
    return (
      <div className="empty">
        <p className="empty-title">Nenhuma fase ainda.</p>
        <div className="empty-body">
          <p>{o.organizer ? 'Crie a primeira fase na aba Organizar.' : 'Os professores ainda estão montando as fases.'}</p>
        </div>
      </div>
    )
  }
  return (
    <ol className="round-track">
      {o.rounds.map((r) => {
        const phase = phaseOf(r.opens_at, r.closes_at, now)
        const done = r.answered >= r.total
        const started = r.answered > 0
        return (
          <li key={r.id} className={`round-step is-${phase}${done ? ' is-done' : ''}`}>
            <span className="round-num mono" aria-hidden="true">
              {done ? <Icon name="check" size={18} /> : r.position}
            </span>
            <div className="round-body">
              <div className="round-text">
                <h3>{r.title}</h3>
                <p className="muted">
                  {r.total} questões · {phaseLabel(r.opens_at, r.closes_at, now, 'fechou')}
                  {o.organizer && r.players !== null && ` · ${r.players} ${r.players === 1 ? 'participante' : 'participantes'}`}
                </p>
                {o.me.student && started && (
                  <div className="round-progress">
                    <span className="round-bar" style={{ '--p': r.answered / r.total } as CSSProperties} />
                    <span className="mono">
                      {r.correct}/{r.total} certas · {fmt(r.points)} pts
                    </span>
                  </div>
                )}
              </div>
              {o.me.student && phase === 'open' && !done && !blocked && (
                <Link to={`/olimpiadas/${o.id}/fase/${r.id}`} className="btn btn-primary">
                  <Icon name="play" size={18} /> {started ? 'Continuar' : 'Jogar'}
                </Link>
              )}
              {o.me.student && phase === 'open' && blocked && <span className="tag">Aceite o termo acima</span>}
              {done && <span className="tag tag-done">Concluída</span>}
            </div>
          </li>
        )
      })}
    </ol>
  )
}

function Ranking({ o, reload }: { o: OlympiadDetail; reload: () => Promise<void> }) {
  const { api } = useAuth()
  const board = useLoad(() => api!.olympiadBoard(o.id), [api, o.id])
  const [view, setView] = useState<'students' | 'classes'>('students')
  const { busy, error, run } = useAction()

  return (
    <div className="ranking">
      <div className="ranking-top">
        <div className="segmented" role="radiogroup" aria-label="Ranking de">
          <button type="button" role="radio" aria-checked={view === 'students'} onClick={() => setView('students')}>
            Estudantes
          </button>
          <button type="button" role="radio" aria-checked={view === 'classes'} onClick={() => setView('classes')}>
            Turmas
          </button>
        </div>
        {o.me.student && o.me.consent && (
          <label className="switch">
            <input
              type="checkbox"
              checked={o.me.show_in_ranking}
              disabled={busy}
              onChange={(e) =>
                run(async () => {
                  await api!.setRankingVisibility(e.target.checked)
                  await Promise.all([reload(), board.reload()])
                })
              }
            />
            Aparecer para as outras turmas
          </label>
        )}
      </div>
      {error && <ErrorNote>{error}</ErrorNote>}
      {board.loading && <Loading />}
      {board.error && <ErrorNote>{board.error}</ErrorNote>}
      {board.data && view === 'students' && (
        <>
          {board.data.students.length === 0 ? (
            <p className="muted">Ninguém no ranking ainda.</p>
          ) : (
            <ol className="rank-list">
              {board.data.students.map((s, i) => (
                <li key={s.name + i} className={`${s.me ? 'is-me' : ''} ${i < 3 ? `top-${i + 1}` : ''}`}>
                  <span className="rank-pos mono">{i + 1}</span>
                  <span className="rank-who">
                    <strong>{s.name}</strong>
                    <span className="muted">
                      {s.class}
                      {s.private && (s.me ? ' · só você e seu professor veem' : ' · não aparece para as outras turmas')}
                    </span>
                  </span>
                  {s.streak > 0 && (
                    <span className="rank-streak mono" title={`${s.streak} dias seguidos`}>
                      🔥{s.streak}
                    </span>
                  )}
                  <span className="rank-points mono">{fmt(s.points)}</span>
                </li>
              ))}
            </ol>
          )}
          <p className="muted ranking-note">Aparece quem escolheu aparecer. Pontos: 100 por acerto, mais bônus por acertos seguidos.</p>
        </>
      )}
      {board.data && view === 'classes' && (
        <>
          <ol className="rank-list">
            {board.data.classes.map((c, i) => (
              <li key={c.name + i} className={i < 3 ? `top-${i + 1}` : undefined}>
                <span className="rank-pos mono">{i + 1}</span>
                <span className="rank-who">
                  <strong>{c.name}</strong>
                  <span className="muted">
                    {c.section} · {c.players} {c.players === 1 ? 'participante' : 'participantes'}
                  </span>
                </span>
                <span className="rank-points mono">
                  {fmt(c.average)}
                  <small> média</small>
                </span>
              </li>
            ))}
          </ol>
          <p className="muted ranking-note">Média de pontos por participante, contando todos os estudantes que jogaram.</p>
        </>
      )}
    </div>
  )
}

function Wall({ olympiadId }: { olympiadId: string }) {
  const { api } = useAuth()
  const feed = useLoad(() => api!.olympiadFeed(olympiadId), [api, olympiadId])
  if (feed.loading) return <Loading />
  if (feed.error) return <ErrorNote>{feed.error}</ErrorNote>
  const events = feed.data!
  if (!events.length) {
    return (
      <div className="empty">
        <p className="empty-title">O mural ainda está vazio.</p>
        <div className="empty-body">
          <p>Cada vez que alguém termina uma fase, a conquista aparece aqui para todas as turmas.</p>
        </div>
      </div>
    )
  }
  return (
    <ul className="wall">
      {events.map((e, i) => {
        const perfect = e.correct === e.total
        return (
          <li key={e.name + e.round + i} className={`wall-item${perfect ? ' is-perfect' : ''}${e.me ? ' is-me' : ''}`}>
            <span className="wall-medal" aria-hidden="true">
              {perfect ? '🏅' : '✅'}
            </span>
            <p className="wall-text">
              <strong>{e.me ? 'Você' : e.name}</strong>
              {e.class && <span className="muted"> · {e.class}</span>}
              <br />
              {perfect ? 'gabaritou' : 'terminou'} a <strong>{e.round}</strong>: {e.correct}/{e.total} certas, +{fmt(e.points)} pontos
            </p>
            <time className="wall-time muted" dateTime={e.at}>
              {relativeTime(e.at)}
            </time>
          </li>
        )
      })}
    </ul>
  )
}
