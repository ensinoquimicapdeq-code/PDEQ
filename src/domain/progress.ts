/**
 * Progresso do estudante: funções puras sobre um objeto serializável.
 * Quem guarda esse objeto é um ProgressRepository (ver src/services/progress-store.ts),
 * o que permite trocar o armazenamento local por um servidor sem mexer nas telas.
 */
import type { AreaId, Question, Topic } from '../content/types'
import { percent } from './quiz'

export const PROGRESS_VERSION = 1

export interface AnswerRecord {
  attempts: number
  correct: number
  lastCorrect: boolean
  lastAt: string
}

export interface ExamItem {
  questionId: string
  /** Índice original da alternativa escolhida, ou null se ficou em branco */
  chosen: number | null
}

export interface ExamRecord {
  id: string
  at: string
  areas: AreaId[]
  durationSec: number
  /** Ids do PDEQ (`es-01`) e do banco de vestibular (`assunto:número`) */
  items: ExamItem[]
  /** De onde vieram as questões (simulados antigos: só do PDEQ) */
  source?: 'banco' | 'pdeq' | 'ambos'
  /** Placar calculado na entrega, para listar sem carregar o banco */
  result?: { correct: number; total: number }
}

export interface Progress {
  version: typeof PROGRESS_VERSION
  answers: Record<string, AnswerRecord>
  studied: Record<string, string>
  exams: ExamRecord[]
}

export const emptyProgress = (): Progress => ({
  version: PROGRESS_VERSION,
  answers: {},
  studied: {},
  exams: [],
})

/** Lê dados salvos com tolerância: qualquer coisa inesperada vira progresso vazio. */
export function migrate(raw: unknown): Progress {
  if (!raw || typeof raw !== 'object') return emptyProgress()
  const data = raw as Partial<Progress>
  if (data.version !== PROGRESS_VERSION) return emptyProgress()
  return {
    version: PROGRESS_VERSION,
    answers: data.answers && typeof data.answers === 'object' ? data.answers : {},
    studied: data.studied && typeof data.studied === 'object' ? data.studied : {},
    exams: Array.isArray(data.exams) ? data.exams : [],
  }
}

export function recordAnswer(p: Progress, questionId: string, correct: boolean, at: string): Progress {
  const prev = p.answers[questionId]
  return {
    ...p,
    answers: {
      ...p.answers,
      [questionId]: {
        attempts: (prev?.attempts ?? 0) + 1,
        correct: (prev?.correct ?? 0) + (correct ? 1 : 0),
        lastCorrect: correct,
        lastAt: at,
      },
    },
  }
}

export function markStudied(p: Progress, topicId: string, at: string): Progress {
  return { ...p, studied: { ...p.studied, [topicId]: at } }
}

export function unmarkStudied(p: Progress, topicId: string): Progress {
  const studied = { ...p.studied }
  delete studied[topicId]
  return { ...p, studied }
}

export function addExam(p: Progress, exam: ExamRecord, questions: ReadonlyMap<string, Question>, at: string): Progress {
  let next: Progress = { ...p, exams: [exam, ...p.exams].slice(0, 50) }
  for (const item of exam.items) {
    const q = questions.get(item.questionId)
    if (q && item.chosen !== null) next = recordAnswer(next, q.id, item.chosen === q.answer, at)
  }
  return next
}

export interface Mastery {
  /** Questões do tema já respondidas ao menos uma vez */
  answered: number
  /** Questões cuja última resposta foi certa */
  mastered: number
  total: number
  /** Domínio em %: questões certas na última tentativa sobre o total do tema */
  score: number
}

export function masteryOf(p: Progress, questions: readonly Question[]): Mastery {
  let answered = 0
  let mastered = 0
  for (const q of questions) {
    const r = p.answers[q.id]
    if (!r) continue
    answered++
    if (r.lastCorrect) mastered++
  }
  return { answered, mastered, total: questions.length, score: percent(mastered, questions.length) }
}

export interface ExamScore {
  total: number
  correct: number
  blank: number
  score: number
  byTopic: Record<string, { total: number; correct: number }>
}

export function scoreExam(exam: ExamRecord, questions: ReadonlyMap<string, Question>): ExamScore {
  const byTopic: ExamScore['byTopic'] = {}
  let correct = 0
  let blank = 0
  for (const item of exam.items) {
    const q = questions.get(item.questionId)
    if (!q) continue
    const t = (byTopic[q.topic] ??= { total: 0, correct: 0 })
    t.total++
    if (item.chosen === null) blank++
    else if (item.chosen === q.answer) {
      correct++
      t.correct++
    }
  }
  const total = exam.items.length
  return { total, correct, blank, score: percent(correct, total), byTopic }
}

/**
 * Temas para revisar: os com pior domínio entre os que o estudante já praticou.
 * Temas nunca praticados aparecem depois, na ordem do curso.
 */
export function suggestTopics(
  p: Progress,
  topics: readonly Topic[],
  questionsOf: (topicId: string) => Question[],
  limit = 3,
): Array<{ topic: Topic; mastery: Mastery }> {
  const rows = topics.map((topic) => ({ topic, mastery: masteryOf(p, questionsOf(topic.id)) }))
  const practiced = rows
    .filter((r) => r.mastery.answered > 0 && r.mastery.score < 80)
    .sort((a, b) => a.mastery.score - b.mastery.score)
  const fresh = rows.filter((r) => r.mastery.answered === 0)
  return [...practiced, ...fresh].slice(0, limit)
}
