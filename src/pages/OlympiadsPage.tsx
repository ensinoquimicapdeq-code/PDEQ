import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Icon } from '../components/Icon'
import { PageHeader } from '../components/ui'
import { useAction, useLoad } from '../classroom/hooks'
import { ErrorNote, Loading } from '../classroom/ui'
import { RequireClassroom } from '../olympiad/ConsentForm'
import { inDays, isoToLocal, localToIso } from '../olympiad/dates'
import { phaseLabel, phaseOf } from '../olympiad/logic'
import { useAuth } from '../services/auth'

export default function OlympiadsPage() {
  return (
    <RequireClassroom>
      <Olympiads />
    </RequireClassroom>
  )
}

function Olympiads() {
  const { api } = useAuth()
  const navigate = useNavigate()
  const list = useLoad(async () => {
    const [olympiads, classes] = await Promise.all([api!.myOlympiads(), api!.myClasses()])
    return { olympiads, teaching: classes.filter((c) => c.role === 'teacher' && !c.archived) }
  }, [api])
  const [panel, setPanel] = useState<'create' | 'join' | null>(null)
  const [now] = useState(() => Date.now())

  const teacher = (list.data?.teaching.length ?? 0) > 0
  const items = list.data?.olympiads ?? []
  const live = items.filter((o) => phaseOf(o.starts_at, o.ends_at, now) !== 'closed')
  const past = items.filter((o) => phaseOf(o.starts_at, o.ends_at, now) === 'closed')

  return (
    <div className="page olympiads">
      <PageHeader eyebrow="Química entre turmas" title="Olimpíadas" lead="Fases com questões do PDEQ, pontos por acerto e ranking entre as turmas do IFMA." />

      {teacher && (
        <div className="olympiads-actions">
          <button type="button" className="btn btn-primary" aria-expanded={panel === 'create'} onClick={() => setPanel(panel === 'create' ? null : 'create')}>
            <Icon name="plus" size={18} /> Criar olimpíada
          </button>
          <button type="button" className="btn btn-ghost" aria-expanded={panel === 'join'} onClick={() => setPanel(panel === 'join' ? null : 'join')}>
            <Icon name="key" size={18} /> Organizar com código
          </button>
        </div>
      )}
      {panel === 'create' && list.data && (
        <OlympiadForm classes={list.data.teaching} onCancel={() => setPanel(null)} onDone={(id) => navigate(`/olimpiadas/${id}?aba=organizar`)} />
      )}
      {panel === 'join' && <JoinForm onCancel={() => setPanel(null)} onDone={(id) => navigate(`/olimpiadas/${id}?aba=organizar`)} />}

      {list.loading && <Loading />}
      {list.error && <ErrorNote>{list.error}</ErrorNote>}

      {list.data && items.length === 0 && !panel && (
        <div className="empty">
          <p className="empty-title">Nenhuma olimpíada por aqui ainda.</p>
          <div className="empty-body">
            <p>
              {teacher
                ? 'Crie uma olimpíada para as suas turmas, ou use o código que outro professor passou para organizar junto.'
                : 'Quando o professor incluir sua turma numa olimpíada, ela aparece aqui.'}
            </p>
          </div>
        </div>
      )}

      {live.length > 0 && (
        <ul className="olympiad-cards">
          {live.map((o) => {
            const phase = phaseOf(o.starts_at, o.ends_at, now)
            return (
              <li key={o.id}>
                <Link to={`/olimpiadas/${o.id}`} className={`olympiad-card is-${phase}`}>
                  <span className="olympiad-card-status">
                    {phase === 'open' && <span className="live-dot" aria-hidden="true" />}
                    {phase === 'open' ? 'Em andamento' : 'Em breve'} · {phaseLabel(o.starts_at, o.ends_at, now)}
                  </span>
                  <span className="olympiad-card-title">{o.title}</span>
                  {o.description && <span className="olympiad-card-desc">{o.description}</span>}
                  <span className="olympiad-card-meta mono">
                    {o.rounds} {o.rounds === 1 ? 'fase' : 'fases'} · {o.classes} {o.classes === 1 ? 'turma' : 'turmas'}
                    {o.organizer && ' · você organiza'}
                  </span>
                </Link>
              </li>
            )
          })}
        </ul>
      )}

      {past.length > 0 && (
        <section className="block">
          <h2 className="block-title">Encerradas</h2>
          <ul className="archived-list">
            {past.map((o) => (
              <li key={o.id}>
                <Link to={`/olimpiadas/${o.id}`}>{o.title}</Link> <span className="muted">{phaseLabel(o.starts_at, o.ends_at, now)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <p className="muted olympiads-terms">
        Participar significa aceitar o <Link to="/termos">termo de uso das olimpíadas</Link>.
      </p>
    </div>
  )
}

export function OlympiadForm({
  classes,
  initial,
  onDone,
  onCancel,
}: {
  classes?: Array<{ id: string; name: string; section: string }>
  initial?: { id: string; title: string; description: string; starts_at: string; ends_at: string }
  onDone: (id: string) => void
  onCancel: () => void
}) {
  const { api } = useAuth()
  const [title, setTitle] = useState(initial?.title ?? '')
  const [description, setDescription] = useState(initial?.description ?? '')
  const [starts, setStarts] = useState(initial ? isoToLocal(initial.starts_at) : inDays(0, 7, 0))
  const [ends, setEnds] = useState(initial ? isoToLocal(initial.ends_at) : inDays(21))
  const [picked, setPicked] = useState<string[]>(classes?.length === 1 ? [classes[0].id] : [])
  const { busy, error, run } = useAction()

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    let id = initial?.id ?? ''
    const data = { title: title.trim(), description: description.trim(), starts_at: localToIso(starts), ends_at: localToIso(ends) }
    const ok = await run(async () => {
      if (initial) await api!.updateOlympiad(initial.id, data)
      else id = await api!.createOlympiad(data, picked)
    })
    if (ok) onDone(id)
  }

  return (
    <form className="inline-form" onSubmit={submit}>
      <p className="form-title">{initial ? 'Dados da olimpíada' : 'Nova olimpíada'}</p>
      <label className="field">
        <span>Título</span>
        <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={140} required placeholder="ex.: Olimpíada de Química Orgânica" />
      </label>
      <label className="field">
        <span>Descrição (opcional)</span>
        <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} maxLength={2000} placeholder="Regras, prêmios, o que vai cair." />
      </label>
      <div className="composer-row">
        <label className="field">
          <span>Começa</span>
          <input type="datetime-local" value={starts} onChange={(e) => setStarts(e.target.value)} required />
        </label>
        <label className="field">
          <span>Termina</span>
          <input type="datetime-local" value={ends} onChange={(e) => setEnds(e.target.value)} required />
        </label>
      </div>
      {classes && (
        <fieldset className="field">
          <legend>Turmas participantes</legend>
          {classes.map((c) => (
            <label key={c.id} className="check">
              <input
                type="checkbox"
                checked={picked.includes(c.id)}
                onChange={(e) => setPicked((p) => (e.target.checked ? [...p, c.id] : p.filter((x) => x !== c.id)))}
              />
              <span>
                {c.name} <span className="muted">{c.section}</span>
              </span>
            </label>
          ))}
          <p className="field-help">Turmas de outros professores entram depois: passe o código de organizador para eles.</p>
        </fieldset>
      )}
      {error && <ErrorNote>{error}</ErrorNote>}
      <div className="practice-actions">
        <button type="submit" className="btn btn-primary" disabled={busy || (classes ? picked.length === 0 : false)}>
          {busy ? 'Salvando…' : initial ? 'Salvar' : 'Criar olimpíada'}
        </button>
        <button type="button" className="btn btn-ghost" onClick={onCancel}>
          Cancelar
        </button>
      </div>
    </form>
  )
}

function JoinForm({ onDone, onCancel }: { onDone: (id: string) => void; onCancel: () => void }) {
  const { api } = useAuth()
  const [code, setCode] = useState('')
  const { busy, error, run } = useAction()
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    let id = ''
    if (await run(async () => (id = await api!.joinOlympiad(code)))) onDone(id)
  }
  return (
    <form className="inline-form" onSubmit={submit}>
      <p className="form-title">Organizar junto</p>
      <label className="field field-narrow">
        <span>Código de organizador</span>
        <input value={code} onChange={(e) => setCode(e.target.value)} className="mono" maxLength={12} required autoComplete="off" />
      </label>
      <p className="field-help">Quem criou a olimpíada encontra o código na aba Organizar. Depois de entrar, inclua as suas turmas.</p>
      {error && <ErrorNote>{error}</ErrorNote>}
      <div className="practice-actions">
        <button type="submit" className="btn btn-primary" disabled={busy || !code.trim()}>
          Entrar
        </button>
        <button type="button" className="btn btn-ghost" onClick={onCancel}>
          Cancelar
        </button>
      </div>
    </form>
  )
}
