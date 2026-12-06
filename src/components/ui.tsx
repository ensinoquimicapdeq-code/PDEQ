import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { AREA_BY_ID, questionsOf, type AreaId, type Topic } from '../content'
import { masteryOf, type Progress } from '../domain/progress'
import { Icon } from './Icon'

export function PageHeader({
  eyebrow,
  title,
  lead,
  area,
  children,
}: {
  eyebrow?: ReactNode
  title: ReactNode
  lead?: ReactNode
  area?: AreaId
  children?: ReactNode
}) {
  return (
    <header className="page-header" data-area={area}>
      {eyebrow && <p className="eyebrow">{eyebrow}</p>}
      <h1>{title}</h1>
      {lead && <p className="lead">{lead}</p>}
      {children}
    </header>
  )
}

export function Meter({ value, label }: { value: number; label: string }) {
  return (
    <div className="meter" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={value} aria-label={label}>
      <span className="meter-fill" style={{ width: `${value}%` }} />
    </div>
  )
}

export function AreaTag({ area }: { area: AreaId }) {
  return (
    <span className="area-tag" data-area={area}>
      {AREA_BY_ID[area].short}
    </span>
  )
}

/** Cartão de tema no formato de etiqueta de frasco de reagente. */
export function TopicLabel({ topic, progress, index }: { topic: Topic; progress: Progress; index?: number }) {
  const m = masteryOf(progress, questionsOf(topic.id))
  const studied = Boolean(progress.studied[topic.id])
  return (
    <Link to={`/conteudos/${topic.id}`} className="reagent" data-area={topic.area}>
      <span className="reagent-band">
        <span>{AREA_BY_ID[topic.area].short}</span>
        {index !== undefined && <span className="mono">Nº {String(index).padStart(2, '0')}</span>}
      </span>
      <span className="reagent-body">
        <span className="reagent-title">{topic.title}</span>
        <span className="reagent-summary">{topic.summary}</span>
      </span>
      <span className="reagent-foot">
        <span className="mono reagent-meta">
          {studied ? 'Estudado' : `${topic.sections.length} seções`} · {m.total} questões
        </span>
        <Meter value={m.score} label={`Domínio em ${topic.title}`} />
        <span className="mono reagent-score">{m.answered ? `${m.score}%` : '—'}</span>
      </span>
    </Link>
  )
}

export function ButtonLink({
  to,
  children,
  variant = 'primary',
  icon,
}: {
  to: string
  children: ReactNode
  variant?: 'primary' | 'ghost'
  icon?: 'arrowRight' | 'play'
}) {
  return (
    <Link to={to} className={`btn btn-${variant}`}>
      {children}
      {icon && <Icon name={icon} size={18} />}
    </Link>
  )
}

export function EmptyState({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="empty">
      <p className="empty-title">{title}</p>
      <div className="empty-body">{children}</div>
    </div>
  )
}
