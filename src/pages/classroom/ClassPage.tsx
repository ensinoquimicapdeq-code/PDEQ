import { useState, type CSSProperties } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Icon, type IconName } from '../../components/Icon'
import { AssignmentsTab } from '../../classroom/Assignments'
import { useClass } from '../../classroom/ClassContext'
import { DashboardTab } from '../../classroom/Dashboard'
import { FeedTab } from '../../classroom/Feed'
import { MaterialsTab } from '../../classroom/Materials'
import { PeopleTab } from '../../classroom/People'
import { useLiveQuiz } from '../../classroom/live-quiz'
import { LiveQuizBanner, QuizTab } from '../../classroom/Quizzes'
import { ReviewsTab } from '../../classroom/Reviews'
import { pendingFor } from '../../classroom/lessons'
import { CopyButton } from '../../classroom/ui'
import { classColor } from '../../classroom/theme'
import { ClassShell } from './ClassShell'

type TabId = 'mural' | 'atividades' | 'quiz' | 'materiais' | 'avaliacao' | 'pessoas' | 'painel'

const TABS: Array<{ id: TabId; label: string; icon: IconName; teacherOnly?: boolean }> = [
  { id: 'mural', label: 'Mural', icon: 'megaphone' },
  { id: 'atividades', label: 'Atividades', icon: 'clipboard' },
  { id: 'quiz', label: 'Quiz', icon: 'bolt' },
  { id: 'materiais', label: 'Materiais', icon: 'book' },
  { id: 'avaliacao', label: 'Avaliação', icon: 'star' },
  { id: 'pessoas', label: 'Pessoas', icon: 'users' },
  { id: 'painel', label: 'Painel', icon: 'chart', teacherOnly: true },
]

export default function ClassPage() {
  return (
    <ClassShell>
      <ClassView />
    </ClassShell>
  )
}

function ClassView() {
  const { api, cls, isTeacher, assignments, submissions, me, lessons, myVotes } = useClass()
  const live = useLiveQuiz(api, cls.id)
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const [now] = useState(() => Date.now())
  const tabs = TABS.filter((t) => !t.teacherOnly || isTeacher)
  const requested = params.get('aba') as TabId | null
  const tab = tabs.find((t) => t.id === requested)?.id ?? 'mural'

  const pending = isTeacher
    ? 0
    : assignments.filter(
        (a) => !submissions.some((s) => s.assignment_id === a.id && s.student_id === me) && (!a.due_at || a.allow_late || Date.parse(a.due_at) > now),
      ).length
  const toReview = isTeacher || !lessons ? 0 : pendingFor(lessons, myVotes, now).count

  return (
    <div className="page class-page" style={{ '--class-color': classColor(cls.id) } as CSSProperties}>
      <header className="class-header">
        <Link to="/turmas" className="back-link">
          <Icon name="arrowLeft" size={16} /> Turmas
        </Link>
        <div className="class-banner">
          <div className="class-banner-text">
            <h1 className="class-title">{cls.name}</h1>
            {cls.section && <p className="class-banner-section">{cls.section}</p>}
            {cls.description && <p className="class-banner-desc">{cls.description}</p>}
            {cls.archived && <p className="tag">Arquivada</p>}
          </div>
          {isTeacher && (
            <div className="class-code">
              <span className="class-code-label">Código</span>
              <span className="mono class-code-value">{cls.code}</span>
              <CopyButton text={cls.code} label="Copiar" />
            </div>
          )}
        </div>
        <nav className="class-tabs" aria-label="Seções da turma">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              className="class-tab"
              aria-current={tab === t.id ? 'page' : undefined}
              onClick={() => setParams(t.id === 'mural' ? {} : { aba: t.id }, { replace: true })}
            >
              <Icon name={t.icon} size={18} />
              {t.label}
              {t.id === 'atividades' && pending > 0 && (
                <span className="tab-count mono" aria-label={`${pending} para fazer`}>
                  {pending}
                </span>
              )}
              {t.id === 'quiz' && live && <span className="live-dot" aria-label="ao vivo" />}
              {t.id === 'avaliacao' && toReview > 0 && (
                <span className="tab-count mono" aria-label={`${toReview} para responder`}>
                  {toReview}
                </span>
              )}
            </button>
          ))}
        </nav>
      </header>

      {live && <LiveQuizBanner live={live} classId={cls.id} isTeacher={isTeacher} />}

      {tab === 'mural' && <FeedTab />}
      {tab === 'atividades' && <AssignmentsTab onCreated={(id) => navigate(`/turmas/${cls.id}/atividades/${id}`)} />}
      {tab === 'quiz' && <QuizTab />}
      {tab === 'materiais' && <MaterialsTab />}
      {tab === 'avaliacao' && <ReviewsTab />}
      {tab === 'pessoas' && <PeopleTab />}
      {tab === 'painel' && <DashboardTab />}
    </div>
  )
}
