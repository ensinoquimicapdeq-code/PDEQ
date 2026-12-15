import { useState, type FormEvent } from 'react'
import { Icon } from '../components/Icon'
import { useAction, useLoad } from '../classroom/hooks'
import type { ActivityKind, CampaignActivity, CampaignDetail } from '../classroom/types'
import { CopyButton, ErrorNote } from '../classroom/ui'
import { CampaignForm } from '../pages/CampaignsPage'
import { useAuth } from '../services/auth'
import { KINDS, byDay, clock, weekdayLabel } from './logic'

/** Aba Organizar: programação, turmas, código e dados da campanha. */
export function Organize({ c, reload }: { c: CampaignDetail; reload: () => Promise<void> }) {
  const { api } = useAuth()
  const [editing, setEditing] = useState(false)
  const [activity, setActivity] = useState<CampaignActivity | 'new' | null>(null)
  const { busy, error, run } = useAction()
  const mine = useLoad(async () => (await api!.myClasses()).filter((k) => k.role === 'teacher' && !k.archived), [api])
  const included = new Set(c.classes.map((k) => k.id))
  const mineIds = new Set((mine.data ?? []).map((k) => k.id))
  const others = mine.data ? c.classes.filter((k) => !mineIds.has(k.id)) : []

  if (activity) {
    return (
      <ActivityEditor
        c={c}
        activity={activity === 'new' ? null : activity}
        onClose={async (saved) => {
          setActivity(null)
          if (saved) await reload()
        }}
      />
    )
  }

  return (
    <div className="organize">
      <section className="organize-block">
        <div className="organize-head">
          <h2 className="block-title">Programação</h2>
          <button type="button" className="btn btn-primary btn-small" onClick={() => setActivity('new')}>
            <Icon name="plus" size={16} /> Nova atividade
          </button>
        </div>
        {c.activities.length === 0 ? (
          <p className="muted">Nenhuma atividade ainda. Cada uma tem tipo, horário, local, quem apresenta e, se quiser, limite de vagas.</p>
        ) : (
          byDay(c.activities).map((g) => (
            <div key={g.day} className="organize-day">
              <h3 className="organize-day-title">{weekdayLabel(g.day)}</h3>
              <ul className="organize-rounds">
                {g.items.map((a) => (
                  <li key={a.id}>
                    <span className="organize-time mono">{clock(a.starts_at)}</span>
                    <span className="organize-round-text">
                      <strong>{a.title}</strong>
                      <span className="muted">
                        {KINDS[a.kind]} · {a.taken} {a.taken === 1 ? 'inscrito' : 'inscritos'}
                        {a.capacity !== null && ` de ${a.capacity}`}
                      </span>
                    </span>
                    <button type="button" className="btn btn-ghost btn-small" onClick={() => setActivity(a)}>
                      Editar
                    </button>
                    <button
                      type="button"
                      className="icon-btn"
                      aria-label={`Apagar ${a.title}`}
                      onClick={() =>
                        window.confirm(`Apagar "${a.title}" com as inscrições e presenças dela?`) &&
                        run(async () => {
                          await api!.deleteActivity(a.id)
                          await reload()
                        })
                      }
                    >
                      <Icon name="trash" size={18} />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))
        )}
      </section>

      <section className="organize-block">
        <h2 className="block-title">Turmas</h2>
        {others.length > 0 && (
          <>
            <p className="muted">Turmas de outros professores:</p>
            <ul className="organize-classes">
              {others.map((k) => (
                <li key={k.id}>
                  <strong>{k.name}</strong> <span className="muted">{k.section}</span>
                </li>
              ))}
            </ul>
          </>
        )}
        {mine.data && mine.data.length > 0 && (
          <fieldset className="field">
            <legend>Suas turmas nesta campanha</legend>
            {mine.data.map((k) => (
              <label key={k.id} className="check">
                <input
                  type="checkbox"
                  checked={included.has(k.id)}
                  disabled={busy}
                  onChange={(e) =>
                    run(async () => {
                      await api!.setCampaignClass(c.id, k.id, e.target.checked)
                      await reload()
                    })
                  }
                />
                <span>
                  {k.name} <span className="muted">{k.section}</span>
                </span>
              </label>
            ))}
          </fieldset>
        )}
        {c.code && (
          <div className="organize-code">
            <p>
              Para outro professor organizar junto e incluir as turmas dele, passe o código de organizador. Ele entra em{' '}
              <strong>Campanhas › Organizar com código</strong>.
            </p>
            <span className="mono organize-code-value">{c.code}</span>
            <CopyButton text={c.code} label="Copiar código" />
          </div>
        )}
        <p className="muted">Organizadores: {c.organizers.join(', ')}.</p>
      </section>

      <section className="organize-block">
        <h2 className="block-title">Dados</h2>
        {editing ? (
          <CampaignForm
            initial={c}
            onCancel={() => setEditing(false)}
            onDone={async () => {
              setEditing(false)
              await reload()
            }}
          />
        ) : (
          <div className="practice-actions">
            <button type="button" className="btn btn-ghost btn-small" onClick={() => setEditing(true)}>
              Editar título, local e dias
            </button>
            {c.creator && (
              <button
                type="button"
                className="btn btn-danger btn-small"
                onClick={() =>
                  window.confirm('Apagar a campanha com toda a programação, inscrições e presenças?') &&
                  run(async () => {
                    await api!.deleteCampaign(c.id)
                    window.location.assign(`${import.meta.env.BASE_URL}campanhas`)
                  })
                }
              >
                <Icon name="trash" size={16} /> Apagar campanha
              </button>
            )}
          </div>
        )}
      </section>
      {error && <ErrorNote>{error}</ErrorNote>}
    </div>
  )
}

/** "2026-12-14" + "08:30" (horário de São Luís) -> ISO */
const toIso = (day: string, hm: string) => new Date(`${day}T${hm}:00-03:00`).toISOString()
const hmOf = (iso: string) => clock(iso)

function ActivityEditor({ c, activity, onClose }: { c: CampaignDetail; activity: CampaignActivity | null; onClose: (saved: boolean) => void }) {
  const { api } = useAuth()
  const [kind, setKind] = useState<ActivityKind>(activity?.kind ?? 'palestra')
  const [title, setTitle] = useState(activity?.title ?? '')
  const [speaker, setSpeaker] = useState(activity?.speaker ?? '')
  const [place, setPlace] = useState(activity?.place ?? c.place)
  const [description, setDescription] = useState(activity?.description ?? '')
  const [day, setDay] = useState(() => {
    if (activity) return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Fortaleza' }).format(new Date(activity.starts_at))
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Fortaleza' }).format(new Date())
    return today >= c.starts_on && today <= c.ends_on ? today : c.starts_on
  })
  const [starts, setStarts] = useState(activity ? hmOf(activity.starts_at) : '08:00')
  const [ends, setEnds] = useState(activity ? hmOf(activity.ends_at) : '10:00')
  const [limited, setLimited] = useState(activity ? activity.capacity !== null : false)
  const [capacity, setCapacity] = useState(String(activity?.capacity ?? 40))
  const { busy, error, run } = useAction()

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const ok = await run(() =>
      api!.saveActivity(c.id, activity?.id ?? null, {
        kind,
        title: title.trim(),
        speaker: speaker.trim(),
        place: place.trim(),
        description: description.trim(),
        starts_at: toIso(day, starts),
        ends_at: toIso(day, ends),
        capacity: limited ? Number(capacity) : null,
      }),
    )
    if (ok) onClose(true)
  }

  return (
    <form className="inline-form round-editor" onSubmit={submit}>
      <p className="form-title">{activity ? 'Editar atividade' : 'Nova atividade'}</p>
      <fieldset className="field">
        <legend>Tipo</legend>
        <div className="chip-row" role="radiogroup" aria-label="Tipo">
          {(Object.keys(KINDS) as ActivityKind[]).map((k) => (
            <button key={k} type="button" role="radio" aria-checked={kind === k} className="chip" onClick={() => setKind(k)}>
              {KINDS[k]}
            </button>
          ))}
        </div>
      </fieldset>
      <label className="field">
        <span>Título</span>
        <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={140} required placeholder="ex.: Química forense: como a perícia trabalha" />
      </label>
      <div className="composer-row">
        <label className="field">
          <span>Quem apresenta (opcional)</span>
          <input value={speaker} onChange={(e) => setSpeaker(e.target.value)} maxLength={200} placeholder="Nome, cargo ou turma" />
        </label>
        <label className="field">
          <span>Local (opcional)</span>
          <input value={place} onChange={(e) => setPlace(e.target.value)} maxLength={200} placeholder="ex.: Auditório" />
        </label>
      </div>
      <div className="composer-row time-row">
        <label className="field">
          <span>Dia</span>
          <input type="date" value={day} min={c.starts_on} max={c.ends_on} onChange={(e) => setDay(e.target.value)} required />
        </label>
        <label className="field">
          <span>Começa</span>
          <input type="time" value={starts} onChange={(e) => setStarts(e.target.value)} required />
        </label>
        <label className="field">
          <span>Termina</span>
          <input type="time" value={ends} onChange={(e) => setEnds(e.target.value)} required />
        </label>
      </div>
      <p className="field-help">Horário de São Luís. A presença nesta atividade vale a duração dela no relatório de horas.</p>
      <label className="field">
        <span>Descrição (opcional)</span>
        <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} maxLength={2000} placeholder="O que vai acontecer e o que levar." />
      </label>
      <div className="composer-row">
        <label className="switch">
          <input type="checkbox" checked={limited} onChange={(e) => setLimited(e.target.checked)} />
          Limitar vagas
        </label>
        {limited && (
          <label className="field field-narrow">
            <span>Vagas</span>
            <input type="number" min={Math.max(1, activity?.taken ?? 1)} max={2000} value={capacity} onChange={(e) => setCapacity(e.target.value)} required />
          </label>
        )}
      </div>
      {error && <ErrorNote>{error}</ErrorNote>}
      <div className="practice-actions">
        <button type="submit" className="btn btn-primary" disabled={busy || !title.trim()}>
          {busy ? 'Salvando…' : 'Salvar atividade'}
        </button>
        <button type="button" className="btn btn-ghost" onClick={() => onClose(false)}>
          Cancelar
        </button>
      </div>
    </form>
  )
}
