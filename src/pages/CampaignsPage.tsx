import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Icon } from '../components/Icon'
import { PageHeader } from '../components/ui'
import { useAction, useLoad } from '../classroom/hooks'
import type { NewCampaign } from '../classroom/types'
import { ErrorNote, Loading } from '../classroom/ui'
import { campaignPhase, daysLabel } from '../campaign/logic'
import { RequireClassroom } from '../olympiad/ConsentForm'
import { localDay } from '../olympiad/logic'
import { useAuth } from '../services/auth'

export default function CampaignsPage() {
  return (
    <RequireClassroom>
      <Campaigns />
    </RequireClassroom>
  )
}

function Campaigns() {
  const { api } = useAuth()
  const navigate = useNavigate()
  const list = useLoad(async () => {
    const [campaigns, classes] = await Promise.all([api!.myCampaigns(), api!.myClasses()])
    return { campaigns, teaching: classes.filter((c) => c.role === 'teacher' && !c.archived) }
  }, [api])
  const [panel, setPanel] = useState<'create' | 'join' | null>(null)
  const [now] = useState(() => Date.now())

  const teacher = (list.data?.teaching.length ?? 0) > 0
  const items = list.data?.campaigns ?? []
  const live = items.filter((c) => campaignPhase(c.starts_on, c.ends_on, now) !== 'closed')
  const past = items.filter((c) => campaignPhase(c.starts_on, c.ends_on, now) === 'closed')

  return (
    <div className="page campaigns">
      <PageHeader
        eyebrow="Eventos do curso"
        title="Campanhas"
        lead="Semana da Química, seminários e ciclos de palestras: a programação, a inscrição nas atividades e as horas de presença."
      />

      {teacher && (
        <div className="olympiads-actions">
          <button type="button" className="btn btn-primary" aria-expanded={panel === 'create'} onClick={() => setPanel(panel === 'create' ? null : 'create')}>
            <Icon name="plus" size={18} /> Criar campanha
          </button>
          <button type="button" className="btn btn-ghost" aria-expanded={panel === 'join'} onClick={() => setPanel(panel === 'join' ? null : 'join')}>
            <Icon name="key" size={18} /> Organizar com código
          </button>
        </div>
      )}
      {panel === 'create' && list.data && (
        <CampaignForm classes={list.data.teaching} onCancel={() => setPanel(null)} onDone={(id) => navigate(`/campanhas/${id}?aba=organizar`)} />
      )}
      {panel === 'join' && <JoinForm onCancel={() => setPanel(null)} onDone={(id) => navigate(`/campanhas/${id}?aba=organizar`)} />}

      {list.loading && <Loading />}
      {list.error && <ErrorNote>{list.error}</ErrorNote>}

      {list.data && items.length === 0 && !panel && (
        <div className="empty">
          <p className="empty-title">Nenhuma campanha por aqui ainda.</p>
          <div className="empty-body">
            <p>
              {teacher
                ? 'Crie a programação de um evento para as suas turmas, ou use o código que outro professor passou para organizar junto.'
                : 'Quando o professor incluir sua turma num evento, a programação aparece aqui.'}
            </p>
          </div>
        </div>
      )}

      {live.length > 0 && (
        <ul className="olympiad-cards">
          {live.map((c) => {
            const phase = campaignPhase(c.starts_on, c.ends_on, now)
            return (
              <li key={c.id}>
                <Link to={`/campanhas/${c.id}`} className={`olympiad-card campaign-card is-${phase}`}>
                  <span className="olympiad-card-status">
                    {phase === 'open' && <span className="live-dot" aria-hidden="true" />}
                    {phase === 'open' ? 'Acontecendo' : 'Em breve'} · {daysLabel(c.starts_on, c.ends_on)}
                  </span>
                  <span className="olympiad-card-title">{c.title}</span>
                  {c.description && <span className="olympiad-card-desc">{c.description}</span>}
                  <span className="olympiad-card-meta mono">
                    {c.activities} {c.activities === 1 ? 'atividade' : 'atividades'} · {c.classes} {c.classes === 1 ? 'turma' : 'turmas'}
                    {c.organizer && ' · você organiza'}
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
            {past.map((c) => (
              <li key={c.id}>
                <Link to={`/campanhas/${c.id}`}>{c.title}</Link> <span className="muted">{daysLabel(c.starts_on, c.ends_on)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}

const plusDays = (day: string, n: number) => {
  const d = new Date(`${day}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

export function CampaignForm({
  classes,
  initial,
  onDone,
  onCancel,
}: {
  classes?: Array<{ id: string; name: string; section: string }>
  initial?: NewCampaign & { id: string }
  onDone: (id: string) => void
  onCancel: () => void
}) {
  const { api } = useAuth()
  const [today] = useState(() => localDay(Date.now()))
  const [title, setTitle] = useState(initial?.title ?? '')
  const [description, setDescription] = useState(initial?.description ?? '')
  const [place, setPlace] = useState(initial?.place ?? '')
  const [starts, setStarts] = useState(initial?.starts_on ?? plusDays(today, 7))
  const [ends, setEnds] = useState(initial?.ends_on ?? plusDays(today, 11))
  const [picked, setPicked] = useState<string[]>(classes?.length === 1 ? [classes[0].id] : [])
  const { busy, error, run } = useAction()

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    let id = initial?.id ?? ''
    const data = { title: title.trim(), description: description.trim(), place: place.trim(), starts_on: starts, ends_on: ends }
    const ok = await run(async () => {
      if (initial) await api!.updateCampaign(initial.id, data)
      else id = await api!.createCampaign(data, picked)
    })
    if (ok) onDone(id)
  }

  return (
    <form className="inline-form" onSubmit={submit}>
      <p className="form-title">{initial ? 'Dados da campanha' : 'Nova campanha'}</p>
      <label className="field">
        <span>Título</span>
        <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={140} required placeholder="ex.: Semana da Química 2027" />
      </label>
      <label className="field">
        <span>Descrição (opcional)</span>
        <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} maxLength={3000} placeholder="O tema do evento e o que o estudante ganha participando." />
      </label>
      <label className="field">
        <span>Local (opcional)</span>
        <input value={place} onChange={(e) => setPlace(e.target.value)} maxLength={200} placeholder="ex.: IFMA Campus Monte Castelo" />
      </label>
      <div className="composer-row">
        <label className="field">
          <span>Primeiro dia</span>
          <input type="date" value={starts} onChange={(e) => setStarts(e.target.value)} required />
        </label>
        <label className="field">
          <span>Último dia</span>
          <input type="date" value={ends} min={starts} onChange={(e) => setEnds(e.target.value)} required />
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
          <p className="field-help">Só quem está nas turmas participantes vê a campanha. Turmas de outros professores entram com o código de organizador.</p>
        </fieldset>
      )}
      {error && <ErrorNote>{error}</ErrorNote>}
      <div className="practice-actions">
        <button type="submit" className="btn btn-primary" disabled={busy || (classes ? picked.length === 0 : false)}>
          {busy ? 'Salvando…' : initial ? 'Salvar' : 'Criar campanha'}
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
    if (await run(async () => (id = await api!.joinCampaign(code)))) onDone(id)
  }
  return (
    <form className="inline-form" onSubmit={submit}>
      <p className="form-title">Organizar junto</p>
      <label className="field field-narrow">
        <span>Código de organizador</span>
        <input value={code} onChange={(e) => setCode(e.target.value)} className="mono" maxLength={12} required autoComplete="off" />
      </label>
      <p className="field-help">Quem criou a campanha encontra o código na aba Organizar. Depois de entrar, inclua as suas turmas.</p>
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
