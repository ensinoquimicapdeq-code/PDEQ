import { useId, useMemo, useState } from 'react'
import { INDICATORS, equivalenceVolume, strongAcidBasePH } from '../domain/chemistry/ph'

const ACID_VOLUME = 25
const MAX_BASE = 50
const fmt = (n: number, d = 2) => n.toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d })

export default function TitrationSim() {
  const [acidC, setAcidC] = useState(0.1)
  const [baseC, setBaseC] = useState(0.1)
  const [added, setAdded] = useState(0)
  const [indicatorId, setIndicatorId] = useState(INDICATORS[0].id)
  const ids = useId()

  const indicator = INDICATORS.find((i) => i.id === indicatorId)!
  const input = { acidConcentration: acidC, acidVolume: ACID_VOLUME, baseConcentration: baseC }
  const pH = strongAcidBasePH({ ...input, baseVolume: added })
  const veq = equivalenceVolume(input)
  const color = indicator.color(pH)

  const curve = useMemo(() => {
    const pts: string[] = []
    for (let v = 0; v <= MAX_BASE; v += 0.25) {
      const y = strongAcidBasePH({ acidConcentration: acidC, acidVolume: ACID_VOLUME, baseConcentration: baseC, baseVolume: v })
      pts.push(`${(v / MAX_BASE) * 300},${200 - (y / 14) * 200}`)
    }
    return pts.join(' ')
  }, [acidC, baseC])

  const level = 40 + ((ACID_VOLUME + added) / (ACID_VOLUME + MAX_BASE)) * 70
  const state = pH < 6.5 ? 'ácido' : pH > 7.5 ? 'básico' : 'praticamente neutro'

  return (
    <div className="sim titration">
      <div className="titration-stage">
        <svg viewBox="0 0 220 300" className="titration-art" role="img" aria-label={`Béquer com pH ${fmt(pH)}, cor ${state}`}>
          {/* bureta */}
          <rect x="100" y="0" width="20" height="150" rx="3" fill="#fff" stroke="var(--ink)" strokeWidth="2" />
          <rect x="102" y={2 + (added / MAX_BASE) * 120} width="16" height={146 - 2 - (added / MAX_BASE) * 120} fill="rgb(36 67 201 / 0.15)" />
          {Array.from({ length: 11 }, (_, i) => (
            <line key={i} x1="100" x2={i % 5 === 0 ? 112 : 107} y1={8 + i * 12} y2={8 + i * 12} stroke="var(--ink)" strokeWidth="1" />
          ))}
          <path d="M104 150 h12 l-2 14 h-8 z" fill="var(--ink)" />
          <line x1="110" y1="164" x2="110" y2="178" stroke="var(--ink)" strokeWidth="2" />
          {added > 0 && added < MAX_BASE && <circle className="drop" cx="110" cy="186" r="3" fill="rgb(36 67 201 / 0.5)" />}
          {/* erlenmeyer */}
          <path d="M92 196 v26 l-46 64 q-4 8 6 10 h116 q10 -2 6 -10 l-46 -64 v-26" fill="#fff" stroke="var(--ink)" strokeWidth="2.5" strokeLinejoin="round" />
          <clipPath id={`${ids}-flask`}>
            <path d="M92 196 v26 l-46 64 q-4 8 6 10 h116 q10 -2 6 -10 l-46 -64 v-26z" />
          </clipPath>
          <rect
            x="40"
            y={296 - level}
            width="140"
            height={level}
            fill={color}
            clipPath={`url(#${ids}-flask)`}
            style={{ transition: 'fill 300ms var(--ease), y 300ms var(--ease), height 300ms var(--ease)' }}
          />
        </svg>
        <div className="titration-readout">
          <p className="mono readout-label">pH no erlenmeyer</p>
          <p className="readout-value">{fmt(pH)}</p>
          <p className="readout-state">Meio {state}</p>
          <p className="mono readout-small">
            NaOH adicionado: {fmt(added, 1)} mL
            <br />
            Ponto de equivalência: {fmt(veq, 1)} mL
          </p>
        </div>
      </div>

      <div className="sim-controls">
        <label className="field">
          <span>
            Volume de NaOH adicionado <output className="mono">{fmt(added, 1)} mL</output>
          </span>
          <input
            type="range"
            min={0}
            max={MAX_BASE}
            step={0.1}
            value={added}
            onChange={(e) => setAdded(Number(e.target.value))}
          />
        </label>
        <div className="button-row">
          {[-1, -0.1, 0.1, 1].map((d) => (
            <button
              key={d}
              type="button"
              className="btn btn-ghost btn-small"
              onClick={() => setAdded((v) => Math.min(MAX_BASE, Math.max(0, Math.round((v + d) * 10) / 10)))}
            >
              {d > 0 ? '+' : '−'}
              {fmt(Math.abs(d), d % 1 ? 1 : 0)} mL
            </button>
          ))}
        </div>

        <div className="field-pair">
          <label className="field">
            <span>HCl no erlenmeyer ({ACID_VOLUME} mL)</span>
            <select value={acidC} onChange={(e) => setAcidC(Number(e.target.value))}>
              {[0.05, 0.1, 0.2].map((c) => (
                <option key={c} value={c}>
                  {fmt(c)} mol/L
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>NaOH na bureta</span>
            <select value={baseC} onChange={(e) => setBaseC(Number(e.target.value))}>
              {[0.05, 0.1, 0.2].map((c) => (
                <option key={c} value={c}>
                  {fmt(c)} mol/L
                </option>
              ))}
            </select>
          </label>
        </div>

        <fieldset className="field">
          <legend>Indicador</legend>
          <div className="filter">
            {INDICATORS.map((ind) => (
              <button
                key={ind.id}
                type="button"
                className="chip"
                aria-pressed={ind.id === indicatorId}
                onClick={() => setIndicatorId(ind.id)}
              >
                <span className="swatch" style={{ background: ind.color(pH) }} aria-hidden="true" />
                {ind.name}
              </button>
            ))}
          </div>
          <p className="field-help">{indicator.range}</p>
        </fieldset>
      </div>

      <figure className="curve">
        <svg viewBox="-34 -10 350 262" role="img" aria-label="Curva de titulação: pH em função do volume de NaOH">
          {[0, 7, 14].map((p) => (
            <g key={p}>
              <line x1="0" x2="300" y1={200 - (p / 14) * 200} y2={200 - (p / 14) * 200} stroke="var(--line)" strokeDasharray={p === 7 ? '4 4' : undefined} />
              <text x="-8" y={204 - (p / 14) * 200} textAnchor="end" className="curve-label">
                {p}
              </text>
            </g>
          ))}
          {[0, 10, 20, 30, 40, 50].map((v) => (
            <text key={v} x={(v / MAX_BASE) * 300} y="220" textAnchor="middle" className="curve-label">
              {v}
            </text>
          ))}
          <text x="150" y="238" textAnchor="middle" className="curve-label">
            NaOH (mL)
          </text>
          {veq <= MAX_BASE && (
            <line x1={(veq / MAX_BASE) * 300} x2={(veq / MAX_BASE) * 300} y1="0" y2="200" stroke="var(--amber)" strokeDasharray="3 3" />
          )}
          <polyline points={curve} fill="none" stroke="var(--primary)" strokeWidth="2.5" />
          <circle cx={(added / MAX_BASE) * 300} cy={200 - (pH / 14) * 200} r="6" fill={color} stroke="var(--ink)" strokeWidth="2" />
        </svg>
        <figcaption>
          Perto do ponto de equivalência, uma única gota muda o pH em várias unidades. É esse salto que faz o
          indicador mudar de cor.
        </figcaption>
      </figure>
    </div>
  )
}
