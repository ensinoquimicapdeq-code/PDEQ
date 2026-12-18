import { useState, type FormEvent } from 'react'
import { Icon } from '../components/Icon'
import { QUESTIONS, QUESTION_BY_ID, TOPICS } from '../content'
import { useAction, useLoad } from '../classroom/hooks'
import { CopyButton, ErrorNote } from '../classroom/ui'
import type { OlympiadDetail, OlympiadRound } from '../classroom/types'
import { OlympiadForm } from '../pages/OlympiadsPage'
import { useAuth } from '../services/auth'
import { isoToLocal, localToIso } from './dates'
import { phaseLabel } from './logic'

const MAX = 30
const TOPICS_WITH_QUESTIONS = TOPICS.filter((t) => QUESTIONS.some((q) => q.topic === t.id))
const DIFFICULTY = ['', 'básica', 'intermediária', 'desafio']

/** Aba Organizar: dados, código, turmas e fases. */
export function Organize({ o, reload }: { o: OlympiadDetail; reload: () => Promise<void> }) {
  const { api } = useAuth()
  const [editing, setEditing] = useState(false)
  const [round, setRound] = useState<OlympiadRound | 'new' | null>(null)
  const { busy, error, run } = useAction()
  const mine = useLoad(async () => (await api!.myClasses()).filter((c) => c.role === 'teacher' && !c.archived), [api])
  const [now] = useState(() => Date.now())
  const included = new Set(o.classes.map((c) => c.id))
  const mineIds = new Set((mine.data ?? []).map((c) => c.id))
  const others = mine.data ? o.classes.filter((c) => !mineIds.has(c.id)) : []

  if (round) {
    return (
      <RoundEditor
        o={o}
        round={round === 'new' ? null : round}
        onClose={async (saved) => {
          setRound(null)
          if (saved) await reload()
        }}
      />
    )
  }

  return (
    <div className="organize">
      <section className="organize-block">
        <div className="organize-head">
          <h2 className="block-title">Fases</h2>
          <button type="button" className="btn btn-primary btn-small" onClick={() => setRound('new')}>
            <Icon name="plus" size={16} /> Nova fase
          </button>
        </div>
        {o.rounds.length === 0 ? (
          <p className="muted">Nenhuma fase ainda. Cada fase tem datas e de 1 a 30 questões do PDEQ.</p>
        ) : (
          <ul className="organize-rounds">
            {o.rounds.map((r) => (
              <li key={r.id}>
                <span className="round-num mono">{r.position}</span>
                <span className="organize-round-text">
                  <strong>{r.title}</strong>
                  <span className="muted">
                    {r.total} questões · {phaseLabel(r.opens_at, r.closes_at, now, 'fechou')} · {r.players ?? 0} {r.players === 1 ? 'participante' : 'participantes'}
                  </span>
                </span>
                <button type="button" className="btn btn-ghost btn-small" onClick={() => setRound(r)}>
                  Editar
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  aria-label={`Apagar ${r.title}`}
                  onClick={() =>
                    window.confirm(`Apagar "${r.title}" e as respostas dela?`) &&
                    run(async () => {
                      await api!.deleteRound(r.id)
                      await reload()
                    })
                  }
                >
                  <Icon name="trash" size={18} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="organize-block">
        <h2 className="block-title">Turmas</h2>
        {others.length > 0 && (
          <>
            <p className="muted">Turmas de outros professores:</p>
            <ul className="organize-classes">
              {others.map((c) => (
                <li key={c.id}>
                  <strong>{c.name}</strong> <span className="muted">{c.section}</span>
                </li>
              ))}
            </ul>
          </>
        )}
        {mine.data && mine.data.length > 0 && (
          <fieldset className="field">
            <legend>Suas turmas nesta olimpíada</legend>
            {mine.data.map((c) => (
              <label key={c.id} className="check">
                <input
                  type="checkbox"
                  checked={included.has(c.id)}
                  disabled={busy}
                  onChange={(e) =>
                    run(async () => {
                      await api!.setOlympiadClass(o.id, c.id, e.target.checked)
                      await reload()
                    })
                  }
                />
                <span>
                  {c.name} <span className="muted">{c.section}</span>
                </span>
              </label>
            ))}
          </fieldset>
        )}
        {o.code && (
          <div className="organize-code">
            <p>
              Para outro professor organizar junto e incluir as turmas dele, passe o código de organizador. Ele entra em{' '}
              <strong>Olimpíadas › Organizar com código</strong>.
            </p>
            <span className="mono organize-code-value">{o.code}</span>
            <CopyButton text={o.code} label="Copiar código" />
          </div>
        )}
        <p className="muted">Organizadores: {o.organizers.join(', ')}.</p>
      </section>

      <section className="organize-block">
        <h2 className="block-title">Dados</h2>
        {editing ? (
          <OlympiadForm
            initial={o}
            onCancel={() => setEditing(false)}
            onDone={async () => {
              setEditing(false)
              await reload()
            }}
          />
        ) : (
          <div className="practice-actions">
            <button type="button" className="btn btn-ghost btn-small" onClick={() => setEditing(true)}>
              Editar título e datas
            </button>
            {o.creator && (
              <button
                type="button"
                className="btn btn-danger btn-small"
                onClick={() =>
                  window.confirm('Apagar a olimpíada com todas as fases e respostas?') &&
                  run(async () => {
                    await api!.deleteOlympiad(o.id)
                    window.location.assign(`${import.meta.env.BASE_URL}olimpiadas`)
                  })
                }
              >
                <Icon name="trash" size={16} /> Apagar olimpíada
              </button>
            )}
          </div>
        )}
      </section>
      {error && <ErrorNote>{error}</ErrorNote>}
    </div>
  )
}

function RoundEditor({ o, round, onClose }: { o: OlympiadDetail; round: OlympiadRound | null; onClose: (saved: boolean) => void }) {
  const { api } = useAuth()
  const [defaults] = useState(() => {
    // dentro do período da olimpíada, mesmo se ela já acabou
    const start = Math.min(Math.max(Date.now(), Date.parse(o.starts_at)), Date.parse(o.ends_at) - 3_600_000)
    const end = Math.min(start + 7 * 86_400_000, Date.parse(o.ends_at))
    return { opens: isoToLocal(new Date(start).toISOString()), closes: isoToLocal(new Date(end).toISOString()) }
  })
  const [title, setTitle] = useState(round?.title ?? `Fase ${o.rounds.length + 1}`)
  const [opens, setOpens] = useState(round ? isoToLocal(round.opens_at) : defaults.opens)
  const [closes, setCloses] = useState(round ? isoToLocal(round.closes_at) : defaults.closes)
  const [ids, setIds] = useState<string[]>(round?.question_ids ?? [])
  const [topic, setTopic] = useState(() => (ids[0] ? QUESTION_BY_ID.get(ids[0])?.topic : undefined) ?? TOPICS_WITH_QUESTIONS[0]?.id ?? '')
  const locked = Boolean(round && round.players)
  const { busy, error, run } = useAction()
  const pool = QUESTIONS.filter((q) => q.topic === topic)
  const toggle = (id: string, on: boolean) => setIds((list) => (on ? (list.length < MAX ? [...list, id] : list) : list.filter((x) => x !== id)))

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const key = Object.fromEntries(ids.map((id) => [id, QUESTION_BY_ID.get(id)!.answer]))
    const ok = await run(() =>
      api!.saveRound(o.id, round?.id ?? null, { title: title.trim(), opens_at: localToIso(opens), closes_at: localToIso(closes), question_ids: ids }, key),
    )
    if (ok) onClose(true)
  }

  return (
    <form className="inline-form round-editor" onSubmit={submit}>
      <p className="form-title">{round ? 'Editar fase' : 'Nova fase'}</p>
      <label className="field">
        <span>Título</span>
        <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={140} required />
      </label>
      <div className="composer-row">
        <label className="field">
          <span>Abre</span>
          <input type="datetime-local" value={opens} onChange={(e) => setOpens(e.target.value)} required />
        </label>
        <label className="field">
          <span>Fecha</span>
          <input type="datetime-local" value={closes} onChange={(e) => setCloses(e.target.value)} required />
        </label>
      </div>
      <p className="field-help">
        A olimpíada vai de {new Date(o.starts_at).toLocaleDateString('pt-BR', { timeZone: 'America/Fortaleza' })} a{' '}
        {new Date(o.ends_at).toLocaleDateString('pt-BR', { timeZone: 'America/Fortaleza' })} (horário de São Luís); a fase precisa caber nesse período.
      </p>

      <fieldset className="field" disabled={locked}>
        <legend>
          Questões <span className="mono">{ids.length}/{MAX}</span>
        </legend>
        {locked && <p className="field-help">Esta fase já tem respostas: as questões não mudam mais.</p>}
        <div className="chip-row" role="radiogroup" aria-label="Tema">
          {TOPICS_WITH_QUESTIONS.map((t) => {
            const n = ids.filter((id) => QUESTION_BY_ID.get(id)?.topic === t.id).length
            return (
              <button key={t.id} type="button" role="radio" aria-checked={topic === t.id} className="chip" onClick={() => setTopic(t.id)}>
                {t.title}
                {n > 0 && <span className="chip-count mono">{n}</span>}
              </button>
            )
          })}
        </div>
        <div className="practice-actions">
          <button type="button" className="btn btn-ghost btn-small" onClick={() => pool.forEach((q) => toggle(q.id, true))}>
            Marcar todas do tema
          </button>
          <button type="button" className="btn btn-ghost btn-small" onClick={() => setIds([])} disabled={!ids.length}>
            Limpar
          </button>
        </div>
        <ul className="pick-list">
          {pool.map((q) => (
            <li key={q.id}>
              <label className="check">
                <input type="checkbox" checked={ids.includes(q.id)} onChange={(e) => toggle(q.id, e.target.checked)} />
                <span>
                  {q.prompt} <span className="muted">· {DIFFICULTY[q.difficulty]}</span>
                </span>
              </label>
            </li>
          ))}
        </ul>
      </fieldset>

      {error && <ErrorNote>{error}</ErrorNote>}
      <div className="practice-actions">
        <button type="submit" className="btn btn-primary" disabled={busy || !ids.length || !title.trim()}>
          {busy ? 'Salvando…' : 'Salvar fase'}
        </button>
        <button type="button" className="btn btn-ghost" onClick={() => onClose(false)}>
          Cancelar
        </button>
      </div>
    </form>
  )
}
