import { useMemo, useState } from 'react'
import { electronsPerShell, formatDistribution, paulingDistribution } from '../domain/chemistry/electron-config'
import { CATEGORY_LABEL, ELEMENTS, formatMass, type ChemicalElement, type ElementCategory } from '../domain/chemistry/elements'

const SHELLS = 'KLMNOPQ'
const CATEGORIES = Object.keys(CATEGORY_LABEL) as ElementCategory[]
const PAULING_EXCEPTIONS = new Set([24, 29, 41, 42, 44, 45, 46, 47, 57, 58, 64, 78, 79, 89, 90, 91, 92, 93, 96])

function gridPosition(e: ChemicalElement) {
  if (e.group !== null) return { gridColumn: e.group, gridRow: e.period }
  // lantanídeos e actinídeos em duas linhas separadas, abaixo da tabela
  const start = e.period === 6 ? 57 : 89
  return { gridColumn: 3 + (e.number - start) + 1, gridRow: e.period + 3 }
}

export default function PeriodicTableSim() {
  const [selected, setSelected] = useState<ChemicalElement>(ELEMENTS[5])
  const [highlight, setHighlight] = useState<ElementCategory | null>(null)
  const [query, setQuery] = useState('')

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return null
    return new Set(
      ELEMENTS.filter(
        (e) => e.symbol.toLowerCase() === q || e.name.toLowerCase().startsWith(q) || String(e.number) === q,
      ).map((e) => e.number),
    )
  }, [query])

  const levels = paulingDistribution(selected.number)
  const shells = electronsPerShell(levels)

  return (
    <div className="sim ptable-sim">
      <div className="ptable-tools">
        <label className="field ptable-search">
          <span>Buscar elemento</span>
          <input
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              const q = e.target.value.trim().toLowerCase()
              const hit = ELEMENTS.find(
                (x) => x.symbol.toLowerCase() === q || x.name.toLowerCase().startsWith(q) || String(x.number) === q,
              )
              if (q && hit) setSelected(hit)
            }}
            placeholder="Nome, símbolo ou número"
          />
        </label>
        <div className="filter legend" role="group" aria-label="Destacar família">
          {CATEGORIES.map((c) => (
            <button
              key={c}
              type="button"
              className="chip legend-chip"
              data-cat={c}
              aria-pressed={highlight === c}
              onClick={() => setHighlight(highlight === c ? null : c)}
            >
              <span className="swatch" aria-hidden="true" />
              {CATEGORY_LABEL[c]}
            </button>
          ))}
        </div>
      </div>

      <div className="ptable-layout">
        <section className="element-card" data-cat={selected.category} aria-live="polite" aria-label="Elemento selecionado">
          <div className="element-tile-big">
            <span className="mono">{selected.number}</span>
            <span className="element-symbol">{selected.symbol}</span>
            <span className="mono">{formatMass(selected)}</span>
          </div>
          <div className="element-info">
            <h2>{selected.name}</h2>
            <p>{CATEGORY_LABEL[selected.category]}</p>
            <dl className="element-facts">
              <div>
                <dt>Período</dt>
                <dd className="mono">{selected.period}</dd>
              </div>
              <div>
                <dt>Grupo</dt>
                <dd className="mono">{selected.group ?? (selected.period === 6 ? 'Lantanídeos' : 'Actinídeos')}</dd>
              </div>
              <div>
                <dt>Massa atômica</dt>
                <dd className="mono">{formatMass(selected)} u</dd>
              </div>
              <div>
                <dt>Elétrons por camada</dt>
                <dd className="mono">{shells.map((n, i) => `${SHELLS[i]}${n}`).join(' ')}</dd>
              </div>
            </dl>
            <p className="element-config">
              <span className="mono-label">Diagrama de Pauling</span>
              <span className="mono">{formatDistribution(levels)}</span>
            </p>
            {PAULING_EXCEPTIONS.has(selected.number) && (
              <p className="field-help">
                Na prática, a distribuição real deste elemento é diferente da prevista pelo diagrama.
              </p>
            )}
            {selected.massIsApprox && (
              <p className="field-help">Massa entre colchetes: número de massa do isótopo mais estável.</p>
            )}
          </div>
        </section>

        <div className="ptable-scroll" tabIndex={0} aria-label="Tabela periódica. Role para os lados no celular.">
          <div className="ptable" role="group" aria-label="Tabela periódica dos elementos">
            {ELEMENTS.map((e) => {
              const dim =
                (highlight !== null && e.category !== highlight) || (matches !== null && !matches.has(e.number))
              return (
                <button
                  key={e.number}
                  type="button"
                  className={`ptile ${dim ? 'is-dim' : ''} ${selected.number === e.number ? 'is-selected' : ''}`}
                  data-cat={e.category}
                  style={gridPosition(e)}
                  onClick={() => setSelected(e)}
                  aria-label={`${e.name}, número atômico ${e.number}`}
                  aria-pressed={selected.number === e.number}
                >
                  <span className="ptile-z">{e.number}</span>
                  <span className="ptile-s">{e.symbol}</span>
                </button>
              )
            })}
            <span className="ptile-gap" style={{ gridColumn: 3, gridRow: 6 }} aria-hidden="true">
              57–71
            </span>
            <span className="ptile-gap" style={{ gridColumn: 3, gridRow: 7 }} aria-hidden="true">
              89–103
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}
