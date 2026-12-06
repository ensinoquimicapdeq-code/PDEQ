import type { AreaId, Question, Topic } from '../content/types'

export type Rng = () => number

/** Gerador pseudoaleatório com semente (mulberry32): mesma semente, mesma ordem. */
export function seededRng(seed: number): Rng {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function shuffle<T>(items: readonly T[], rng: Rng = Math.random): T[] {
  const out = [...items]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

/** Questão com as alternativas embaralhadas. `order[k]` é o índice original da alternativa exibida em k. */
export interface PreparedQuestion {
  question: Question
  order: number[]
}

export function prepareQuestion(question: Question, rng: Rng = Math.random): PreparedQuestion {
  return { question, order: shuffle(question.options.map((_, i) => i), rng) }
}

export function displayedOptions(p: PreparedQuestion): string[] {
  return p.order.map((i) => p.question.options[i])
}

export function isCorrect(p: PreparedQuestion, displayedIndex: number): boolean {
  return p.order[displayedIndex] === p.question.answer
}

export interface ExamConfig {
  areas: AreaId[]
  count: number
}

/**
 * Monta um simulado equilibrado: sorteia as questões tema a tema, em rodízio,
 * para que nenhum tema domine a prova.
 */
export function buildExam(
  config: ExamConfig,
  topics: readonly Topic[],
  questions: readonly Question[],
  rng: Rng = Math.random,
): PreparedQuestion[] {
  const chosenTopics = shuffle(
    topics.filter((t) => config.areas.includes(t.area)),
    rng,
  )
  const pools = chosenTopics.map((t) => shuffle(questions.filter((q) => q.topic === t.id), rng))
  const picked: Question[] = []
  while (picked.length < config.count && pools.some((p) => p.length)) {
    for (const pool of pools) {
      const q = pool.pop()
      if (q) picked.push(q)
      if (picked.length === config.count) break
    }
  }
  return shuffle(picked, rng).map((q) => prepareQuestion(q, rng))
}

export function percent(part: number, total: number): number {
  return total === 0 ? 0 : Math.round((part / total) * 100)
}
