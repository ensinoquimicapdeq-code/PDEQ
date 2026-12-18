import { useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Icon } from '../components/Icon'
import { QUESTIONS, TOPICS } from '../content'
import { useClass } from './ClassContext'
import { relativeTime, useAction, useLoad } from './hooks'
import {
  LETTERS,
  MAX_QUESTIONS,
  SECOND_CHOICES,
  compact,
  csvTemplate,
  decodeCsv,
  emptyQuestion,
  fromBank,
  parseQuizCsv,
  questionProblems,
  type QuizQuestion,
} from './quiz'
import { useLiveQuiz } from './live-quiz'
import type { LiveQuiz, Quiz } from './types'
import { ErrorNote, Loading } from './ui'

/** Faixa no topo da turma quando há quiz ao vivo. */
export function LiveQuizBanner({ live, classId, isTeacher }: { live: LiveQuiz; classId: string; isTeacher: boolean }) {
  return (
    <Link to={`/turmas/${classId}/quiz/${live.id}`} className="live-banner">
      <span className="live-dot" aria-hidden="true" />
      <span className="live-banner-text">
        <strong>Quiz ao vivo</strong> {live.title}
      </span>
      <span className="live-banner-cta">
        {isTeacher ? 'Voltar ao telão' : 'Entrar'} <Icon name="arrowRight" size={18} />
      </span>
    </Link>
  )
}

export function QuizTab() {
  const { isTeacher } = useClass()
  return isTeacher ? <TeacherQuizzes /> : <StudentQuizzes />
}

