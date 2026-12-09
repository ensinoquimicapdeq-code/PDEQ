import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Icon } from '../components/Icon'
import { QUESTION_BY_ID, TOPIC_BY_ID } from '../content'
import { averageScore, gradesCsv, hardestQuestions, summarizeAssignments, summarizeStudents, topicStats } from './analytics'
import { useClass } from './ClassContext'
import { Avatar } from './ui'

function scoreClass(v: number | null) {
  if (v === null) return 'cell-empty'
  if (v >= 70) return 'cell-good'
  if (v >= 50) return 'cell-mid'
  return 'cell-low'
}

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function DashboardTab() {
  const { cls, assignments, submissions, students } = useClass()
  const [now] = useState(() => Date.now())
  // Colunas da mais antiga para a mais recente, como num diário de classe.
  const ordered = useMemo(() => [...assignments].sort((a, b) => a.created_at.localeCompare(b.created_at)), [assignments])
  const perAssignment = useMemo(() => summarizeAssignments(ordered, submissions, students, now), [ordered, submissions, students, now])
  const perStudent = useMemo(
    () => summarizeStudents(ordered, submissions, students, now).sort((a, b) => a.student.full_name.localeCompare(b.student.full_name)),
    [ordered, submissions, students, now],
  )
  const topics = useMemo(() => topicStats(submissions, QUESTION_BY_ID), [submissions])
  const hardest = useMemo(() => hardestQuestions(submissions, QUESTION_BY_ID), [submissions])

  const delivered = submissions.length
  const expected = perAssignment.reduce((t, a) => t + a.students, 0)
  const average = averageScore(submissions)
  const missing = perAssignment.reduce((t, a) => t + a.missing, 0)
  const attention = perStudent.filter((s) => s.missing >= 2 || (s.average !== null && s.average < 50))

  if (!assignments.length || !students.length) {
    return (
      <div className="tab-panel">
        <div className="empty">
          <p className="empty-title">O painel aparece depois da primeira atividade.</p>
          <div className="empty-body">
            <p>
              {students.length
                ? 'Crie uma atividade na aba Atividades. Quando os estudantes entregarem, as notas, os temas com mais erros e quem precisa de atenção aparecem aqui.'
                : 'Ainda não há estudantes na turma. Compartilhe o código na aba Pessoas.'}
            </p>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="tab-panel dashboard">
      <div className="stat-row">
        <div className="stat">
          <span className="stat-value mono">{average === null ? '–' : `${average}%`}</span>
          <span className="stat-label">acerto médio nas entregas</span>
        </div>
        <div className="stat">
          <span className="stat-value mono">
            {delivered}/{expected}
          </span>
          <span className="stat-label">entregas feitas</span>
        </div>
        <div className="stat">
          <span className="stat-value mono">{missing}</span>
          <span className="stat-label">não entregues com prazo vencido</span>
        </div>
        <div className="stat">
          <span className="stat-value mono">{attention.length}</span>
          <span className="stat-label">estudantes pedindo atenção</span>
        </div>
      </div>

      {attention.length > 0 && (
        <section className="block">
          <h2 className="block-title">Quem precisa de atenção</h2>
          <p className="muted block-lead">Duas ou mais atividades sem entrega, ou média abaixo de 50%.</p>
          <ul className="attention-list">
            {attention.map((s) => (
              <li key={s.student.user_id}>
                <Avatar name={s.student.full_name} url={s.student.avatar_url} size={32} />
                <span className="attention-name">{s.student.full_name}</span>
                <span className="muted">
                  {s.average !== null ? `média ${s.average}%` : 'nenhuma entrega'}
                  {s.missing > 0 && ` · ${s.missing} sem entrega`}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="block">
        <div className="block-head">
          <h2 className="block-title">Notas por estudante</h2>
          <button
            type="button"
            className="btn btn-ghost btn-small"
            onClick={() => download(`notas-${cls.name.toLowerCase().replace(/[^a-z0-9]+/gi, '-')}.csv`, gradesCsv(ordered, perStudent))}
          >
            <Icon name="download" size={16} /> Baixar planilha (CSV)
          </button>
        </div>
        <div className="grade-scroll" tabIndex={0} role="region" aria-label="Tabela de notas, role para o lado">
          <table className="grade-table">
            <thead>
              <tr>
                <th scope="col">Estudante</th>
                {ordered.map((a) => (
                  <th key={a.id} scope="col">
                    <Link to={`/turmas/${cls.id}/atividades/${a.id}`}>{a.title}</Link>
                  </th>
                ))}
                <th scope="col">Média</th>
              </tr>
            </thead>
            <tbody>
              {perStudent.map((s) => (
                <tr key={s.student.user_id}>
                  <th scope="row">{s.student.full_name}</th>
                  {ordered.map((a) => {
                    const v = s.scores[a.id]
                    const sub = submissions.find((x) => x.assignment_id === a.id && x.student_id === s.student.user_id)
                    const overdue = a.due_at && now > Date.parse(a.due_at)
                    return (
                      <td key={a.id} className={`mono ${scoreClass(v)}`}>
                        {v !== null ? `${v}%` : sub ? <span className="cell-pending">avaliar</span> : overdue ? <span className="cell-missing">falta</span> : '·'}
                        {sub?.late && <span className="cell-late" title="Entregue com atraso">atraso</span>}
                      </td>
                    )
                  })}
                  <td className={`mono cell-avg ${scoreClass(s.average)}`}>{s.average === null ? '–' : `${s.average}%`}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="dash-grid">
        <section className="block">
          <h2 className="block-title">Acerto da turma por tema</h2>
          {topics.length === 0 ? (
            <p className="muted">Sem entregas ainda.</p>
          ) : (
            <ul className="topic-bars">
              {topics.map((t) => {
                const topic = TOPIC_BY_ID.get(t.topicId)
                return (
                  <li key={t.topicId} data-area={topic?.area}>
                    <span className="topic-bar-name">{topic?.title ?? t.topicId}</span>
                    <span className="topic-bar-track" aria-hidden="true">
                      <span className="topic-bar-fill" style={{ width: `${t.score}%` }} />
                    </span>
                    <span className="mono topic-bar-value">
                      {t.score}%<span className="visually-hidden"> de acerto em {t.answered} respostas</span>
                    </span>
                  </li>
                )
              })}
            </ul>
          )}
        </section>

        <section className="block">
          <h2 className="block-title">Questões que a turma mais errou</h2>
          <p className="muted block-lead">Bom roteiro para revisar na próxima aula.</p>
          {hardest.length === 0 ? (
            <p className="muted">Ninguém errou nada até agora.</p>
          ) : (
            <ol className="hard-list">
              {hardest.map((h) => (
                <li key={h.question.id}>
                  <p className="hard-prompt">{h.question.prompt}</p>
                  <p className="muted">
                    <span className="mono">
                      {h.wrong} de {h.answered}
                    </span>{' '}
                    erraram · certa: <strong>{h.question.options[h.question.answer]}</strong>
                    {h.commonWrong !== null && (
                      <>
                        {' '}
                        · erro mais comum: <em>{h.question.options[h.commonWrong]}</em>
                      </>
                    )}
                  </p>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>

      <section className="block">
        <h2 className="block-title">Por atividade</h2>
        <ul className="assignment-list">
          {[...perAssignment].reverse().map((s) => (
            <li key={s.assignment.id}>
              <Link to={`/turmas/${cls.id}/atividades/${s.assignment.id}`} className="assignment-row">
                <span className="assignment-main">
                  <span className="assignment-title">{s.assignment.title}</span>
                  <span className="muted">
                    {s.delivered} de {s.students} entregaram
                    {s.late > 0 && ` · ${s.late} com atraso`}
                    {s.missing > 0 && ` · ${s.missing} não entregaram`}
                  </span>
                </span>
                <span className={`status mono ${scoreClass(s.average)}`}>{s.average === null ? '–' : `${s.average}%`}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
