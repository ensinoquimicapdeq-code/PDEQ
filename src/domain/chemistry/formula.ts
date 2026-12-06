import { ELEMENTS_BY_SYMBOL } from './elements'

export class FormulaError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'FormulaError'
  }
}

export type AtomCount = Map<string, number>

const SUBSCRIPT_DIGITS = '₀₁₂₃₄₅₆₇₈₉'

/** Troca índices ₂ por 2 e padroniza o ponto de hidrato. */
export function normalizeFormula(input: string): string {
  return input
    .trim()
    .replace(/[₀-₉]/g, (d) => String(SUBSCRIPT_DIGITS.indexOf(d)))
    .replace(/[·•*]/g, '.')
    .replace(/\s+/g, '')
}

/** Escreve os índices de uma fórmula como subscritos: H2SO4 → H₂SO₄, CuSO4.5H2O → CuSO₄·5H₂O. */
export function prettyFormula(input: string): string {
  const normal = normalizeFormula(input)
  let out = ''
  for (let i = 0; i < normal.length; i++) {
    const ch = normal[i]
    if (ch === '.') {
      out += '·'
    } else if (/\d/.test(ch) && i > 0 && /[A-Za-z)\]]|[₀-₉]/.test(out[out.length - 1] ?? '')) {
      out += SUBSCRIPT_DIGITS[Number(ch)]
    } else {
      out += ch
    }
  }
  return out
}

function addInto(target: AtomCount, source: AtomCount, factor: number) {
  for (const [el, n] of source) target.set(el, (target.get(el) ?? 0) + n * factor)
}

/**
 * Conta os átomos de uma fórmula. Aceita parênteses, colchetes e hidratos:
 * "Ca(OH)2", "K4[Fe(CN)6]", "CuSO4·5H2O", "H₂O".
 */
export function parseFormula(input: string): AtomCount {
  const text = normalizeFormula(input)
  if (!text) throw new FormulaError('Digite uma fórmula, por exemplo H2O.')

  const total: AtomCount = new Map()
  for (const part of text.split('.')) {
    if (!part) throw new FormulaError('Há um ponto de hidrato sem fórmula depois dele.')
    const lead = /^(\d+)/.exec(part)
    const coefficient = lead ? Number(lead[1]) : 1
    const body = lead ? part.slice(lead[1].length) : part
    if (!body) throw new FormulaError(`"${part}" tem só um número. Falta a fórmula.`)
    addInto(total, parseGroup(body), coefficient)
  }
  return total
}

function parseGroup(text: string): AtomCount {
  const stack: AtomCount[] = [new Map()]
  const closers: string[] = []
  let i = 0

  const readNumber = (): number => {
    const m = /^\d+/.exec(text.slice(i))
    if (!m) return 1
    i += m[0].length
    const n = Number(m[0])
    if (n === 0) throw new FormulaError('Índice 0 não existe numa fórmula.')
    return n
  }

  while (i < text.length) {
    const ch = text[i]
    if (ch === '(' || ch === '[') {
      stack.push(new Map())
      closers.push(ch === '(' ? ')' : ']')
      i++
    } else if (ch === ')' || ch === ']') {
      const expected = closers.pop()
      if (expected !== ch) throw new FormulaError(`"${ch}" fecha algo que não foi aberto.`)
      i++
      const group = stack.pop()!
      addInto(stack[stack.length - 1], group, readNumber())
    } else if (/[A-Z]/.test(ch)) {
      const m = /^[A-Z][a-z]?/.exec(text.slice(i))!
      let symbol = m[0]
      // "Co" é cobalto, mas "CO" é carbono + oxigênio: só aceita a minúscula se o símbolo existir.
      if (symbol.length === 2 && !ELEMENTS_BY_SYMBOL.has(symbol)) symbol = symbol[0]
      if (!ELEMENTS_BY_SYMBOL.has(symbol)) throw new FormulaError(`"${symbol}" não é símbolo de nenhum elemento.`)
      i += symbol.length
      const map = stack[stack.length - 1]
      map.set(symbol, (map.get(symbol) ?? 0) + readNumber())
    } else if (/[a-z]/.test(ch)) {
      throw new FormulaError(`Símbolos começam com letra maiúscula: confira "${ch}".`)
    } else if (/\d/.test(ch)) {
      throw new FormulaError('Um número só pode vir depois de um símbolo ou de um parêntese.')
    } else {
      throw new FormulaError(`O caractere "${ch}" não faz parte de uma fórmula.`)
    }
  }
  if (closers.length) throw new FormulaError(`Falta fechar com "${closers[closers.length - 1]}".`)
  return stack[0]
}

export interface MolarMassLine {
  symbol: string
  count: number
  atomicMass: number
  subtotal: number
}

export function molarMass(input: string): { total: number; lines: MolarMassLine[] } {
  const atoms = parseFormula(input)
  const lines: MolarMassLine[] = [...atoms].map(([symbol, count]) => {
    const atomicMass = ELEMENTS_BY_SYMBOL.get(symbol)!.mass
    return { symbol, count, atomicMass, subtotal: atomicMass * count }
  })
  return { total: lines.reduce((s, l) => s + l.subtotal, 0), lines }
}
