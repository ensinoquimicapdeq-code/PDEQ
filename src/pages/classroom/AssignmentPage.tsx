import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Icon } from '../../components/Icon'
import { QuestionCard } from '../../components/QuestionCard'
import { PageHeader } from '../../components/ui'
import { AttachPicker } from '../../classroom/AttachPicker'
import { STATUS_LABEL, averageScore, statusOf } from '../../classroom/analytics'
import { useClass } from '../../classroom/ClassContext'
import { PostLinks, RichBody } from '../../classroom/Feed'
import { uploadAll } from '../../classroom/files'
import type { Assignment, AssignmentKind, LinkItem, Submission, SubmissionAnswer } from '../../classroom/types'
import { Avatar, ErrorNote, Time } from '../../classroom/ui'
import { formatDue, useAction } from '../../classroom/hooks'
import { QUESTION_BY_ID, TOPIC_BY_ID, type Question } from '../../content'
import { prepareQuestion, seededRng, shuffle, type PreparedQuestion } from '../../domain/quiz'
import { ClassShell } from './ClassShell'

export default function AssignmentPage() {
  return (
    <ClassShell>
      <AssignmentView />
    </ClassShell>
  )
}

const KIND_LABEL: Record<AssignmentKind, string> = {
  exercicios: 'Lista de exercícios',
  simulado: 'Simulado',
  tarefa: 'Tarefa',
}

function hash(s: string): number {
  let h = 2166136261
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  return h >>> 0
}

function questionsOf(a: Assignment): Question[] {
  return a.question_ids.map((id) => QUESTION_BY_ID.get(id)).filter((q): q is Question => Boolean(q))
}

/** Sem embaralhar: usado para mostrar uma entrega na ordem original. */
const asIs = (q: Question): PreparedQuestion => ({ question: q, order: q.options.map((_, i) => i) })

