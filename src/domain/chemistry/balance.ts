import { FormulaError, parseFormula, type AtomCount } from './formula'

export interface Species {
  formula: string
  atoms: AtomCount
}

export interface ParsedEquation {
  reactants: Species[]
  products: Species[]
}

export interface BalancedEquation extends ParsedEquation {
  /** Coeficientes na ordem: reagentes, depois produtos. */
  coefficients: number[]
}

const ARROW = /\s*(?:->|→|=>|=|⟶)\s*/

export function parseEquation(input: string): ParsedEquation {
  const sides = input.split(ARROW)
  if (sides.length !== 2) {
    throw new FormulaError('Separe reagentes e produtos com uma seta: "->" ou "=".')
  }
  const [left, right] = sides.map((side, index) => {
    const parts = side.split(/\s+\+\s+|\+/).map((p) => p.trim()).filter(Boolean)
    if (!parts.length) throw new FormulaError(index === 0 ? 'Faltam os reagentes.' : 'Faltam os produtos.')
    return parts.map((formula) => {
      // Ignora coeficientes que a pessoa já tenha escrito: "2H2" vira "H2".
      const clean = formula.replace(/^\d+\s*/, '')
      return { formula: clean, atoms: parseFormula(clean) }
    })
  })
  return { reactants: left, products: right }
}

// ---------- frações exatas com BigInt ----------
type Frac = [bigint, bigint] // numerador, denominador > 0

const gcd = (a: bigint, b: bigint): bigint => {
  a = a < 0n ? -a : a
  b = b < 0n ? -b : b
  while (b) [a, b] = [b, a % b]
  return a
}
const frac = (n: bigint, d: bigint = 1n): Frac => {
  if (d < 0n) [n, d] = [-n, -d]
  const g = gcd(n, d) || 1n
  return [n / g, d / g]
}
const sub = (a: Frac, b: Frac): Frac => frac(a[0] * b[1] - b[0] * a[1], a[1] * b[1])
const mul = (a: Frac, b: Frac): Frac => frac(a[0] * b[0], a[1] * b[1])
const div = (a: Frac, b: Frac): Frac => frac(a[0] * b[1], a[1] * b[0])
const isZero = (a: Frac) => a[0] === 0n

/**
 * Balanceia pela conservação dos átomos: monta a matriz elementos × espécies
 * e encontra o único vetor inteiro positivo no seu núcleo.
 */
export function balanceEquation(input: string): BalancedEquation {
  const parsed = parseEquation(input)
  const species = [...parsed.reactants, ...parsed.products]
  const sign = species.map((_, i) => (i < parsed.reactants.length ? 1n : -1n))

  const elements = [...new Set(species.flatMap((s) => [...s.atoms.keys()]))]
  for (const el of elements) {
    const left = parsed.reactants.some((s) => s.atoms.has(el))
    const right = parsed.products.some((s) => s.atoms.has(el))
    if (left !== right) {
      throw new FormulaError(`O elemento ${el} aparece só de um lado. Confira reagentes e produtos.`)
    }
  }

  const m: Frac[][] = elements.map((el) =>
    species.map((s, j) => frac(BigInt(s.atoms.get(el) ?? 0) * sign[j])),
  )
  const cols = species.length
  const pivotCols: number[] = []
  let row = 0
  for (let col = 0; col < cols && row < m.length; col++) {
    const p = m.findIndex((r, i) => i >= row && !isZero(r[col]))
    if (p === -1) continue
    ;[m[row], m[p]] = [m[p], m[row]]
    const pv = m[row][col]
    m[row] = m[row].map((x) => div(x, pv))
    for (let i = 0; i < m.length; i++) {
      if (i !== row && !isZero(m[i][col])) {
        const f = m[i][col]
        m[i] = m[i].map((x, j) => sub(x, mul(f, m[row][j])))
      }
    }
    pivotCols.push(col)
    row++
  }

  const free = [...Array(cols).keys()].filter((c) => !pivotCols.includes(c))
  if (free.length === 0) throw new FormulaError('Essa equação não pode ser balanceada com essas espécies.')
  if (free.length > 1) {
    throw new FormulaError('Essa equação tem mais de um jeito de balancear. Separe em reações independentes.')
  }

  const f = free[0]
  const solution: Frac[] = Array(cols).fill(frac(0n))
  solution[f] = frac(1n)
  pivotCols.forEach((c, r) => {
    solution[c] = frac(-m[r][f][0], m[r][f][1])
  })

  const lcm = solution.reduce((acc, [, d]) => (acc * d) / gcd(acc, d), 1n)
  let ints = solution.map(([n, d]) => (n * lcm) / d)
  if (ints.every((x) => x <= 0n)) ints = ints.map((x) => -x)
  if (ints.some((x) => x <= 0n)) {
    throw new FormulaError('Não há coeficientes positivos para essa equação. Confira as fórmulas.')
  }
  const g = ints.reduce((a, b) => gcd(a, b))
  return { ...parsed, coefficients: ints.map((x) => Number(x / g)) }
}

/** Soma os átomos de um lado da equação com os coeficientes dados. */
export function countSide(side: Species[], coefficients: number[]): AtomCount {
  const total: AtomCount = new Map()
  side.forEach((s, i) => {
    for (const [el, n] of s.atoms) total.set(el, (total.get(el) ?? 0) + n * coefficients[i])
  })
  return total
}
