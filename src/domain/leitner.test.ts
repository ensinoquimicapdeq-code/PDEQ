import { describe, expect, it } from 'vitest'
import { masteredCount, nextBox, sessionOrder } from './leitner'
import { seededRng } from './quiz'

describe('caixas de Leitner', () => {
  it('sobe uma caixa ao acertar e volta para a 1 ao errar', () => {
    expect(nextBox(undefined, true)).toBe(1)
    expect(nextBox(1, true)).toBe(2)
    expect(nextBox(3, true)).toBe(3)
    expect(nextBox(3, false)).toBe(1)
  })

  it('põe novos e errados antes dos dominados', () => {
    const cards = ['a', 'b', 'c', 'd'].map((id) => ({ id }))
    const order = sessionOrder(cards, { a: 3, b: 1, c: 2 }, seededRng(1)).map((c) => c.id)
    expect(order).toEqual(['d', 'b', 'c', 'a'])
  })

  it('conta os dominados', () => {
    expect(masteredCount([{ id: 'a' }, { id: 'b' }], { a: 3, b: 2 })).toBe(1)
  })
})
