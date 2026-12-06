import type { ChoiceQuestion, SumQuestion, TrueFalseQuestion } from './types'

export const LETTERS = 'ABCDE'

/** Quantas alternativas a questão tem (em texto ou na figura). */
export const optionCount = (q: ChoiceQuestion) => q.opts?.length ?? q.nopts ?? 5

export const gradeChoice = (q: ChoiceQuestion, chosen: number) => chosen === q.ans

export type Mark = 0 | 1 | null

export interface ItemsResult {
  right: number
  total: number
  /** A questão só conta como certa com todos os itens certos. */
  correct: boolean
}

export function gradeItems(q: TrueFalseQuestion, marks: Mark[]): ItemsResult {
  const right = q.ans.reduce<number>((sum, expected, i) => sum + (marks[i] === expected ? 1 : 0), 0)
  return { right, total: q.ans.length, correct: right === q.ans.length }
}

export const gradeSum = (q: SumQuestion, sum: number) => sum === q.ans

/** Decompõe uma soma nos itens que a formam: 18 → [2, 16]. */
export function sumParts(total: number): number[] {
  const parts: number[] = []
  for (let value = 1; value <= total; value *= 2) if (total & value) parts.push(value)
  return parts
}

/** Itens corretos de uma somatória. */
export const correctParts = (q: SumQuestion) => q.parts ?? sumParts(q.ans)

export const twoDigits = (n: number) => String(n).padStart(2, '0')

/** "02 + 16 = 18" */
export const sumExpression = (q: SumQuestion) => `${correctParts(q).map(twoDigits).join(' + ')} = ${twoDigits(q.ans)}`

export function itemLabels(q: TrueFalseQuestion): [yes: string, no: string] {
  return q.labels === 'CE' ? ['C', 'E'] : ['V', 'F']
}

export function itemWords(q: TrueFalseQuestion): [yes: string, no: string] {
  return q.labels === 'CE' ? ['Certo', 'Errado'] : ['Verdadeiro', 'Falso']
}
