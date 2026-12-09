/** Cálculos do painel do professor. Funções puras: recebem dados, devolvem números. */
import type { Question } from '../content/types'
import { formatPhone } from '../domain/format'
import { percent } from '../domain/quiz'
import type { Assignment, RosterEntry, Submission } from './types'

export type AssignmentStatus = 'entregue' | 'atrasada' | 'pendente' | 'perdida'

export const STATUS_LABEL: Record<AssignmentStatus, string> = {
  entregue: 'Entregue',
  atrasada: 'Atrasada',
  pendente: 'Pendente',
  perdida: 'Não entregue',
}

/** Situação de uma atividade para um aluno. */
export function statusOf(a: Assignment, sub: Submission | undefined, now = Date.now()): AssignmentStatus {
  if (sub) return sub.late ? 'atrasada' : 'entregue'
  if (a.due_at && now > Date.parse(a.due_at)) return a.allow_late ? 'atrasada' : 'perdida'
  return 'pendente'
}

/** Média das entregas com nota (tarefas ainda não avaliadas ficam de fora). */
export function averageScore(subs: Submission[]): number | null {
  const graded = subs.filter((s) => s.score !== null)
  return graded.length ? Math.round(graded.reduce((t, s) => t + (s.score ?? 0), 0) / graded.length) : null
}

export interface AssignmentSummary {
  assignment: Assignment
  delivered: number
  students: number
  late: number
  missing: number
  average: number | null
}

export function summarizeAssignments(
  assignments: Assignment[],
  submissions: Submission[],
  students: RosterEntry[],
  now = Date.now(),
): AssignmentSummary[] {
  return assignments.map((a) => {
    const subs = submissions.filter((s) => s.assignment_id === a.id)
    const overdue = Boolean(a.due_at && now > Date.parse(a.due_at))
    return {
      assignment: a,
      delivered: subs.length,
      students: students.length,
      late: subs.filter((s) => s.late).length,
      missing: overdue ? students.filter((st) => !subs.some((s) => s.student_id === st.user_id)).length : 0,
      average: averageScore(subs),
    }
  })
}

export interface StudentSummary {
  student: RosterEntry
  delivered: number
  late: number
  missing: number
  average: number | null
  scores: Record<string, number | null>
}

export function summarizeStudents(
  assignments: Assignment[],
  submissions: Submission[],
  students: RosterEntry[],
  now = Date.now(),
): StudentSummary[] {
  return students.map((student) => {
    const mine = submissions.filter((s) => s.student_id === student.user_id)
    const scores: Record<string, number | null> = {}
    let missing = 0
    for (const a of assignments) {
      const s = mine.find((x) => x.assignment_id === a.id)
      scores[a.id] = s ? s.score : null
      if (!s && a.due_at && now > Date.parse(a.due_at)) missing++
    }
    return {
      student,
      delivered: mine.length,
      late: mine.filter((s) => s.late).length,
      missing,
      average: averageScore(mine),
      scores,
    }
  })
}

export interface TopicStat {
  topicId: string
  answered: number
  correct: number
  score: number
}

/** Acerto da turma por tema, somando todas as respostas de todas as entregas. */
export function topicStats(submissions: Submission[], questions: ReadonlyMap<string, Question>): TopicStat[] {
  const acc = new Map<string, { answered: number; correct: number }>()
  for (const s of submissions) {
    for (const ans of s.answers) {
      const q = questions.get(ans.questionId)
      if (!q) continue
      const t = acc.get(q.topic) ?? { answered: 0, correct: 0 }
      t.answered++
      if (ans.chosen === q.answer) t.correct++
      acc.set(q.topic, t)
    }
  }
  return [...acc]
    .map(([topicId, t]) => ({ topicId, ...t, score: percent(t.correct, t.answered) }))
    .sort((a, b) => a.score - b.score)
}

export interface QuestionStat {
  question: Question
  answered: number
  wrong: number
  /** Alternativa errada mais escolhida (índice original), se houver */
  commonWrong: number | null
}

/** Questões que a turma mais errou: bom roteiro para a próxima aula. */
export function hardestQuestions(
  submissions: Submission[],
  questions: ReadonlyMap<string, Question>,
  limit = 5,
): QuestionStat[] {
  const acc = new Map<string, { answered: number; wrong: number; picks: number[] }>()
  for (const s of submissions) {
    for (const ans of s.answers) {
      const q = questions.get(ans.questionId)
      if (!q) continue
      const t = acc.get(q.id) ?? { answered: 0, wrong: 0, picks: Array(q.options.length).fill(0) }
      t.answered++
      if (ans.chosen !== q.answer) {
        t.wrong++
        if (ans.chosen !== null) t.picks[ans.chosen]++
      }
      acc.set(q.id, t)
    }
  }
  return [...acc]
    .filter(([, t]) => t.wrong > 0)
    .map(([id, t]) => {
      const max = Math.max(...t.picks)
      return {
        question: questions.get(id)!,
        answered: t.answered,
        wrong: t.wrong,
        commonWrong: max > 0 ? t.picks.indexOf(max) : null,
      }
    })
    .sort((a, b) => b.wrong / b.answered - a.wrong / a.answered || b.wrong - a.wrong)
    .slice(0, limit)
}

/** Planilha de notas (CSV com ; para abrir direto no Excel em português). */
export function gradesCsv(assignments: Assignment[], rows: StudentSummary[]): string {
  const esc = (v: string | number | null) => {
    const s = v === null ? '' : String(v)
    return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  const head = ['Aluno', 'E-mail', 'Telefone', ...assignments.map((a) => a.title), 'Média', 'Entregues', 'Atrasadas', 'Não entregues']
  const lines = rows.map((r) => [
    r.student.full_name,
    r.student.email ?? '',
    r.student.phone ? formatPhone(r.student.phone) : '',
    ...assignments.map((a) => r.scores[a.id]),
    r.average,
    r.delivered,
    r.late,
    r.missing,
  ])
  return '﻿' + [head, ...lines].map((l) => l.map(esc).join(';')).join('\r\n')
}