function StudentQuizzes() {
  const { api, cls } = useClass()
  const live = useLiveQuiz(api, cls.id, 3000)
  if (live === undefined) return <Loading />
  return (
    <div className="tab-panel quizzes">
      {live ? (
        <Link to={`/turmas/${cls.id}/quiz/${live.id}`} className="quiz-join">
          <span className="quiz-join-kicker">
            <span className="live-dot" aria-hidden="true" /> Ao vivo agora
          </span>
          <span className="quiz-join-title">{live.title}</span>
          <span className="btn btn-primary">
            Entrar no quiz <Icon name="arrowRight" size={18} />
          </span>
        </Link>
      ) : (
        <div className="empty">
          <p className="empty-title">Nenhum quiz aberto agora.</p>
          <div className="empty-body">
            <p>Quando o professor começar um quiz, o botão para entrar aparece aqui e no topo da turma.</p>
          </div>
        </div>
      )}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Professor                                                           */
/* ------------------------------------------------------------------ */

function TeacherQuizzes() {
  const { api, cls } = useClass()
  const navigate = useNavigate()
  const list = useLoad(async () => {
    const [quizzes, sessions] = await Promise.all([api.quizzes(cls.id), api.quizSessions(cls.id)])
    return { quizzes, sessions }
  }, [api, cls.id])
  const [editing, setEditing] = useState<Quiz | 'new' | null>(null)
  const { busy, error, run } = useAction()

  if (editing) {
    return (
      <QuizEditor
        quiz={editing === 'new' ? null : editing}
        onClose={async (saved) => {
          setEditing(null)
          if (saved) await list.reload()
        }}
      />
    )
  }
  if (list.loading) return <Loading />
  if (list.error) {
    return (
      <div className="tab-panel">
        <ErrorNote>{list.error}</ErrorNote>
      </div>
    )
  }
  const { quizzes, sessions } = list.data!
  const live = sessions.find((s) => s.status !== 'finished')
  const played = sessions.filter((s) => s.status === 'finished').slice(0, 8)

  const start = (id: string) =>
    run(async () => {
      if (live && !window.confirm('Há uma partida aberta. Encerrar e começar outra?')) return
      const sid = await api.startQuiz(id)
      navigate(`/turmas/${cls.id}/quiz/${sid}`)
    })

  return (
    <div className="tab-panel quizzes">
      <div className="quiz-toolbar">
        <p className="muted">Monte as perguntas, abra no projetor e a turma responde pelo celular.</p>
        <button type="button" className="btn btn-primary" onClick={() => setEditing('new')}>
          <Icon name="plus" size={18} /> Novo quiz
        </button>
      </div>
      {error && <ErrorNote>{error}</ErrorNote>}

      {quizzes.length === 0 ? (
        <div className="empty">
          <p className="empty-title">Nenhum quiz ainda.</p>
          <div className="empty-body">
            <p>Crie as perguntas no formulário, envie uma planilha .csv ou traga questões do PDEQ.</p>
          </div>
        </div>
      ) : (
        <ul className="quiz-list">
          {quizzes.map((q) => (
            <li key={q.id} className="quiz-item">
              <div className="quiz-item-text">
                <h3>{q.title}</h3>
                <p className="muted">
                  {q.questions.length} {q.questions.length === 1 ? 'pergunta' : 'perguntas'} · cerca de{' '}
                  {Math.max(1, Math.round(q.questions.reduce((t, x) => t + x.seconds + 12, 0) / 60))} min · editado{' '}
                  {relativeTime(q.updated_at)}
                </p>
              </div>
              <div className="quiz-item-actions">
                <button type="button" className="btn btn-primary" disabled={busy} onClick={() => start(q.id)}>
                  <Icon name="play" size={18} /> Jogar ao vivo
                </button>
                <button type="button" className="btn btn-ghost btn-small" onClick={() => setEditing(q)}>
                  Editar
                </button>
                <button
                  type="button"
                  className="btn btn-danger btn-small"
                  aria-label={`Apagar ${q.title}`}
                  onClick={() =>
                    window.confirm(`Apagar "${q.title}" e os placares das partidas dele?`) &&
                    run(async () => {
                      await api.deleteQuiz(q.id)
                      await list.reload()
                    })
                  }
                >
                  <Icon name="trash" size={16} />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {played.length > 0 && (
        <section className="quiz-history">
          <h3 className="quiz-subtitle">Partidas anteriores</h3>
          <ul>
            {played.map((s) => (
              <li key={s.id}>
                <Link to={`/turmas/${cls.id}/quiz/${s.id}`}>
                  <Icon name="trophy" size={18} />
                  <span>{s.title}</span>
                  <span className="muted">{new Date(s.created_at).toLocaleString('pt-BR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Editor                                                              */
/* ------------------------------------------------------------------ */

const BANK_TOPICS = TOPICS.filter((t) => QUESTIONS.some((q) => q.topic === t.id && fromBank(q)))

function QuizEditor({ quiz, onClose }: { quiz: Quiz | null; onClose: (saved: boolean) => void }) {
  const { api, cls } = useClass()
  const [title, setTitle] = useState(quiz?.title ?? '')
  const [items, setItems] = useState<QuizQuestion[]>(() =>
    quiz ? quiz.questions.map((q) => ({ ...q, options: [...q.options, '', '', ''].slice(0, 4) })) : [emptyQuestion()],
  )
  const [tried, setTried] = useState(false)
  const [notice, setNotice] = useState<{ ok: string; errors: string[] } | null>(null)
  const [bankTopic, setBankTopic] = useState(BANK_TOPICS[0]?.id ?? '')
  const fileRef = useRef<HTMLInputElement>(null)
  const { busy, error, run, setError } = useAction()

  const problems = useMemo(() => items.map(questionProblems), [items])
  const invalid = problems.filter((p) => p.length).length

  const update = (i: number, patch: Partial<QuizQuestion>) => setItems((list) => list.map((q, k) => (k === i ? { ...q, ...patch } : q)))
  const move = (i: number, d: -1 | 1) =>
    setItems((list) => {
      const next = [...list]
      ;[next[i], next[i + d]] = [next[i + d], next[i]]
      return next
    })
  /** Junta perguntas novas, trocando a primeira se ela ainda estiver em branco. */
  const append = (more: QuizQuestion[]) =>
    setItems((list) => {
      const blank = list.length === 1 && !list[0].prompt.trim() && list[0].options.every((o) => !o.trim())
      const base = blank ? [] : list
      return [...base, ...more.map((q) => ({ ...q, options: [...q.options, '', '', ''].slice(0, 4) }))].slice(0, MAX_QUESTIONS)
    })

  const importCsv = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    const { questions, errors } = parseQuizCsv(decodeCsv(await file.arrayBuffer()))
    const blank = items.length === 1 && !items[0].prompt.trim() && items[0].options.every((o) => !o.trim())
    const room = MAX_QUESTIONS - (blank ? 0 : items.length)
    const fit = Math.max(0, Math.min(questions.length, room))
    append(questions)
    const left = questions.length - fit
    setNotice({
      ok: fit ? `${fit} ${fit === 1 ? 'pergunta importada' : 'perguntas importadas'} de ${file.name}.` : '',
      errors: left > 0 ? [...errors, `${left} ${left === 1 ? 'pergunta ficou' : 'perguntas ficaram'} de fora: o quiz aceita até ${MAX_QUESTIONS}.`] : errors,
    })
    if (!title.trim() && questions.length) setTitle(file.name.replace(/\.(csv|txt)$/i, '').replace(/[_-]+/g, ' '))
  }

  const downloadTemplate = () => {
    const blob = new Blob(['﻿' + csvTemplate()], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'modelo-quiz-pdeq.csv'
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const addFromBank = () => {
    const have = new Set(items.map((q) => q.prompt.trim()))
    const pool = QUESTIONS.filter((q) => q.topic === bankTopic)
      .map((q) => fromBank(q))
      .filter((q): q is QuizQuestion => Boolean(q) && !have.has(q!.prompt.trim()))
    const picked = [...pool].sort(() => Math.random() - 0.5).slice(0, 5)
    append(picked)
    const name = TOPICS.find((t) => t.id === bankTopic)?.title ?? ''
    setNotice({ ok: picked.length ? `${picked.length} ${picked.length === 1 ? 'questão' : 'questões'} de ${name} adicionadas.` : `Todas as questões de ${name} já estão no quiz.`, errors: [] })
  }

  const save = async (e: FormEvent) => {
    e.preventDefault()
    setTried(true)
    if (!title.trim()) return setError('Dê um título ao quiz.')
    if (invalid) return setError(`Falta completar ${invalid === 1 ? '1 pergunta' : `${invalid} perguntas`} (marcadas em vermelho).`)
    const ok = await run(() => api.saveQuiz(cls.id, quiz?.id ?? null, title.trim(), items.map(compact)))
    if (ok) onClose(true)
  }

  return (
    <form className="tab-panel quiz-editor" onSubmit={save} noValidate>
      <div className="quiz-editor-head">
        <button type="button" className="back-link" onClick={() => onClose(false)}>
          <Icon name="arrowLeft" size={16} /> Quizzes
        </button>
        <h2 className="quiz-subtitle">{quiz ? 'Editar quiz' : 'Novo quiz'}</h2>
      </div>

      <label className="field">
        <span>Título</span>
        <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={140} placeholder="Ex.: Revisão de funções orgânicas" />
      </label>

      <div className="quiz-sources">
        <div className="quiz-source">
          <p className="quiz-source-title">Planilha</p>
          <p className="muted">Colunas: pergunta; A; B; C; D; correta; tempo. Funciona com o .csv do Excel ou do Google Planilhas.</p>
          <div className="quiz-source-actions">
            <button type="button" className="btn btn-ghost btn-small" onClick={() => fileRef.current?.click()}>
              <Icon name="upload" size={16} /> Importar .csv
            </button>
            <button type="button" className="btn btn-ghost btn-small" onClick={downloadTemplate}>
              <Icon name="download" size={16} /> Baixar modelo
            </button>
            <input ref={fileRef} type="file" accept=".csv,.txt,text/csv" hidden onChange={importCsv} />
          </div>
        </div>
        {BANK_TOPICS.length > 0 && (
          <div className="quiz-source">
            <p className="quiz-source-title">Questões do PDEQ</p>
            <p className="muted">Sorteia 5 questões do tema, já com a resposta certa.</p>
            <div className="quiz-source-actions">
              <label className="field quiz-source-select">
                <span className="visually-hidden">Tema</span>
                <select value={bankTopic} onChange={(e) => setBankTopic(e.target.value)}>
                  {BANK_TOPICS.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.title}
                    </option>
                  ))}
                </select>
              </label>
              <button type="button" className="btn btn-ghost btn-small" onClick={addFromBank}>
                <Icon name="plus" size={16} /> Adicionar
              </button>
            </div>
          </div>
        )}
      </div>

      {notice && (
        <div className="quiz-notice" role="status">
          {notice.ok && (
            <p className="quiz-notice-ok">
              <Icon name="check" size={18} /> {notice.ok}
            </p>
          )}
          {notice.errors.length > 0 && (
            <>
              <p className="quiz-notice-bad">Linhas que ficaram de fora:</p>
              <ul>
                {notice.errors.slice(0, 8).map((m) => (
                  <li key={m}>{m}</li>
                ))}
                {notice.errors.length > 8 && <li>e mais {notice.errors.length - 8}.</li>}
              </ul>
            </>
          )}
        </div>
      )}

      <ol className="qe-list">
        {items.map((q, i) => {
          const bad = tried && problems[i].length > 0
          return (
            <li key={i} className={`qe-item${bad ? ' is-bad' : ''}`}>
              <div className="qe-head">
                <span className="qe-num mono">{String(i + 1).padStart(2, '0')}</span>
                <label className="field qe-time">
                  <span className="visually-hidden">Tempo da pergunta {i + 1}</span>
                  <select value={q.seconds} onChange={(e) => update(i, { seconds: Number(e.target.value) })}>
                    {[...new Set([...SECOND_CHOICES, q.seconds])]
                      .sort((a, b) => a - b)
                      .map((s) => (
                        <option key={s} value={s}>
                          {s} s
                        </option>
                      ))}
                  </select>
                </label>
                <div className="qe-tools">
                  <button type="button" className="icon-btn" aria-label={`Subir pergunta ${i + 1}`} disabled={i === 0} onClick={() => move(i, -1)}>
                    <Icon name="arrowUp" size={18} />
                  </button>
                  <button type="button" className="icon-btn" aria-label={`Descer pergunta ${i + 1}`} disabled={i === items.length - 1} onClick={() => move(i, 1)}>
                    <Icon name="arrowDown" size={18} />
                  </button>
                  <button
                    type="button"
                    className="icon-btn"
                    aria-label={`Tirar pergunta ${i + 1}`}
                    disabled={items.length === 1}
                    onClick={() => setItems((list) => list.filter((_, k) => k !== i))}
                  >
                    <Icon name="trash" size={18} />
                  </button>
                </div>
              </div>
              <label className="field">
                <span className="visually-hidden">Pergunta {i + 1}</span>
                <textarea value={q.prompt} onChange={(e) => update(i, { prompt: e.target.value })} rows={2} maxLength={400} placeholder="Escreva a pergunta" />
              </label>
              <div className="qe-options" role="radiogroup" aria-label={`Alternativa certa da pergunta ${i + 1}`}>
                {q.options.map((o, k) => (
                  <div key={k} className={`qe-option opt-${k}${q.answer === k ? ' is-right' : ''}`}>
                    <button
                      type="button"
                      role="radio"
                      aria-checked={q.answer === k}
                      aria-label={`Marcar ${LETTERS[k]} como certa`}
                      className="qe-letter"
                      onClick={() => update(i, { answer: k })}
                    >
                      {q.answer === k ? <Icon name="check" size={18} /> : LETTERS[k]}
                    </button>
                    <input
                      value={o}
                      aria-label={`Alternativa ${LETTERS[k]}`}
                      maxLength={160}
                      placeholder={k < 2 ? `Alternativa ${LETTERS[k]}` : `${LETTERS[k]} (opcional)`}
                      onChange={(e) => update(i, { options: q.options.map((x, j) => (j === k ? e.target.value : x)) })}
                    />
                  </div>
                ))}
              </div>
              {bad && <p className="field-error">Falta: {problems[i].join(', ')}.</p>}
            </li>
          )
        })}
      </ol>

      <button type="button" className="btn btn-ghost qe-add" disabled={items.length >= MAX_QUESTIONS} onClick={() => setItems((l) => [...l, emptyQuestion()])}>
        <Icon name="plus" size={18} /> Adicionar pergunta
      </button>

      {error && <ErrorNote>{error}</ErrorNote>}
      <div className="qe-actions">
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? 'Salvando…' : 'Salvar quiz'}
        </button>
        <button type="button" className="btn btn-ghost" onClick={() => onClose(false)}>
          Cancelar
        </button>
        <span className="muted">
          {items.length} {items.length === 1 ? 'pergunta' : 'perguntas'} · clique na letra para marcar a certa
        </span>
      </div>
    </form>
  )
}
