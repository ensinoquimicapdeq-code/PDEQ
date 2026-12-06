import { useMemo, useState } from 'react'
import { balanceEquation, countSide, parseEquation } from '../domain/chemistry/balance'
import { prettyFormula } from '../domain/chemistry/formula'
import { Icon } from './Icon'

const EQUATIONS = [
  'CH4 + O2 -> CO2 + H2O',
  'H2 + O2 -> H2O',
  'N2 + H2 -> NH3',
  'Fe + O2 -> Fe2O3',
  'C3H8 + O2 -> CO2 + H2O',
  'Al + HCl -> AlCl3 + H2',
]

/** Cores CPK, as dos modelos moleculares de bancada. */
const CPK: Record<string, string> = {
  H: '#ffffff',
  C: '#2b2f38',
  O: '#e0352b',
  N: '#3050f8',
  Fe: '#e06633',
  Al: '#a9aeb8',
  Cl: '#1fb33a',
}

const MAX_DOTS = 14
const MAX_COEF = 12

function Dots({ symbol, n }: { symbol: string; n: number }) {
  const shown = Math.min(n, MAX_DOTS)
  return (
    <span className="atom-dots" aria-hidden="true">
      {Array.from({ length: shown }, (_, i) => (
        <span
          key={i}
          className="atom-dot"
          style={{ background: CPK[symbol] ?? '#8c96a8', animationDelay: `${i * 18}ms` }}
        />
      ))}
      {n > MAX_DOTS && <span className="atom-more mono">+{n - MAX_DOTS}</span>}
    </span>
  )
}

export function AtomBalance() {
  const [index, setIndex] = useState(0)
  const equation = useMemo(() => {
    const parsed = parseEquation(EQUATIONS[index])
    const solution = balanceEquation(EQUATIONS[index]).coefficients
    const species = [...parsed.reactants, ...parsed.products]
    const elements = [...new Set(species.flatMap((s) => [...s.atoms.keys()]))]
    return { parsed, solution, elements }
  }, [index])
  const { parsed, solution, elements } = equation
  const nr = parsed.reactants.length
  const [coefs, setCoefs] = useState<number[]>(() => solution.map(() => 1))

  const left = countSide(parsed.reactants, coefs.slice(0, nr))
  const right = countSide(parsed.products, coefs.slice(nr))
  const off = elements.filter((el) => left.get(el) !== right.get(el))
  const balanced = off.length === 0
  const factor = balanced ? coefs[0] / solution[0] : 1
  const minimal = balanced && factor === 1

  const change = (i: number, delta: number) =>
    setCoefs((c) => c.map((v, k) => (k === i ? Math.min(MAX_COEF, Math.max(1, v + delta)) : v)))

  const next = () => {
    const n = (index + 1) % EQUATIONS.length
    setIndex(n)
    setCoefs(balanceEquation(EQUATIONS[n]).coefficients.map(() => 1))
  }

  const species = [...parsed.reactants, ...parsed.products]
  const first = off[0]

  return (
    <section className={`balance ${balanced ? 'is-balanced' : ''}`} aria-labelledby="balance-title">
      <div className="balance-head">
        <p id="balance-title" className="balance-title">
          Balanceie a equação
        </p>
        <button type="button" className="btn-text" onClick={next}>
          <Icon name="refresh" size={16} /> Outra equação
        </button>
      </div>

      <div className="equation" role="group" aria-label="Coeficientes da equação">
        {species.map((s, i) => (
          <div className="equation-term" key={`${index}-${i}`}>
            {i === nr && (
              <span className="equation-arrow" aria-label="produz">
                →
              </span>
            )}
            {i > 0 && i !== nr && <span className="equation-plus">+</span>}
            <div className="species">
              <div className="stepper">
                <button
                  type="button"
                  onClick={() => change(i, -1)}
                  disabled={coefs[i] <= 1}
                  aria-label={`Diminuir coeficiente de ${prettyFormula(s.formula)}`}
                >
                  <Icon name="minus" size={16} />
                </button>
                <output className="coef" aria-live="polite" aria-label={`Coeficiente de ${prettyFormula(s.formula)}`}>
                  {coefs[i]}
                </output>
                <button
                  type="button"
                  onClick={() => change(i, 1)}
                  disabled={coefs[i] >= MAX_COEF}
                  aria-label={`Aumentar coeficiente de ${prettyFormula(s.formula)}`}
                >
                  <Icon name="plus" size={16} />
                </button>
              </div>
              <span className="species-formula">{prettyFormula(s.formula)}</span>
            </div>
          </div>
        ))}
      </div>

      <table className="tally">
        <caption className="visually-hidden">Contagem de átomos em cada lado</caption>
        <thead>
          <tr>
            <th scope="col">Átomo</th>
            <th scope="col">Reagentes</th>
            <th scope="col">Produtos</th>
          </tr>
        </thead>
        <tbody>
          {elements.map((el) => {
            const l = left.get(el) ?? 0
            const r = right.get(el) ?? 0
            return (
              <tr key={el} className={l === r ? 'is-even' : ''}>
                <th scope="row" className="mono">
                  {el}
                </th>
                <td>
                  <Dots symbol={el} n={l} />
                  <span className="mono tally-n">{l}</span>
                </td>
                <td>
                  <Dots symbol={el} n={r} />
                  <span className="mono tally-n">{r}</span>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>

      <p className="balance-status" role="status">
        {balanced && minimal && 'Balanceada. Os átomos de cada elemento são os mesmos dos dois lados.'}
        {balanced && !minimal && `Balanceada, mas dá para dividir todos os coeficientes por ${factor}.`}
        {!balanced &&
          `${first}: ${left.get(first) ?? 0} nos reagentes e ${right.get(first) ?? 0} nos produtos.`}
      </p>
    </section>
  )
}
