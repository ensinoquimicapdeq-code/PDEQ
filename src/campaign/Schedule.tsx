import { useState } from 'react'
import { Icon } from '../components/Icon'
import { useAction } from '../classroom/hooks'
import type { CampaignActivity, CampaignDetail } from '../classroom/types'
import { ErrorNote } from '../classroom/ui'
import { localDay } from '../olympiad/logic'
import { useAuth } from '../services/auth'
import { KINDS, activityState, byDay, clashWith, clock, duration, minutesBetween } from './logic'

const plusDays = (day: string, n: number) => {
  const d = new Date(`${day}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

function daysOf(starts: string, ends: string): string[] {
  const out: string[] = []
  for (let d = starts; d <= ends && out.length < 61; d = plusDays(d, 1)) out.push(d)
  return out
}

const asDate = (day: string) => new Date(`${day}T12:00:00Z`)
const weekdayShort = (day: string) => asDate(day).toLocaleDateString('pt-BR', { weekday: 'short', timeZone: 'UTC' }).replace('.', '')
const monthShort = (day: string) => asDate(day).toLocaleDateString('pt-BR', { month: 'short', timeZone: 'UTC' }).replace('.', '')

/** Programação do evento: uma faixa de dias e, em cada dia, as atividades na ordem do horário. */
export function Schedule({
  c,
  now,
  reload,
  onCall,
}: {
  c: CampaignDetail
  now: number
  reload: () => Promise<void>
  onCall: (activityId: string) => void
}) {
  const days = daysOf(c.starts_on, c.ends_on)
  const groups = new Map(byDay(c.activities).map((g) => [g.day, g.items]))
  const today = localDay(now)
  const [day, setDay] = useState(() => (days.includes(today) ? today : (days.find((d) => groups.has(d)) ?? days[0])))
  const [onlyMine, setOnlyMine] = useState(false)
  const mine = c.activities.filter((a) => a.signed)

  if (!c.activities.length) {
    return (
      <div className="empty">
        <p className="empty-title">A programação ainda está vazia.</p>
        <div className="empty-body">
          <p>{c.organizer ? 'Inclua palestras, oficinas e seminários na aba Organizar.' : 'Os professores ainda estão montando a programação.'}</p>
        </div>
      </div>
    )
  }

  const list = onlyMine ? byDay(c.activities.filter((a) => a.signed || a.attended)) : [{ day, items: groups.get(day) ?? [] }]

  return (
    <div className="schedule">
      <div className="schedule-top">
        {!onlyMine && (
          <div className="day-strip" role="tablist" aria-label="Dias do evento">
            {days.map((d) => {
              const n = groups.get(d)?.length ?? 0
              return (
                <button
                  key={d}
                  type="button"
                  role="tab"
                  aria-selected={d === day}
                  className={`day-tab${d === today ? ' is-today' : ''}${n ? '' : ' is-empty'}`}
                  onClick={() => setDay(d)}
                >
                  <span className="day-week">{d === today ? 'hoje' : weekdayShort(d)}</span>
                  <span className="day-num">{d.slice(8)}</span>
                  <span className="day-count mono">
                    {n ? `${n} ${n === 1 ? 'atividade' : 'atividades'}` : monthShort(d)}
                  </span>
                </button>
              )
            })}
          </div>
        )}
        {c.me.student && (
          <label className="switch">
            <input type="checkbox" checked={onlyMine} onChange={(e) => setOnlyMine(e.target.checked)} />
            Só as minhas
          </label>
        )}
      </div>

      {list.every((g) => !g.items.length) && (
        <p className="muted schedule-none">{onlyMine ? 'Você ainda não se inscreveu em nenhuma atividade.' : 'Nada marcado para este dia.'}</p>
      )}
      {list.map((g) =>
        g.items.length ? (
          <section key={g.day} className="schedule-day">
            {onlyMine && <h2 className="schedule-day-title">{asDate(g.day).toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit', timeZone: 'UTC' })}</h2>}
            <ol className="act-list">
              {g.items.map((a) => (
                <ActivityItem key={a.id} a={a} c={c} now={now} clash={a.signed ? undefined : clashWith(a, mine)} reload={reload} onCall={onCall} />
              ))}
            </ol>
          </section>
        ) : null,
      )}
    </div>
  )
}

function ActivityItem({
  a,
  c,
  now,
  clash,
  reload,
  onCall,
}: {
  a: CampaignActivity
  c: CampaignDetail
  now: number
  clash: CampaignActivity | undefined
  reload: () => Promise<void>
  onCall: (id: string) => void
}) {
  const { api } = useAuth()
  const { busy, error, run } = useAction()
  const state = activityState(a, now)
  const free = a.capacity === null ? null : Math.max(0, a.capacity - a.taken)
  const toggle = (on: boolean) =>
    run(async () => {
      await api!.signUpActivity(a.id, on)
      await reload()
    })

  return (
    <li className={`act kind-${a.kind} is-${state}${a.signed ? ' is-signed' : ''}${a.attended ? ' is-attended' : ''}`}>
      <div className="act-time mono">
        <span>{clock(a.starts_at)}</span>
        <span className="act-time-end">{clock(a.ends_at)}</span>
      </div>
      <article className="act-card">
        <p className="act-kind">
          <span>{KINDS[a.kind]}</span>
          <span className="act-dur mono">{duration(minutesBetween(a.starts_at, a.ends_at))}</span>
          {state === 'started' && (
            <span className="act-live">
              <span className="live-dot" aria-hidden="true" /> acontecendo agora
            </span>
          )}
        </p>
        <h3 className="act-title">{a.title}</h3>
        {(a.speaker || a.place) && (
          <p className="act-meta">
            {a.speaker && <span>{a.speaker}</span>}
            {a.place && (
              <span>
                <Icon name="pin" size={14} /> {a.place}
              </span>
            )}
          </p>
        )}
        {a.description && <p className="act-desc">{a.description}</p>}

        <div className="act-foot">
          <span className="act-seats mono">
            {c.organizer
              ? `${a.taken} ${a.taken === 1 ? 'inscrito' : 'inscritos'}${a.capacity !== null ? ` de ${a.capacity}` : ''}${a.present ? ` · ${a.present} ${a.present === 1 ? 'presente' : 'presentes'}` : ''}`
              : free === null
                ? 'vagas livres'
                : free === 0
                  ? 'esgotada'
                  : `${free} de ${a.capacity} ${free === 1 ? 'vaga' : 'vagas'}`}
          </span>

          {c.me.student && (
            <div className="act-actions">
              {a.attended && (
                <span className="tag tag-done">
                  <Icon name="check" size={14} /> Presença confirmada
                </span>
              )}
              {!a.attended && a.signed && <span className="tag tag-signed">Inscrito</span>}
              {a.signed && !a.attended && (state === 'open' || state === 'full') && (
                <button type="button" className="btn btn-ghost btn-small" disabled={busy} onClick={() => toggle(false)}>
                  Cancelar inscrição
                </button>
              )}
              {!a.signed && !a.attended && state === 'open' && (
                <button type="button" className="btn btn-primary btn-small" disabled={busy || Boolean(clash)} onClick={() => toggle(true)}>
                  Inscrever-se
                </button>
              )}
              {!a.signed && !a.attended && state === 'full' && <span className="tag">Vagas esgotadas</span>}
            </div>
          )}
          {c.organizer && now >= Date.parse(a.starts_at) - 3_600_000 && (
            <button type="button" className="btn btn-ghost btn-small" onClick={() => onCall(a.id)}>
              <Icon name="check" size={16} /> Fazer chamada
            </button>
          )}
        </div>
        {clash && state === 'open' && !a.attended && (
          <p className="act-clash">Mesmo horário de “{clash.title}”, em que você já está inscrito. Cancele aquela para trocar.</p>
        )}
        {error && <ErrorNote>{error}</ErrorNote>}
      </article>
    </li>
  )
}