function AssignmentView() {
  const { assignmentId = '' } = useParams()
  const { cls, assignments, isTeacher } = useClass()
  const a = assignments.find((x) => x.id === assignmentId)

  if (!a) {
    return (
      <div className="page">
        <PageHeader eyebrow={cls.name} title="Atividade não encontrada" lead="Ela pode ter sido apagada pelo professor." />
        <Link to={`/turmas/${cls.id}?aba=atividades`} className="btn btn-primary">
          Ver atividades da turma
        </Link>
      </div>
    )
  }

  const topics = a.topic_ids.map((id) => TOPIC_BY_ID.get(id)).filter(Boolean)
  return (
    <div className="page assignment-page">
      <Link to={`/turmas/${cls.id}?aba=atividades`} className="back-link">
        <Icon name="arrowLeft" size={16} /> {cls.name}
      </Link>
      <PageHeader eyebrow={KIND_LABEL[a.kind]} title={a.title}>
        <dl className="assignment-facts">
          <div>
            <dt>Entrega</dt>
            <dd>{formatDue(a.due_at)}</dd>
          </div>
          {a.kind === 'tarefa' ? (
            <div>
              <dt>Nota</dt>
              <dd>0 a 100, dada pelo professor</dd>
            </div>
          ) : (
            <div>
              <dt>Questões</dt>
              <dd className="mono">{a.question_ids.length}</dd>
            </div>
          )}
          <div>
            <dt>Atraso</dt>
            <dd>{a.allow_late ? 'aceito, fica marcado' : 'não aceito'}</dd>
          </div>
        </dl>
        {topics.length > 0 && (
          <p className="assignment-topics">
            {topics.map((t) => (
              <Link key={t!.id} to={`/conteudos/${t!.id}`} className="topic-chip" data-area={t!.area}>
                {t!.title}
              </Link>
            ))}
          </p>
        )}
      </PageHeader>
      {a.instructions && (
        <div className="assignment-instructions">
          <RichBody text={a.instructions} />
        </div>
      )}
      {a.links?.length || a.attachments?.length ? (
        <div className="assignment-resources">
          <PostLinks links={a.links ?? []} attachments={a.attachments ?? []} />
        </div>
      ) : null}
      {isTeacher ? <TeacherView a={a} /> : <StudentView a={a} />}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Estudante                                                           */
/* ------------------------------------------------------------------ */

function StudentView({ a }: { a: Assignment }) {
  const { submissions, me } = useClass()
  const mine = submissions.find((s) => s.assignment_id === a.id && s.student_id === me)
  const [now] = useState(() => Date.now())
  if (a.kind === 'tarefa' && mine) return <TaskDelivered sub={mine} />
  if (mine) return <SubmissionResult a={a} sub={mine} />
  if (statusOf(a, undefined, now) === 'perdida') {
    return (
      <div className="empty">
        <p className="empty-title">O prazo terminou.</p>
        <div className="empty-body">
          <p>Esta atividade não aceita entrega atrasada. Se precisar, fale com o professor: ele pode liberar uma nova chance.</p>
        </div>
      </div>
    )
  }
  const late = Boolean(a.due_at && now > Date.parse(a.due_at))
  if (a.kind === 'tarefa') return <TaskForm a={a} late={late} />
  return <AnswerForm a={a} late={late} />
}

function TaskForm({ a, late }: { a: Assignment; late: boolean }) {
  const { api, cls, reloadAssignments } = useClass()
  const [note, setNote] = useState('')
  const [files, setFiles] = useState<File[]>([])
  const [links, setLinks] = useState<LinkItem[]>([])
  const { busy, error, run } = useAction()
  const empty = !note.trim() && !files.length && !links.length

  const send = async (e: FormEvent) => {
    e.preventDefault()
    const ok = await run(async () => {
      const attachments = await uploadAll(api, cls.id, files, true)
      try {
        await api.submitTask(a.id, { note: note.trim(), links, attachments })
      } catch (err) {
        await api.removeFiles(attachments.map((x) => x.path))
        throw err
      }
    })
    if (ok) {
      await reloadAssignments()
      window.scrollTo({ top: 0 })
    }
  }

  return (
    <form className="task-card" onSubmit={send}>
      <h2 className="task-card-title">Seu trabalho</h2>
      {late && <p className="note-late">O prazo já passou. Sua entrega será aceita, marcada como atrasada.</p>}
      <AttachPicker files={files} onFiles={setFiles} links={links} onLinks={setLinks} />
      <label className="field">
        <span>Comentário para o professor (opcional)</span>
        <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} maxLength={3000} />
      </label>
      {error && <ErrorNote>{error}</ErrorNote>}
      <button type="submit" className="btn btn-primary" disabled={busy || empty}>
        <Icon name="send" size={18} /> {busy ? 'Entregando…' : 'Entregar'}
      </button>
    </form>
  )
}

/** O que o aluno entregou numa tarefa, com a nota e o retorno quando houver. */
function TaskDelivered({ sub, studentName }: { sub: Submission; studentName?: string }) {
  const { api, me, reloadAssignments } = useClass()
  const { busy, error, run } = useAction()
  const graded = sub.score !== null
  const own = sub.student_id === me
  return (
    <div className="task-card">
      <div className="task-card-head">
        <h2 className="task-card-title">{studentName ?? 'Seu trabalho'}</h2>
        <span className={`status ${graded ? 'status-entregue' : 'status-pendente'}`}>{graded ? `${sub.score}/100` : 'Aguardando nota'}</span>
      </div>
      <p className="muted">
        Entregue <Time iso={sub.submitted_at} />
        {sub.late && ' · com atraso'}
      </p>
      {sub.note && <RichBody text={sub.note} />}
      <PostLinks links={sub.links ?? []} attachments={sub.attachments ?? []} />
      {graded && sub.feedback && (
        <div className="task-feedback">
          <p className="mono side-label">Retorno do professor</p>
          <RichBody text={sub.feedback} />
        </div>
      )}
      {own && !graded && (
        <button
          type="button"
          className="btn btn-ghost btn-small"
          disabled={busy}
          onClick={() =>
            run(async () => {
              await api.cancelTask(sub.id)
              await api.removeFiles((sub.attachments ?? []).map((f) => f.path))
              await reloadAssignments()
            })
          }
        >
          Cancelar envio
        </button>
      )}
      {error && <ErrorNote>{error}</ErrorNote>}
    </div>
  )
}

function GradeForm({ sub }: { sub: Submission }) {
  const { api, reloadAssignments } = useClass()
  const [score, setScore] = useState(sub.score === null ? '' : String(sub.score))
  const [feedback, setFeedback] = useState(sub.feedback ?? '')
  const { busy, error, run } = useAction()
  const value = Number(score)
  const valid = score.trim() !== '' && Number.isFinite(value) && value >= 0 && value <= 100
  return (
    <form
      className="grade-form"
      onSubmit={(e) => {
        e.preventDefault()
        void run(async () => {
          await api.gradeTask(sub.id, Math.round(value), feedback.trim())
          await reloadAssignments()
        })
      }}
    >
      <label className="field field-narrow">
        <span>Nota (0 a 100)</span>
        <input type="number" min={0} max={100} inputMode="numeric" value={score} onChange={(e) => setScore(e.target.value)} required />
      </label>
      <label className="field">
        <span>Retorno para o aluno (opcional)</span>
        <textarea value={feedback} onChange={(e) => setFeedback(e.target.value)} rows={2} maxLength={3000} />
      </label>
      {error && <ErrorNote>{error}</ErrorNote>}
      <button type="submit" className="btn btn-primary btn-small" disabled={busy || !valid}>
        {busy ? 'Salvando…' : sub.graded_at ? 'Atualizar nota' : 'Salvar nota'}
      </button>
    </form>
  )
}


function AnswerForm({ a, late }: { a: Assignment; late: boolean }) {
  const { api, me, reloadAssignments } = useClass()
  const draftKey = `pdeq-rascunho-${a.id}-${me}`
  // Ordem embaralhada, mas estável para o mesmo estudante (recarregar a página não muda nada).
  const prepared = useMemo(() => {
    const rng = seededRng(hash(`${a.id}:${me}`))
    return shuffle(questionsOf(a), rng).map((q) => prepareQuestion(q, rng))
  }, [a, me])
  /** Respostas pelo índice original da alternativa. */
  const [answers, setAnswers] = useState<Record<string, number>>(() => {
    try {
      return JSON.parse(localStorage.getItem(draftKey) ?? '{}')
    } catch {
      return {}
    }
  })
  const [confirming, setConfirming] = useState(false)
  const { busy, error, run } = useAction()

  useEffect(() => {
    try {
      localStorage.setItem(draftKey, JSON.stringify(answers))
    } catch {
      // Sem armazenamento local: o rascunho só não sobrevive a recarregar a página.
    }
  }, [answers, draftKey])

  const blanks = prepared.filter((p) => answers[p.question.id] === undefined).length

  const send = async () => {
    const payload: SubmissionAnswer[] = prepared.map((p) => ({
      questionId: p.question.id,
      chosen: answers[p.question.id] ?? null,
    }))
    if (await run(() => api.submit(a.id, payload))) {
      localStorage.removeItem(draftKey)
      await reloadAssignments()
      window.scrollTo({ top: 0 })
    }
  }

  return (
    <div className="answer-form">
      {late && <p className="note-late">O prazo já passou. Sua entrega será aceita, marcada como atrasada.</p>}
      <p className="answer-progress mono" aria-live="polite">
        {prepared.length - blanks} de {prepared.length} respondidas · rascunho salvo neste aparelho
      </p>
      <ol className="answer-list">
        {prepared.map((p, i) => {
          const chosenOriginal = answers[p.question.id]
          return (
            <li key={p.question.id}>
              <QuestionCard
                prepared={p}
                heading={`Questão ${i + 1}`}
                chosen={chosenOriginal === undefined ? null : p.order.indexOf(chosenOriginal)}
                revealed={false}
                onChoose={(d) => setAnswers((x) => ({ ...x, [p.question.id]: p.order[d] }))}
              />
            </li>
          )
        })}
      </ol>
      <div className="answer-submit">
        {confirming && blanks > 0 ? (
          <div className="confirm-box" role="alertdialog" aria-label="Confirmar entrega">
            <p>
              Você deixou <strong>{blanks}</strong> {blanks === 1 ? 'questão' : 'questões'} em branco. Questão em branco conta como erro. Entregar
              assim mesmo?
            </p>
            <div className="practice-actions">
              <button type="button" className="btn btn-primary" disabled={busy} onClick={send}>
                Entregar assim mesmo
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => setConfirming(false)}>
                Continuar respondendo
              </button>
            </div>
          </div>
        ) : (
          <button type="button" className="btn btn-primary btn-large" disabled={busy} onClick={() => (blanks > 0 ? setConfirming(true) : send())}>
            <Icon name="send" size={18} /> {busy ? 'Entregando…' : 'Entregar atividade'}
          </button>
        )}
        <p className="field-help">Depois de entregar, você vê a correção na hora. Só o professor pode liberar uma nova tentativa.</p>
        {error && <ErrorNote>{error}</ErrorNote>}
      </div>
    </div>
  )
}

