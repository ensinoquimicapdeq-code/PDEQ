import { useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Icon } from '../components/Icon'
import { AREAS, QUESTIONS, TOPICS, TOPIC_BY_ID, topicsOf } from '../content'
import { buildExam } from '../domain/quiz'
import { useClass } from './ClassContext'
import { STATUS_LABEL, statusOf } from './analytics'
import { AttachPicker } from './AttachPicker'
import { uploadAll } from './files'
import type { Assignment, AssignmentKind, LinkItem } from './types'
import { ErrorNote } from './ui'
import { formatDue, useAction } from './hooks'

/** Converte "2026-12-10T23:59" (hora local do navegador) para ISO. */
function localToIso(v: string): string | null {
  return v ? new Date(v).toISOString() : null
}

function isoToLocal(iso: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function defaultDue() {
  const d = new Date()
  d.setDate(d.getDate() + 7)
  d.setHours(23, 59, 0, 0)
  return isoToLocal(d.toISOString())
}

export function NewAssignmentForm({ onDone, onCancel }: { onDone: (id: string) => void; onCancel: () => void }) {
  const { api, cls, reloadAssignments } = useClass()
  const [title, setTitle] = useState('')
  const [instructions, setInstructions] = useState('')
  const [kind, setKind] = useState<AssignmentKind>('exercicios')
  const [topicIds, setTopicIds] = useState<string[]>([])
  const [excluded, setExcluded] = useState<string[]>([])
  const [count, setCount] = useState(10)
  const [due, setDue] = useState(defaultDue)
  const [allowLate, setAllowLate] = useState(true)
  const [files, setFiles] = useState<File[]>([])
  const [links, setLinks] = useState<LinkItem[]>([])
  const { busy, error, run } = useAction()
  const task = kind === 'tarefa'

  const pool = useMemo(() => QUESTIONS.filter((q) => topicIds.includes(q.topic)), [topicIds])
  const chosenForExercises = pool.filter((q) => !excluded.includes(q.id))
  const total = kind === 'exercicios' ? chosenForExercises.length : Math.min(count, pool.length)

  const toggleTopic = (id: string) =>
    setTopicIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]))

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    let id = ''
    const ok = await run(async () => {
      if (task) {
        const attachments = await uploadAll(api, cls.id, files)
        try {
          id = await api.createTask(cls.id, {
            title: title.trim(),
            instructions: instructions.trim(),
            topic_ids: topicIds,
            links,
            attachments,
            due_at: localToIso(due),
            allow_late: allowLate,
          })
        } catch (err) {
          await api.removeFiles(attachments.map((a) => a.path))
          throw err
        }
        return
      }
      const questions =
        kind === 'exercicios'
          ? chosenForExercises
          : buildExam(
              { areas: AREAS.map((a) => a.id), count },
              TOPICS.filter((t) => topicIds.includes(t.id)),
              pool,
            ).map((p) => p.question)
      if (!questions.length) throw new Error('Escolha pelo menos um tema com questões.')
      if (questions.length > 60) throw new Error('Uma atividade pode ter no máximo 60 questões.')
      const key = Object.fromEntries(questions.map((q) => [q.id, q.answer]))
      id = await api.createAssignment(
        cls.id,
        {
          title: title.trim(),
          instructions: instructions.trim(),
          kind,
          topic_ids: topicIds,
          question_ids: questions.map((q) => q.id),
          due_at: localToIso(due),
          allow_late: allowLate,
        },
        key,
      )
    })
    if (ok) {
      await reloadAssignments()
      onDone(id)
    }
  }

  return (
    <form className="inline-form assignment-form" onSubmit={submit}>
      <p className="form-title">Nova atividade</p>
      <label className="field">
        <span>Título</span>
        <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={140} placeholder="ex.: Lista 3 · Estequiometria" required autoFocus />
      </label>
      <label className="field">
        <span>Orientações{task ? '' : ' (opcional)'}</span>
        <textarea value={instructions} onChange={(e) => setInstructions(e.target.value)} rows={task ? 5 : 3} maxLength={3000} />
      </label>

      <fieldset className="field">
        <legend>Formato</legend>
        <div className="segmented" role="radiogroup" aria-label="Formato">
          <button type="button" role="radio" aria-checked={kind === 'exercicios'} onClick={() => setKind('exercicios')}>
            Lista de exercícios
          </button>
          <button type="button" role="radio" aria-checked={kind === 'simulado'} onClick={() => setKind('simulado')}>
            Simulado sorteado
          </button>
          <button type="button" role="radio" aria-checked={task} onClick={() => setKind('tarefa')}>
            Tarefa com arquivo ou link
          </button>
        </div>
        <p className="field-help">
          {kind === 'exercicios'
            ? 'Questões da plataforma, com correção automática. Você pode tirar as que não quiser.'
            : kind === 'simulado'
              ? 'O sistema sorteia as questões equilibrando os temas. Todos recebem a mesma prova.'
              : 'Anexe arquivos ou links. O aluno entrega arquivo, link ou comentário, e você dá a nota de 0 a 100.'}
        </p>
      </fieldset>

      {task && (
        <div className="field">
          <span className="field-label">Arquivos e links</span>
          <AttachPicker files={files} onFiles={setFiles} links={links} onLinks={setLinks} />
        </div>
      )}

      <fieldset className="field">
        <legend>Temas{task ? ' (opcional)' : ''}</legend>
        <div className="topic-picker">
          {AREAS.map((area) => (
            <div key={area.id} className="topic-picker-area" data-area={area.id}>
              <p className="mono topic-picker-label">{area.short}</p>
              {topicsOf(area.id).map((t) => (
                <label key={t.id} className="check">
                  <input type="checkbox" checked={topicIds.includes(t.id)} onChange={() => toggleTopic(t.id)} />
                  <span>{t.title}</span>
                </label>
              ))}
            </div>
          ))}
        </div>
      </fieldset>

      {kind === 'simulado' && pool.length > 0 && (
        <label className="field field-narrow">
          <span>Número de questões (até {Math.min(60, pool.length)})</span>
          <input
            type="number"
            min={1}
            max={Math.min(60, pool.length)}
            value={count}
            onChange={(e) => setCount(Math.max(1, Math.min(60, Number(e.target.value) || 1)))}
          />
        </label>
      )}

      {kind === 'exercicios' && pool.length > 0 && (
        <details className="question-picker">
          <summary>
            {chosenForExercises.length} de {pool.length} questões selecionadas · revisar
          </summary>
          <ul>
            {pool.map((q) => (
              <li key={q.id}>
                <label className="check">
                  <input
                    type="checkbox"
                    checked={!excluded.includes(q.id)}
                    onChange={() => setExcluded((x) => (x.includes(q.id) ? x.filter((i) => i !== q.id) : [...x, q.id]))}
                  />
                  <span>
                    <span className="mono muted">{TOPIC_BY_ID.get(q.topic)?.title} · </span>
                    {q.prompt}
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </details>
      )}

      <div className="composer-row">
        <label className="field">
          <span>Prazo de entrega</span>
          <input type="datetime-local" value={due} onChange={(e) => setDue(e.target.value)} />
        </label>
        <label className="switch">
          <input type="checkbox" checked={allowLate} onChange={(e) => setAllowLate(e.target.checked)} />
          <span>Aceitar entrega atrasada (fica marcada)</span>
        </label>
      </div>

      {error && <ErrorNote>{error}</ErrorNote>}
      <div className="practice-actions">
        <button type="submit" className="btn btn-primary" disabled={busy || !title.trim() || (!task && total === 0)}>
          {busy ? 'Criando…' : task ? 'Criar tarefa' : `Criar atividade com ${total} ${total === 1 ? 'questão' : 'questões'}`}
        </button>
        <button type="button" className="btn btn-ghost" onClick={onCancel}>
          Cancelar
        </button>
      </div>
    </form>
  )
}

function AssignmentRow({ a }: { a: Assignment }) {
  const { cls, isTeacher, me, submissions, students } = useClass()
  const subs = submissions.filter((s) => s.assignment_id === a.id)
  const mine = subs.find((s) => s.student_id === me)
  const status = statusOf(a, mine)
  const topics = a.topic_ids.map((id) => TOPIC_BY_ID.get(id)?.title).filter(Boolean)
  const task = a.kind === 'tarefa'
  const files = (a.attachments?.length ?? 0) + (a.links?.length ?? 0)
  const what = task ? (files ? `Tarefa · ${files} ${files === 1 ? 'anexo' : 'anexos'}` : 'Tarefa') : `${a.question_ids.length} questões`
  return (
    <li>
      <Link to={`/turmas/${cls.id}/atividades/${a.id}`} className="assignment-row">
        <span className="assignment-icon" aria-hidden="true">
          <Icon name={task ? 'paperclip' : 'clipboard'} size={22} />
        </span>
        <span className="assignment-main">
          <span className="assignment-title">{a.title}</span>
          <span className="muted">
            {what}
            {topics.length > 0 && ' · '}
            {topics.slice(0, 3).join(', ')}
            {topics.length > 3 && ` e mais ${topics.length - 3}`}
          </span>
        </span>
        <span className="assignment-due">
          <Icon name="calendar" size={16} /> {formatDue(a.due_at)}
        </span>
        {isTeacher ? (
          <span className="assignment-count mono">
            {subs.length}/{students.length}
            <span className="visually-hidden"> entregas</span>
          </span>
        ) : (
          <span className={`status status-${status}`}>
            {mine ? (mine.score === null ? 'Aguardando nota' : `${mine.score}%`) : STATUS_LABEL[status]}
            {mine && mine.score !== null && <span className="visually-hidden"> de nota, {STATUS_LABEL[status].toLowerCase()}</span>}
          </span>
        )}
      </Link>
    </li>
  )
}

export function AssignmentsTab({ onCreated }: { onCreated: (id: string) => void }) {
  const { assignments, isTeacher, me, submissions } = useClass()
  const [creating, setCreating] = useState(false)
  const [now] = useState(() => Date.now())

  const groups = useMemo(() => {
    if (isTeacher) {
      const open = assignments.filter((a) => !a.due_at || Date.parse(a.due_at) >= now)
      const closed = assignments.filter((a) => a.due_at && Date.parse(a.due_at) < now)
      return [
        { title: 'Abertas', items: open.sort((a, b) => (a.due_at ?? '9').localeCompare(b.due_at ?? '9')) },
        { title: 'Encerradas', items: closed },
      ]
    }
    const done = (a: Assignment) => submissions.some((s) => s.assignment_id === a.id && s.student_id === me)
    const lost = (a: Assignment) => !done(a) && statusOf(a, undefined, now) === 'perdida'
    return [
      { title: 'Para fazer', items: assignments.filter((a) => !done(a) && !lost(a)) },
      { title: 'Entregues', items: assignments.filter(done) },
      { title: 'Prazo encerrado', items: assignments.filter(lost) },
    ]
  }, [assignments, submissions, isTeacher, me, now])

  return (
    <div className="tab-panel">
      {isTeacher && !creating && (
        <button type="button" className="btn btn-primary" onClick={() => setCreating(true)}>
          <Icon name="plus" size={18} /> Nova atividade
        </button>
      )}
      {creating && <NewAssignmentForm onDone={onCreated} onCancel={() => setCreating(false)} />}

      {assignments.length === 0 && !creating && (
        <div className="empty">
          <p className="empty-title">Nenhuma atividade ainda.</p>
          <div className="empty-body">
            <p>
              {isTeacher
                ? 'Monte uma lista com as questões da plataforma ou passe uma tarefa com arquivo ou link.'
                : 'Quando o professor passar uma atividade, ela aparece aqui com o prazo.'}
            </p>
          </div>
        </div>
      )}

      {groups.map(
        (g) =>
          g.items.length > 0 && (
            <section key={g.title} className="block">
              <h2 className="block-title">{g.title}</h2>
              <ul className="assignment-list">
                {g.items.map((a) => (
                  <AssignmentRow key={a.id} a={a} />
                ))}
              </ul>
            </section>
          ),
      )}
    </div>
  )
}
