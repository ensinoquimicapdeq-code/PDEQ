import { useState } from 'react'
import { ELEMENTS_BY_SYMBOL } from '../domain/chemistry/elements'
import { molarMass, prettyFormula } from '../domain/chemistry/formula'
import { scientific } from '../domain/format'

const EXAMPLES = ['H2O', 'NaCl', 'H2SO4', 'C6H12O6', 'Ca(OH)2', 'CuSO4·5H2O']
const fmt = (n: number, d = 3) => n.toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d })

function compute(formula: string) {
  try {
    return { ok: true as const, ...molarMass(formula) }
  } catch (e) {
    return { ok: false as const, message: e instanceof Error ? e.message : 'Fórmula inválida.' }
  }
}

export default function MolarMassSim() {
  const [formula, setFormula] = useState('H2SO4')
  const [grams, setGrams] = useState(10)
  const result = compute(formula)

  return (
    <div className="sim">
      <label className="field">
        <span>Fórmula</span>
        <input
          className="mono big-input"
          value={formula}
          onChange={(e) => setFormula(e.target.value)}
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
        />
      </label>
      <div className="filter" aria-label="Exemplos">
        {EXAMPLES.map((ex) => (
          <button key={ex} type="button" className="chip mono" onClick={() => setFormula(ex)}>
            {prettyFormula(ex)}
          </button>
        ))}
      </div>

      <div className="sim-output" aria-live="polite">
        {!result.ok ? (
          <p className="sim-error">{result.message}</p>
        ) : (
          <>
            <p className="mm-total">
              <span className="mm-formula">M({prettyFormula(formula)})</span>
              <span className="mono">= {fmt(result.total)} g/mol</span>
            </p>
            <div className="table-wrap">
              <table className="data-table">
                <caption className="visually-hidden">Cálculo da massa molar por elemento</caption>
                <thead>
                  <tr>
                    <th scope="col">Elemento</th>
                    <th scope="col">Átomos</th>
                    <th scope="col">Massa atômica</th>
                    <th scope="col">Subtotal</th>
                    <th scope="col">% em massa</th>
                  </tr>
                </thead>
                <tbody>
                  {result.lines.map((l) => (
                    <tr key={l.symbol}>
                      <th scope="row">
                        <span className="mono">{l.symbol}</span> {ELEMENTS_BY_SYMBOL.get(l.symbol)?.name}
                      </th>
                      <td className="mono">{l.count}</td>
                      <td className="mono">{fmt(l.atomicMass)}</td>
                      <td className="mono">{fmt(l.subtotal)}</td>
                      <td className="mono">{fmt((l.subtotal / result.total) * 100, 1)}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mm-convert">
              <label className="field">
                <span>Massa da amostra (g)</span>
                <input
                  type="number"
                  min={0}
                  step="any"
                  inputMode="decimal"
                  className="mono"
                  value={grams}
                  onChange={(e) => setGrams(Number(e.target.value))}
                />
              </label>
              <p className="mono mm-line">
                n = {fmt(grams, 2)} g ÷ {fmt(result.total, 2)} g/mol = <b>{fmt(grams / result.total, 4)} mol</b>
              </p>
              <p className="mono mm-line">
                N = {scientific((grams / result.total) * 6.022e23)} entidades
              </p>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
