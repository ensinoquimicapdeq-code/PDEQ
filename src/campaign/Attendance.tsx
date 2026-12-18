import { useState } from 'react'
import { Icon } from '../components/Icon'
import { useAction, useLoad } from '../classroom/hooks'
import type { CampaignDetail } from '../classroom/types'
import { ErrorNote, Loading } from '../classroom/ui'
import { useAuth } from '../services/auth'
import { KINDS, clock, duration, reportCsv, weekdayLabel } from './logic'
import { localDay } from '../olympiad/logic'

const HOUR = 3_600_000

/** Chamada de uma atividade: inscritos primeiro, e quem veio sem inscrição também pode ser marcado. */
export function Attendance({
  c,
  now,
  initial,
  reload,
}: {
  c: CampaignDetail
  now: number
  initial: string | null
  reload: () => Promise<void>
}) {
  const { api } = useAuth()
  const callable = c.activities.filter((a) => now >= Date.parse(a.starts_at) - HOUR)
  const [aid, setAid] = useState(() => {
    if (initial && callable.some((a) => a.id === initial)) return initial
    // a que está acontecendo, senão a última que já começou
    return [...callable].reverse().find((a) => now < Date.parse(a.ends_at))?.id ?? callable.at(-1)?.id ?? ''
  })
  const [query, setQuery] = useState('')
  const list = useLoad(async () => (aid ? api!.attendance(aid) : []), [api, aid])
  const { error, run } = useAction()
  const [pending, setPending] = useState<Set<string>>(() => new Set())

  if (!callable.length) {
    return (
      <div className="empty">
        <p className="empty-title">Nenhuma chamada aberta ainda.</p>
        <div className="empty-body">
          <p>A chamada de cada atividade abre uma hora antes do horário dela.</p>
        </div>
      </div>
    )
  }

  const rows = list.data ?? []
  const q = query.trim().toLowerCase()
  const shown = q ? rows.filter((r) => r.name.toLowerCase().includes(q) || r.class.toLowerCase().includes(q)) : rows
  const signed = rows.filter((r) => r.signed)
  const present = rows.filter((r) => r.attended)

  const mark = (uid: string, on: boolean) =>
    run(async () => {
      setPending((p) => new Set(p).add(uid))
      try {
        await api!.setAttendance(aid, uid, on)
        list.setData((prev) => prev && prev.map((r) => (r.user_id === uid ? { ...r, attended: on } : r)))
        void reload()
      } finally {
        setPending((p) => {
          const next = new Set(p)
          next.delete(uid)
          return next
        })
      }
    })

  return (
    <div className="attendance">
      <label className="field">
        <span>Atividade</span>
        <select value={aid} onChange={(e) => setAid(e.target.value)}>
          {callable.map((a) => (
            <option key={a.id} value={a.id}>
              {weekdayLabel(localDay(a.starts_at))} · {clock(a.starts_at)} · {KINDS[a.kind]}: {a.title}
            </option>
          ))}
        </select>
      </label>

      <div className="attendance-head">
        <p className="attendance-count">
          <strong className="mono">{present.length}</strong> {present.length === 1 ? 'presente' : 'presentes'}
          <span className="muted">
            {' '}
            · {signed.length} {signed.length === 1 ? 'inscrito' : 'inscritos'}
          </span>
        </p>
        <label className="field attendance-search">
          <span className="visually-hidden">Buscar estudante</span>
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar por nome ou turma" />
        </label>
      </div>

      {error && <ErrorNote>{error}</ErrorNote>}
      {list.loading && <Loading />}
      {list.error && <ErrorNote>{list.error}</ErrorNote>}
      {list.data && (
        <ul className="roll">
          {shown.map((r) => (
            <li key={r.user_id} className={r.attended ? 'is-present' : undefined}>
              <label className="roll-row">
                <input type="checkbox" checked={r.attended} disabled={pending.has(r.user_id)} onChange={(e) => mark(r.user_id, e.target.checked)} />
                <span className="roll-name">
                  <strong>{r.name}</strong>
                  <span className="muted">{r.class}</span>
                </span>
                {!r.signed && <span className="tag">sem inscrição</span>}
              </label>
            </li>
          ))}
          {!shown.length && <li className="muted roll-none">Ninguém com esse nome.</li>}
        </ul>
      )}
      <p className="muted attendance-note">
        Marque quem estava presente. Quem veio sem se inscrever também conta; desmarcar tira a presença e as horas.
      </p>
    </div>
  )
}

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

const slug = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

/** Horas de presença por estudante, para certificados e horas complementares. */
export function Report({ c }: { c: CampaignDetail }) {
  const { api } = useAuth()
  const report = useLoad(() => api!.campaignReport(c.id), [api, c.id])
  if (report.loading) return <Loading />
  if (report.error) return <ErrorNote>{report.error}</ErrorNote>
  const rows = report.data!
  const went = rows.filter((r) => r.attended > 0)
  const total = rows.reduce((t, r) => t + r.minutes, 0)

  return (
    <div className="report">
      <div className="report-head">
        <p>
          <strong className="mono">{went.length}</strong> de {rows.length} estudantes participaram · <span className="mono">{duration(total)}</span> de presença no total
        </p>
        <button type="button" className="btn btn-ghost btn-small" onClick={() => download(`${slug(c.title) || 'campanha'}-presencas.csv`, reportCsv(rows))}>
          <Icon name="download" size={16} /> Baixar planilha
        </button>
      </div>
      <div className="table-wrap">
        <table className="data-table report-table">
          <thead>
            <tr>
              <th scope="col">Estudante</th>
              <th scope="col">Turma</th>
              <th scope="col" className="num">Inscrições</th>
              <th scope="col" className="num">Presenças</th>
              <th scope="col" className="num">Horas</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.name + i} className={r.attended ? undefined : 'is-absent'}>
                <th scope="row">{r.name}</th>
                <td>{r.class}</td>
                <td className="num mono">{r.signed}</td>
                <td className="num mono">{r.attended}</td>
                <td className="num mono">{r.minutes ? duration(r.minutes) : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="muted">As horas somam a duração das atividades em que o estudante teve presença marcada.</p>
    </div>
  )
}