function SubmissionResult({ a, sub, studentName }: { a: Assignment; sub: Submission; studentName?: string }) {
  const byId = new Map(sub.answers.map((x) => [x.questionId, x.chosen]))
  const qs = questionsOf(a)
  return (
    <div className="submission">
      <div className={`result-banner ${(sub.score ?? 0) >= 70 ? 'is-good' : (sub.score ?? 0) >= 50 ? 'is-mid' : 'is-low'}`}>
        <span className="result-score mono">{sub.score}%</span>
        <span>
          <strong>
            {studentName ? `${studentName}: ` : ''}
            {sub.correct} de {sub.total} certas
          </strong>
          <span className="muted">
            Entregue <Time iso={sub.submitted_at} />
            {sub.late && ' · com atraso'}
          </span>
        </span>
      </div>
      <ol className="answer-list">
        {qs.map((q, i) => {
          const chosen = byId.get(q.id) ?? null
          return (
            <li key={q.id}>
              <QuestionCard prepared={asIs(q)} heading={`Questão ${i + 1}`} chosen={chosen} revealed />
            </li>
          )
        })}
      </ol>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Professor                                                           */
/* ------------------------------------------------------------------ */

function TeacherView({ a }: { a: Assignment }) {
  const { api, cls, students, submissions, reloadAssignments } = useClass()
  const navigate = useNavigate()
  const [open, setOpen] = useState<string | null>(null)
  const [showKey, setShowKey] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [now] = useState(() => Date.now())
  const { busy, error, run } = useAction()
  const subs = submissions.filter((s) => s.assignment_id === a.id)
  const rows = students
    .map((st) => ({ st, sub: subs.find((s) => s.student_id === st.user_id) }))
    .sort((x, y) => Number(Boolean(y.sub)) - Number(Boolean(x.sub)) || x.st.full_name.localeCompare(y.st.full_name))
  const average = averageScore(subs)
  const opened = rows.find((r) => r.sub?.id === open)
  const task = a.kind === 'tarefa'
  const toGrade = subs.filter((s) => s.score === null).length

  return (
    <>
      <div className="stat-row">
        <div className="stat">
          <span className="stat-value mono">
            {subs.length}/{students.length}
          </span>
          <span className="stat-label">entregaram</span>
        </div>
        <div className="stat">
          <span className="stat-value mono">{average === null ? '–' : `${average}%`}</span>
          <span className="stat-label">{task ? 'nota média' : 'acerto médio'}</span>
        </div>
        {task && (
          <div className="stat">
            <span className="stat-value mono">{toGrade}</span>
            <span className="stat-label">para avaliar</span>
          </div>
        )}
        <div className="stat">
          <span className="stat-value mono">{subs.filter((s) => s.late).length}</span>
          <span className="stat-label">com atraso</span>
        </div>
      </div>

      <section className="block">
        <h2 className="block-title">Entregas</h2>
        {students.length === 0 ? (
          <p className="muted">A turma ainda não tem estudantes.</p>
        ) : (
          <ul className="people-list">
            {rows.map(({ st, sub }) => {
              const status = statusOf(a, sub, now)
              return (
                <li key={st.user_id} className="person">
                  <Avatar name={st.full_name} url={st.avatar_url} size={32} />
                  <div className="person-main">
                    <p>
                      <strong>{st.full_name}</strong>
                    </p>
                    <p className="muted">{sub ? <>Entregue <Time iso={sub.submitted_at} /></> : STATUS_LABEL[status]}</p>
                  </div>
                  <span className={`status status-${sub && sub.score === null ? 'pendente' : status}`}>
                    {sub ? (sub.score === null ? 'Avaliar' : task ? `${sub.score}/100` : `${sub.score}%`) : STATUS_LABEL[status]}
                  </span>
                  {sub && (
                    <div className="person-actions">
                      <button type="button" className="btn-text" aria-expanded={open === sub.id} onClick={() => setOpen(open === sub.id ? null : sub.id)}>
                        {open === sub.id ? 'Fechar' : task ? 'Ver entrega' : 'Ver respostas'}
                      </button>
                      <button
                        type="button"
                        className="btn-text"
                        disabled={busy}
                        title={task ? 'Apaga esta entrega para o estudante enviar de novo' : 'Apaga esta entrega para o estudante responder de novo'}
                        onClick={() => run(async () => {
                          await api.allowRetry(sub.id)
                          await reloadAssignments()
                        })}
                      >
                        {task ? 'Devolver para refazer' : 'Liberar nova tentativa'}
                      </button>
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        )}
        {error && <ErrorNote>{error}</ErrorNote>}
      </section>

      {opened?.sub &&
        (task ? (
          <div className="task-review">
            <TaskDelivered sub={opened.sub} studentName={opened.st.full_name} />
            <GradeForm key={opened.sub.id} sub={opened.sub} />
          </div>
        ) : (
          <SubmissionResult a={a} sub={opened.sub} studentName={opened.st.full_name} />
        ))}

      <EditAssignment a={a} />

      {!task && (
      <section className="block">
        <button type="button" className="btn btn-ghost" aria-expanded={showKey} onClick={() => setShowKey(!showKey)}>
          {showKey ? 'Esconder questões e gabarito' : 'Ver questões e gabarito'}
        </button>
        {showKey && (
          <ol className="answer-list">
            {questionsOf(a).map((q, i) => (
              <li key={q.id}>
                <QuestionCard prepared={asIs(q)} heading={`Questão ${i + 1}`} chosen={q.answer} revealed />
              </li>
            ))}
          </ol>
        )}
      </section>
      )}

      <section className="block">
        {confirmDelete ? (
          <span className="confirm-inline">
            Apagar a atividade e as {subs.length} entregas?
            <button
              type="button"
              className="btn btn-danger btn-small"
              disabled={busy}
              onClick={async () => {
                if (await run(() => api.deleteAssignment(a.id))) {
                  await reloadAssignments()
                  navigate(`/turmas/${cls.id}?aba=atividades`)
                }
              }}
            >
              Apagar
            </button>
            <button type="button" className="btn btn-ghost btn-small" onClick={() => setConfirmDelete(false)}>
              Não
            </button>
          </span>
        ) : (
          <button type="button" className="btn-text btn-text-danger" onClick={() => setConfirmDelete(true)}>
            <Icon name="trash" size={16} /> Apagar atividade
          </button>
        )}
      </section>
    </>
  )
}

function toLocal(iso: string | null) {
  if (!iso) return ''
  const d = new Date(iso)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function EditAssignment({ a }: { a: Assignment }) {
  const { api, reloadAssignments } = useClass()
  const [due, setDue] = useState(toLocal(a.due_at))
  const [allowLate, setAllowLate] = useState(a.allow_late)
  const { busy, error, run } = useAction()
  const dirty = due !== toLocal(a.due_at) || allowLate !== a.allow_late
  return (
    <section className="block">
      <h2 className="block-title">Prazo</h2>
      <div className="composer-row">
        <label className="field">
          <span>Prazo de entrega</span>
          <input type="datetime-local" value={due} onChange={(e) => setDue(e.target.value)} />
        </label>
        <label className="switch">
          <input type="checkbox" checked={allowLate} onChange={(e) => setAllowLate(e.target.checked)} />
          <span>Aceitar entrega atrasada</span>
        </label>
        <button
          type="button"
          className="btn btn-primary btn-small"
          disabled={!dirty || busy}
          onClick={() => run(async () => {
            await api.updateAssignment(a.id, { due_at: due ? new Date(due).toISOString() : null, allow_late: allowLate })
            await reloadAssignments()
          })}
        >
          Salvar prazo
        </button>
      </div>
      {error && <ErrorNote>{error}</ErrorNote>}
    </section>
  )
}
