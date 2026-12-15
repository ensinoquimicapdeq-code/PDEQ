import { useState, type FormEvent } from 'react'
import { Icon } from '../components/Icon'
import { useClass } from './ClassContext'
import { useAction, useLoad } from './hooks'
import {
  CLASS_CRITERIA,
  LESSON_CRITERIA,
  SCALE,
  SELF_CRITERIA,
  WEEK_CRITERIA,
  isOpen,
  isoDate,
  pendingFor,
  shortDate,
  type Criterion,
} from './lessons'
import type { Lesson, Ratings } from './types'
import { ErrorNote, Loading } from './ui'

/* ------------------------------------------------------------------ */
/* Escala de carinhas (1 a 5)                                          */
/* ------------------------------------------------------------------ */

function Scale({ c, value, onChange }: { c: Criterion; value?: number; onChange: (v: number) => void }) {
  return (
    <fieldset className="scale">
      <legend>{c.label}</legend>
      <div className="scale-options" role="radiogroup" aria-label={c.label}>
        {SCALE.map((s) => (
          <button
            key={s.value}
            type="button"
            role="radio"
            aria-checked={value === s.value}
            aria-label={`${s.value}: ${s.label}`}
            title={s.label}
            className="scale-option"
            onClick={() => onChange(s.value)}
          >
            <span className="scale-face" aria-hidden="true">
              {s.face}
            </span>
            <span className="scale-num mono" aria-hidden="true">
              {s.value}
            </span>
          </button>
        ))}
      </div>
    </fieldset>
  )
}

function RatingForm({
  title,
  subtitle,
  criteria,
  commentLabel,
  send,
}: {
  title: string
  subtitle?: string
  criteria: Criterion[]
  commentLabel: string
  send: (r: Ratings, comment: string) => Promise<void>
}) {
  const [ratings, setRatings] = useState<Ratings>({})
  const [comment, setComment] = useState('')
  const { busy, error, run } = useAction()
  const complete = criteria.every((c) => ratings[c.key])
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    await run(() => send(ratings, comment.trim()))
  }
  return (
    <form className="review-card" onSubmit={submit}>
      <div className="review-card-head">
        <h3>{title}</h3>
        {subtitle && <span className="muted">{subtitle}</span>}
      </div>
      {criteria.map((c) => (
        <Scale key={c.key} c={c} value={ratings[c.key]} onChange={(v) => setRatings((r) => ({ ...r, [c.key]: v }))} />
      ))}
      <label className="field">
        <span>{commentLabel}</span>
        <textarea value={comment} onChange={(e) => setComment(e.target.value)} rows={2} maxLength={1000} />
      </label>
      {error && <ErrorNote>{error}</ErrorNote>}
      <button type="submit" className="btn btn-primary" disabled={busy || !complete}>
        <Icon name="send" size={18} /> {busy ? 'Enviando…' : 'Enviar'}
      </button>
    </form>
  )
}

/* ------------------------------------------------------------------ */
/* Aba                                                                 */
/* ------------------------------------------------------------------ */

export function ReviewsTab() {
  const { lessons, isTeacher } = useClass()
  if (lessons === null) {
    return (
      <div className="empty">
        <p className="empty-title">A avaliação das aulas ainda não está ligada.</p>
        <div className="empty-body">
          <p>Quem administra o site precisa rodar a migração 0005 no Supabase (guia docs/SUPABASE.md).</p>
        </div>
      </div>
    )
  }
  return isTeacher ? <TeacherReviews lessons={lessons} /> : <StudentReviews lessons={lessons} />
}

