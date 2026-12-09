import { describe, expect, it } from 'vitest'
import { QUESTION_BY_ID, questionsOf } from '../content'
import { averageScore, gradesCsv, hardestQuestions, statusOf, summarizeAssignments, summarizeStudents, topicStats } from './analytics'
import type { Assignment, RosterEntry, Submission } from './types'

const NOW = Date.parse('2026-12-10T12:00:00Z')
const qs = questionsOf('estequiometria').slice(0, 2)

const assignment = (id: string, due: string | null, allowLate = true): Assignment => ({
  id, class_id: 'c', title: `Atividade ${id}`, instructions: '', kind: 'exercicios',
  topic_ids: ['estequiometria'], question_ids: qs.map((q) => q.id), due_at: due, allow_late: allowLate,
  created_by: 'p', created_at: '2026-12-01T00:00:00Z',
})
const student = (id: string, name: string): RosterEntry => ({
  user_id: id, full_name: name, avatar_url: null, email: `${id}@x.com`, phone: null, role: 'student', joined_at: '2026-12-01T00:00:00Z',
})
const submission = (aid: string, sid: string, chosen: number[], late = false): Submission => {
  const correct = qs.filter((q, i) => chosen[i] === q.answer).length
  return {
    id: `${aid}-${sid}`, assignment_id: aid, class_id: 'c', student_id: sid,
    answers: qs.map((q, i) => ({ questionId: q.id, chosen: chosen[i] })),
    correct, total: qs.length, score: Math.round((100 * correct) / qs.length), late, submitted_at: '2026-12-05T00:00:00Z',
  }
}

const past = assignment('a1', '2026-12-09T00:00:00Z')
const future = assignment('a2', '2026-12-20T00:00:00Z')
const closed = assignment('a3', '2026-12-09T00:00:00Z', false)
const ana = student('ana', 'Ana')
const bia = student('bia', 'Bia')
const right = qs.map((q) => q.answer)
const wrong = qs.map((q) => (q.answer + 1) % q.options.length)
const subs = [submission('a1', 'ana', right), submission('a1', 'bia', wrong, true), submission('a2', 'ana', [right[0], wrong[1]])]

describe('painel do professor', () => {
  it('classifica a situação de cada atividade', () => {
    expect(statusOf(past, subs[0], NOW)).toBe('entregue')
    expect(statusOf(past, subs[1], NOW)).toBe('atrasada')
    expect(statusOf(future, undefined, NOW)).toBe('pendente')
    expect(statusOf(past, undefined, NOW)).toBe('atrasada')
    expect(statusOf(closed, undefined, NOW)).toBe('perdida')
  })

  it('resume entregas e médias por atividade', () => {
    const [a1, a2] = summarizeAssignments([past, future], subs, [ana, bia], NOW)
    expect(a1).toMatchObject({ delivered: 2, late: 1, missing: 0, average: 50 })
    expect(a2).toMatchObject({ delivered: 1, missing: 0, average: 50 })
  })

  it('conta pendências só depois do prazo', () => {
    const [a2] = summarizeAssignments([closed], [], [ana, bia], NOW)
    expect(a2.missing).toBe(2)
  })

  it('resume cada aluno', () => {
    const [rAna, rBia] = summarizeStudents([past, future, closed], subs, [ana, bia], NOW)
    expect(rAna).toMatchObject({ delivered: 2, late: 0, missing: 1, average: 75 })
    expect(rBia).toMatchObject({ delivered: 1, late: 1, missing: 1, average: 0 })
    expect(rBia.scores).toEqual({ a1: 0, a2: null, a3: null })
  })

  it('calcula acerto por tema e as questões mais erradas', () => {
    const [t] = topicStats(subs, QUESTION_BY_ID)
    expect(t).toMatchObject({ topicId: 'estequiometria', answered: 6, correct: 3, score: 50 })
    const hard = hardestQuestions(subs, QUESTION_BY_ID)
    expect(hard[0].question.id).toBe(qs[1].id)
    expect(hard[0]).toMatchObject({ answered: 3, wrong: 2, commonWrong: wrong[1] })
  })

  it('gera planilha que abre no Excel', () => {
    const csv = gradesCsv([past, future], summarizeStudents([past, future], subs, [ana], NOW))
    expect(csv.startsWith('﻿')).toBe(true)
    const [head, row] = csv.slice(1).split('\r\n')
    expect(head).toBe('Aluno;E-mail;Telefone;Atividade a1;Atividade a2;Média;Entregues;Atrasadas;Não entregues')
    expect(row).toBe('Ana;ana@x.com;;100;50;75;2;0;0')
  })
})

describe('tarefas sem nota', () => {
  it('ficam fora da média até o professor avaliar', () => {
    const pending: Submission = { ...submission('a1', 'ana', right), id: 't', score: null }
    expect(averageScore([pending])).toBeNull()
    expect(averageScore([pending, { ...pending, id: 'u', score: 80 }])).toBe(80)
  })
})
