/**
 * Repetição espaçada simples (caixas de Leitner): acertou, o cartão sobe uma caixa;
 * errou, volta para a 1. Na revisão, vêm primeiro os novos e os da caixa mais baixa.
 */
import { shuffle, type Rng } from './quiz'

export type Box = 1 | 2 | 3
export type Boxes = Record<string, Box>

export const MASTERED: Box = 3

export function nextBox(box: Box | undefined, knew: boolean): Box {
  if (!knew) return 1
  return Math.min(MASTERED, (box ?? 0) + 1) as Box
}

/** Ordem da sessão: novos e errados primeiro, dominados por último; embaralha dentro de cada caixa. */
export function sessionOrder<T extends { id: string }>(cards: readonly T[], boxes: Boxes, rng: Rng = Math.random): T[] {
  const level = (c: T) => boxes[c.id] ?? 0
  return shuffle(cards, rng).sort((a, b) => level(a) - level(b))
}

export function masteredCount(cards: readonly { id: string }[], boxes: Boxes): number {
  return cards.filter((c) => boxes[c.id] === MASTERED).length
}
