import { useState } from 'react'
import { balanceEquation, countSide, type BalancedEquation } from '../domain/chemistry/balance'
import { prettyFormula } from '../domain/chemistry/formula'

const EXAMPLES = [
  'Fe + O2 -> Fe2O3',
  'C6H12O6 + O2 -> CO2 + H2O',
  'Al + H2SO4 -> Al2(SO4)3 + H2',
  'KMnO4 + HCl -> KCl + MnCl2 + Cl2 + H2O',
  'Ca(OH)2 + H3PO4 -> Ca3(PO4)2 + H2O',
]

type Result = { ok: true; eq: BalancedEquation } | { ok: false; message: string }

function solve(input: string): Result {
  try {
    return { ok: true, eq: balanceEquation(input) }
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : 'Não foi possível ler a equação.' }
  }
}

function Side({ eq, from, to }: { eq: BalancedEquation; from: number; to: number }) {
  const species = [...eq.reactants, ...eq.products].slice(from, to)
  return (
    <>
      {species.map((s, i) => (
        <span key={i}>
          {i > 0 && <span className="eq-op"> + </span>}
          {eq.coefficients[from + i] > 1 && <b className="eq-coef">{eq.coefficients[from + i]}</b>}
          {prettyFormula(s.formula)}
        </span>
      ))}
    </>
  )
}

export default function BalancerSim() {
  const [input, setInput] = useState(EXAMPLES[0])
  const [result, setResult] = useState<Result>(() => solve(EXAMPLES[0]))

  const run = (value: string) => {
    setInput(value)
    setResult(solve(value))
  }

  const eq = result.ok ? result.eq : null
  const nr = eq?.reactants.length ?? 0
  const left = eq ? countSide(eq.reactants, eq.coefficients.slice(0, nr)) : null
  const right = eq ? countSide(eq.products, eq.coefficients.slice(nr)) : null

  return (
    <div className="sim">
      <form
        className="sim-form"
        onSubmit={(e) => {
          e.preventDefault()
          run(input)
        }}
      >
        <label className="field">
          <span>Equação sem coeficientes</span>
          <input
            className="mono big-input"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
            aria-describedby="eq-help"
          />
        </label>
        <button type="submit" className="btn btn-primary">
          Balancear
        </button>
      </form>
      <p id="eq-help" className="field-help">
        Separe as substâncias com + e os lados com -&gt; ou =. Índices podem ser números comuns: H2O.
      </p>

      <div className="filter" aria-label="Exemplos">
        {EXAMPLES.map((ex) => (
          <button key={ex} type="button" className="chip mono" onClick={() => run(ex)}>
            {prettyFormula(ex.split(' ')[0])}…
          </button>
        ))}
      </div>

      <div className="sim-output" aria-live="polite">
        {!result.ok && <p className="sim-error">{result.message}</p>}
        {eq && left && right && (
          <>
            <p className="eq-result">
              <Side eq={eq} from={0} to={nr} />
              <span className="eq-arrow"> → </span>
              <Side eq={eq} from={nr} to={eq.coefficients.length} />
            </p>
            <div className="table-wrap">
              <table className="data-table">
                <caption className="visually-hidden">Conferência dos átomos</caption>
                <thead>
                  <tr>
                    <th scope="col">Elemento</th>
                    <th scope="col">Reagentes</th>
                    <th scope="col">Produtos</th>
                  </tr>
                </thead>
                <tbody>
                  {[...left.keys()].map((el) => (
                    <tr key={el}>
                      <th scope="row" className="mono">
                        {el}
                      </th>
                      <td className="mono">{left.get(el)}</td>
                      <td className="mono">{right.get(el)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
