import { describe, expect, it } from 'vitest'
import { QUESTIONS, QUESTION_BY_ID, TOPICS, questionsOf } from '../content'
import {
  addExam,
  emptyProgress,
  masteryOf,
  migrate,
  recordAnswer,
  scoreExam,
  suggestTopics,
  type ExamRecord,
} from './progress'
import { buildExam, displayedOptions, isCorrect, prepareQuestion, seededRng } from './quiz'

describe('quiz', () => {
  it('embaralha alternativas sem perder a resposta certa', () => {
    const q = QUESTIONS[0]
    for (let seed = 1; seed < 20; seed++) {
      const p = prepareQuestion(q, seededRng(seed))
      const shown = displayedOptions(p)
      expect([...shown].sort()).toEqual([...q.options].sort())
      const correctIndex = shown.indexOf(q.options[q.answer])
      expect(isCorrect(p, correctIndex)).toBe(true)
      expect(shown.filter((_, i) => isCorrect(p, i))).toHaveLength(1)
    }
  })

  it('monta simulado só com as áreas escolhidas e sem repetir questões', () => {
    const exam = buildExam({ areas: ['organica'], count: 10 }, TOPICS, QUESTIONS, seededRng(7))
    expect(exam).toHaveLength(10)
    const topicArea = new Map(TOPICS.map((t) => [t.id, t.area]))
    expect(exam.every((p) => topicArea.get(p.question.topic) === 'organica')).toBe(true)
    expect(new Set(exam.map((p) => p.question.id)).size).toBe(10)
  })

  it('distribui o simulado entre os temas', () => {
    const exam = buildExam({ areas: ['geral'], count: 12 }, TOPICS, QUESTIONS, seededRng(3))
    const perTopic = new Map<string, number>()
    for (const p of exam) perTopic.set(p.question.topic, (perTopic.get(p.question.topic) ?? 0) + 1)
    expect(Math.max(...perTopic.values())).toBe(2)
  })

  it('não passa do total disponível', () => {
    const all = QUESTIONS.filter((q) => TOPICS.find((t) => t.id === q.topic)?.area === 'laboratorio')
    const exam = buildExam({ areas: ['laboratorio'], count: 999 }, TOPICS, QUESTIONS, seededRng(1))
    expect(exam).toHaveLength(all.length)
  })
})

describe('progresso', () => {
  const now = '2026-12-05T12:00:00.000Z'

  it('registra tentativas e a última resposta', () => {
    let p = emptyProgress()
    p = recordAnswer(p, 'ea-01', false, now)
    p = recordAnswer(p, 'ea-01', true, now)
    expect(p.answers['ea-01']).toEqual({ attempts: 2, correct: 1, lastCorrect: true, lastAt: now })
  })

  it('calcula domínio do tema pela última resposta', () => {
    const qs = questionsOf('estrutura-atomica')
    let p = emptyProgress()
    p = recordAnswer(p, qs[0].id, true, now)
    p = recordAnswer(p, qs[1].id, false, now)
    const m = masteryOf(p, qs)
    expect(m).toMatchObject({ answered: 2, mastered: 1, total: qs.length })
    expect(m.score).toBe(Math.round((1 / qs.length) * 100))
  })

  it('corrige simulado e alimenta o histórico de respostas', () => {
    const [a, b, c] = questionsOf('solucoes')
    const exam: ExamRecord = {
      id: 'x',
      at: now,
      areas: ['fisico-quimica'],
      durationSec: 60,
      items: [
        { questionId: a.id, chosen: a.answer },
        { questionId: b.id, chosen: (b.answer + 1) % b.options.length },
        { questionId: c.id, chosen: null },
      ],
    }
    const s = scoreExam(exam, QUESTION_BY_ID)
    expect(s).toMatchObject({ total: 3, correct: 1, blank: 1, score: 33 })
    const p = addExam(emptyProgress(), exam, QUESTION_BY_ID, now)
    expect(p.exams).toHaveLength(1)
    expect(Object.keys(p.answers)).toEqual([a.id, b.id])
  })

  it('sugere primeiro os temas praticados com pior domínio', () => {
    const weak = questionsOf('isomeria')
    let p = emptyProgress()
    p = recordAnswer(p, weak[0].id, false, now)
    const s = suggestTopics(p, TOPICS, questionsOf)
    expect(s[0].topic.id).toBe('isomeria')
  })

  it('descarta dados salvos inválidos', () => {
    expect(migrate(null)).toEqual(emptyProgress())
    expect(migrate({ version: 99 })).toEqual(emptyProgress())
    expect(migrate('lixo')).toEqual(emptyProgress())
  })
})

describe('telefone', () => {
  it('formata celular e fixo, também durante a digitação', async () => {
    const { formatPhone, phoneDigits, validPhone } = await import('./format')
    expect(formatPhone('98988887777')).toBe('(98) 98888-7777')
    expect(formatPhone('9832221111')).toBe('(98) 3222-1111')
    expect(formatPhone('989')).toBe('(98) 9')
    expect(formatPhone('+55 (98) 98888-7777')).toBe('(98) 98888-7777')
    expect(phoneDigits('+55 98 98888-7777')).toBe('98988887777')
    expect(validPhone('98988887777')).toBe(true)
    expect(validPhone('9832221111')).toBe(true)
    expect(validPhone('988887777')).toBe(false)
    expect(validPhone('08988887777')).toBe(false)
  })
})