function StudentReviews({ lessons }: { lessons: Lesson[] }) {
  const { api, cls, myVotes, reloadLessons } = useClass()
  const [now] = useState(() => Date.now())
  const { lessonsToRate, weekDone } = pendingFor(lessons, myVotes, now)
  const done = lessons.filter((l) => myVotes.includes(l.id))

  return (
    <div className="tab-panel reviews">
      <p className="anon-note">
        <Icon name="eye" size={18} /> Anônimo: o professor vê só o resumo da turma, a partir de 3 respostas.
      </p>

      {weekDone ? (
        <p className="review-done">
          <Icon name="check" size={18} /> Opinião desta semana enviada. Obrigado!
        </p>
      ) : (
        <RatingForm
          title="Opinião da semana"
          criteria={WEEK_CRITERIA}
          commentLabel="O que ajudou ou o que pode melhorar? (opcional)"
          send={async (r, c) => {
            await api.rateWeek(cls.id, r, c)
            await reloadLessons()
          }}
        />
      )}

      {lessonsToRate.map((l) => (
        <RatingForm
          key={l.id}
          title={l.title}
          subtitle={`${shortDate(l.held_on)} · responda até ${new Date(l.closes_at).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}`}
          criteria={LESSON_CRITERIA}
          commentLabel="Quer dizer algo sobre a aula? (opcional)"
          send={async (r, c) => {
            await api.rateLesson(l.id, r, c)
            await reloadLessons()
          }}
        />
      ))}

      {done.length > 0 && (
        <section className="block">
          <h2 className="block-title">Já respondidas</h2>
          <ul className="review-done-list">
            {done.map((l) => (
              <li key={l.id}>
                <Icon name="check" size={16} /> {l.title}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}

function TeacherReviews({ lessons }: { lessons: Lesson[] }) {
  const { api, cls, reloadLessons } = useClass()
  const [today] = useState(() => isoDate(new Date()))
  const [title, setTitle] = useState(`Aula de ${shortDate(today)}`)
  const [heldOn, setHeldOn] = useState(today)
  const [open, setOpen] = useState<string | null>(lessons[0]?.id ?? null)
  const { busy, error, run } = useAction()

  const create = async (e: FormEvent) => {
    e.preventDefault()
    let id = ''
    const ok = await run(async () => {
      id = (await api.createLesson(cls.id, title.trim(), heldOn)).id
    })
    if (ok) {
      await reloadLessons()
      setOpen(id)
    }
  }

  return (
    <div className="tab-panel reviews">
      <form className="review-create" onSubmit={create}>
        <p className="form-title">Pedir avaliação da aula</p>
        <div className="composer-row">
          <label className="field">
            <span>Aula</span>
            <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={140} required />
          </label>
          <label className="field field-narrow">
            <span>Data</span>
            <input type="date" value={heldOn} onChange={(e) => setHeldOn(e.target.value)} required />
          </label>
          <button type="submit" className="btn btn-primary" disabled={busy || !title.trim()}>
            {busy ? 'Abrindo…' : 'Abrir avaliação'}
          </button>
        </div>
        <p className="field-help">Fica aberta por 7 dias. Os estudantes respondem sem se identificar.</p>
        {error && <ErrorNote>{error}</ErrorNote>}
      </form>

      {lessons.length === 0 ? (
        <div className="empty">
          <p className="empty-title">Nenhuma avaliação ainda.</p>
          <div className="empty-body">
            <p>A opinião da semana aparece aqui quando os estudantes começarem a responder.</p>
          </div>
        </div>
      ) : (
        <ul className="lesson-list">
          {lessons.map((l) => (
            <LessonItem key={l.id} l={l} open={open === l.id} onToggle={() => setOpen(open === l.id ? null : l.id)} />
          ))}
        </ul>
      )}
    </div>
  )
}

function LessonItem({ l, open, onToggle }: { l: Lesson; open: boolean; onToggle: () => void }) {
  const [now] = useState(() => Date.now())
  const active = isOpen(l, now)
  return (
    <li className={`lesson-item${open ? ' is-open' : ''}`}>
      <button type="button" className="lesson-head" aria-expanded={open} onClick={onToggle}>
        <span className={`lesson-kind lesson-kind-${l.kind}`}>{l.kind === 'aula' ? 'Aula' : 'Semana'}</span>
        <span className="lesson-title">{l.title}</span>
        <span className="muted lesson-date">{shortDate(l.held_on)}</span>
        <span className={`status ${active ? 'status-pendente' : 'status-entregue'}`}>{active ? 'Aberta' : 'Encerrada'}</span>
        <Icon name={open ? 'minus' : 'plus'} size={18} />
      </button>
      {open && <LessonDetail l={l} />}
    </li>
  )
}

function LessonDetail({ l }: { l: Lesson }) {
  const { api, reloadLessons } = useClass()
  const results = useLoad(() => api.lessonResults(l.id), [api, l.id])
  const [confirm, setConfirm] = useState(false)
  const { busy, error, run } = useAction()
  const criteria = l.kind === 'aula' ? LESSON_CRITERIA : WEEK_CRITERIA
  const r = results.data

  return (
    <div className="lesson-detail">
      {results.loading && <Loading />}
      {results.error && <ErrorNote>{results.error}</ErrorNote>}
      {r && (
        <>
          <p className="lesson-count">
            <strong className="mono">
              {r.responses}/{r.students}
            </strong>{' '}
            responderam
          </p>
          {r.averages === null ? (
            <p className="muted">O resumo aparece a partir de 3 respostas, para proteger o anonimato.</p>
          ) : (
            <>
              <ul className="rating-bars">
                {criteria.map((c) => {
                  const avg = r.averages?.[c.key] ?? 0
                  const dist = r.distribution?.[c.key] ?? []
                  return (
                    <li key={c.key}>
                      <span className="rating-label">{c.label}</span>
                      <span className="rating-avg mono">
                        {avg.toLocaleString('pt-BR', { minimumFractionDigits: 1 })}
                        <small>/5</small>
                      </span>
                      <span className="rating-dist" aria-label={dist.map((n, i) => `${n} deram ${i + 1}`).join(', ')}>
                        {dist.map((n, i) => (
                          <span key={i} className={`rating-seg rating-seg-${i + 1}`} style={{ flexGrow: n }} title={`${n} × ${SCALE[i].label}`} />
                        ))}
                      </span>
                    </li>
                  )
                })}
              </ul>
              {r.comments && r.comments.length > 0 && (
                <div className="review-comments">
                  <p className="mono side-label">Comentários</p>
                  <ul>
                    {r.comments.map((c, i) => (
                      <li key={i}>“{c}”</li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          )}
        </>
      )}

      {l.kind === 'aula' && <TeacherNotesForm lessonId={l.id} />}

      <div className="lesson-actions">
        {confirm ? (
          <span className="confirm-inline">
            Apagar a avaliação e as respostas?
            <button
              type="button"
              className="btn btn-danger btn-small"
              disabled={busy}
              onClick={() =>
                run(async () => {
                  await api.deleteLesson(l.id)
                  await reloadLessons()
                })
              }
            >
              Apagar
            </button>
            <button type="button" className="btn btn-ghost btn-small" onClick={() => setConfirm(false)}>
              Não
            </button>
          </span>
        ) : (
          <button type="button" className="btn-text btn-text-danger" onClick={() => setConfirm(true)}>
            <Icon name="trash" size={16} /> Apagar
          </button>
        )}
        {error && <ErrorNote>{error}</ErrorNote>}
      </div>
    </div>
  )
}

function TeacherNotesForm({ lessonId }: { lessonId: string }) {
  const { api } = useClass()
  const saved = useLoad(() => api.teacherNotes(lessonId), [api, lessonId])
  if (saved.loading) return <Loading />
  return <NotesEditor key={saved.data?.updated_at ?? 'novo'} lessonId={lessonId} initial={saved.data} onSaved={saved.reload} />
}

function NotesEditor({
  lessonId,
  initial,
  onSaved,
}: {
  lessonId: string
  initial: { self_ratings: Ratings; class_ratings: Ratings; note: string; updated_at?: string } | null
  onSaved: () => Promise<void>
}) {
  const { api } = useClass()
  const [self, setSelf] = useState<Ratings>(initial?.self_ratings ?? {})
  const [klass, setKlass] = useState<Ratings>(initial?.class_ratings ?? {})
  const [note, setNote] = useState(initial?.note ?? '')
  const { busy, error, run } = useAction()
  return (
    <form
      className="notes-form"
      onSubmit={(e) => {
        e.preventDefault()
        void run(async () => {
          await api.saveTeacherNotes(lessonId, { self_ratings: self, class_ratings: klass, note: note.trim() })
          await onSaved()
        })
      }}
    >
      <div className="notes-cols">
        <div>
          <p className="notes-title">Minha aula</p>
          {SELF_CRITERIA.map((c) => (
            <Scale key={c.key} c={c} value={self[c.key]} onChange={(v) => setSelf((r) => ({ ...r, [c.key]: v }))} />
          ))}
        </div>
        <div>
          <p className="notes-title">A turma</p>
          {CLASS_CRITERIA.map((c) => (
            <Scale key={c.key} c={c} value={klass[c.key]} onChange={(v) => setKlass((r) => ({ ...r, [c.key]: v }))} />
          ))}
        </div>
      </div>
      <label className="field">
        <span>Anotações para a próxima aula (só professores veem)</span>
        <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={3000} />
      </label>
      {error && <ErrorNote>{error}</ErrorNote>}
      <div className="notes-save">
        <button type="submit" className="btn btn-primary btn-small" disabled={busy}>
          {busy ? 'Salvando…' : 'Salvar autoavaliação'}
        </button>
        {initial?.updated_at && <span className="muted">Salva em {new Date(initial.updated_at).toLocaleString('pt-BR')}</span>}
      </div>
    </form>
  )
}
