import { useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { Icon, type IconName } from '../components/Icon'
import { useLoad } from '../classroom/hooks'
import { ErrorNote, Loading } from '../classroom/ui'
import { Attendance, Report } from '../campaign/Attendance'
import { campaignPhase, daysLabel, duration } from '../campaign/logic'
import { Organize } from '../campaign/Organize'
import { Schedule } from '../campaign/Schedule'
import { RequireClassroom } from '../olympiad/ConsentForm'
import { useAuth } from '../services/auth'

export default function CampaignPage() {
  return (
    <RequireClassroom>
      <Campaign />
    </RequireClassroom>
  )
}

type Tab = 'programacao' | 'chamada' | 'relatorio' | 'organizar'
const TABS: Array<{ id: Tab; label: string; icon: IconName; organizer?: boolean }> = [
  { id: 'programacao', label: 'Programação', icon: 'calendar' },
  { id: 'chamada', label: 'Chamada', icon: 'check', organizer: true },
  { id: 'relatorio', label: 'Relatório', icon: 'chart', organizer: true },
  { id: 'organizar', label: 'Organizar', icon: 'gear', organizer: true },
]

function Campaign() {
  const { api } = useAuth()
  const { campaignId = '' } = useParams()
  const detail = useLoad(() => api!.campaign(campaignId), [api, campaignId])
  const [params, setParams] = useSearchParams()
  const [now] = useState(() => Date.now())

  if (detail.loading) return <div className="page"><Loading label="Abrindo a programação…" /></div>
  if (!detail.data) {
    return (
      <div className="page">
        <ErrorNote>{detail.error ?? 'Campanha não encontrada.'}</ErrorNote>
        <Link to="/campanhas" className="back-link">
          <Icon name="arrowLeft" size={16} /> Campanhas
        </Link>
      </div>
    )
  }
  const c = detail.data
  const tabs = TABS.filter((t) => !t.organizer || c.organizer)
  const tab = tabs.find((t) => t.id === params.get('aba'))?.id ?? 'programacao'
  const go = (id: Tab, extra: Record<string, string> = {}) => setParams(id === 'programacao' ? {} : { aba: id, ...extra }, { replace: true })
  const signed = c.activities.filter((a) => a.signed).length
  const attended = c.activities.filter((a) => a.attended).length

  return (
    <div className="page olympiad campaign">
      <Link to="/campanhas" className="back-link">
        <Icon name="arrowLeft" size={16} /> Campanhas
      </Link>
      <header className="olympiad-banner campaign-banner">
        <div className="olympiad-banner-text">
          <p className="olympiad-banner-when">
            {campaignPhase(c.starts_on, c.ends_on, now) === 'open' && <span className="live-dot" aria-hidden="true" />}
            {daysLabel(c.starts_on, c.ends_on)}
            {c.place && ` · ${c.place}`}
          </p>
          <h1 className="olympiad-title">{c.title}</h1>
          {c.description && <p className="olympiad-desc">{c.description}</p>}
          <p className="campaign-classes">{c.classes.map((k) => k.name).join(' · ')}</p>
        </div>
        {c.me.student && (
          <div className="badge-card" aria-label="Sua participação">
            <span className="badge-hole" aria-hidden="true" />
            <p className="badge-label">Sua participação</p>
            <dl>
              <div>
                <dt>Inscrições</dt>
                <dd className="mono">{signed}</dd>
              </div>
              <div>
                <dt>Presenças</dt>
                <dd className="mono">{attended}</dd>
              </div>
            </dl>
            <p className="badge-hours mono">{duration(c.me.minutes)}</p>
            <p className="badge-foot">de presença registrada</p>
          </div>
        )}
      </header>

      {tabs.length > 1 && (
        <nav className="class-tabs" aria-label="Seções da campanha">
          {tabs.map((t) => (
            <button key={t.id} type="button" className="class-tab" aria-current={tab === t.id ? 'page' : undefined} onClick={() => go(t.id)}>
              <Icon name={t.icon} size={18} />
              {t.label}
            </button>
          ))}
        </nav>
      )}

      {tab === 'programacao' && <Schedule c={c} now={now} reload={detail.reload} onCall={(id) => go('chamada', { atividade: id })} />}
      {tab === 'chamada' && <Attendance c={c} now={now} initial={params.get('atividade')} reload={detail.reload} />}
      {tab === 'relatorio' && <Report c={c} />}
      {tab === 'organizar' && <Organize c={c} reload={detail.reload} />}
    </div>
  )
}
