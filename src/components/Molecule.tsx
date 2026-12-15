/**
 * Fórmula de traço (esqueleto) em SVG. Carbonos são os vértices sem rótulo;
 * heteroátomos aparecem com o símbolo. Coordenadas em "comprimentos de ligação",
 * com y para cima (como no caderno).
 */
export interface Atom {
  x: number
  y: number
  /** Sem rótulo: carbono do esqueleto. Ex.: 'OH', 'O', 'NH2', 'Cl' */
  label?: string
  /** Destaca o átomo (carbono quiral, carbono terciário etc.) */
  mark?: boolean
}

/** [de, para, ordem (1, 2 ou 3), 'in' = a segunda linha da dupla vai para dentro do anel] */
export type Bond = [number, number, (1 | 2 | 3)?, 'in'?]

export interface MoleculeData {
  atoms: Atom[]
  bonds: Bond[]
  /** Centro do anel, para as duplas 'in' */
  ring?: [number, number]
  /** Nome para leitores de tela */
  name: string
}

const U = 44 // pixels por ligação
const PAD = 0.75
/** Meia largura de uma letra do rótulo (fonte de 0,5 U) */
const HALF = U * 0.15

const COLOR: Record<string, string> = { O: 'var(--accent)', N: '#2443c9', Cl: '#0f7a3a', Br: '#8a3b12', F: '#0e7a86', I: '#6e44c9' }
const colorOf = (label: string) => COLOR[label.match(/Cl|Br|[A-Z]/)?.[0] ?? ''] ?? 'var(--ink)'

/** Recuo da ponta da ligação quando o átomo tem rótulo, para a linha não encostar no texto. */
const gap = (a: Atom) => (a.label ? 0.32 : 0)

export function Molecule({ data, size = 1 }: { data: MoleculeData; size?: number }) {
  const xs = data.atoms.map((a) => a.x)
  const ys = data.atoms.map((a) => a.y)
  const minX = Math.min(...xs) - PAD
  const maxX = Math.max(...xs) + PAD
  const minY = Math.min(...ys) - PAD
  const maxY = Math.max(...ys) + PAD
  const px = (x: number) => (x - minX) * U
  const py = (y: number) => (maxY - y) * U
  const width = (maxX - minX) * U
  const height = (maxY - minY) * U

  const lines: Array<[number, number, number, number]> = []
  for (const [i, j, order = 1, inner] of data.bonds) {
    const a = data.atoms[i]
    const b = data.atoms[j]
    const len = Math.hypot(b.x - a.x, b.y - a.y)
    const ux = (b.x - a.x) / len
    const uy = (b.y - a.y) / len
    const x1 = a.x + ux * gap(a)
    const y1 = a.y + uy * gap(a)
    const x2 = b.x - ux * gap(b)
    const y2 = b.y - uy * gap(b)
    // perpendicular
    let nx = -uy
    let ny = ux
    if (order === 2 && inner && data.ring) {
      const mx = (a.x + b.x) / 2
      const my = (a.y + b.y) / 2
      if ((data.ring[0] - mx) * nx + (data.ring[1] - my) * ny < 0) {
        nx = -nx
        ny = -ny
      }
      lines.push([x1, y1, x2, y2])
      const s = 0.17
      const t = 0.16 // encurta a linha de dentro
      lines.push([x1 + nx * s + ux * t, y1 + ny * s + uy * t, x2 + nx * s - ux * t, y2 + ny * s - uy * t])
    } else if (order === 2) {
      const s = 0.08
      lines.push([x1 + nx * s, y1 + ny * s, x2 + nx * s, y2 + ny * s], [x1 - nx * s, y1 - ny * s, x2 - nx * s, y2 - ny * s])
    } else if (order === 3) {
      const s = 0.13
      lines.push([x1, y1, x2, y2], [x1 + nx * s, y1 + ny * s, x2 + nx * s, y2 + ny * s], [x1 - nx * s, y1 - ny * s, x2 - nx * s, y2 - ny * s])
    } else {
      lines.push([x1, y1, x2, y2])
    }
  }

  return (
    <svg
      className="molecule"
      viewBox={`0 0 ${width} ${height}`}
      width={width * size}
      height={height * size}
      role="img"
      aria-label={data.name}
    >
      {data.atoms.map((a, i) =>
        a.mark ? <circle key={`m${i}`} cx={px(a.x)} cy={py(a.y)} r={U * 0.3} className="molecule-mark" /> : null,
      )}
      {lines.map(([x1, y1, x2, y2], i) => (
        <line key={i} x1={px(x1)} y1={py(y1)} x2={px(x2)} y2={py(y2)} className="molecule-bond" />
      ))}
      {data.atoms.map((a, i) =>
        a.label ? (
          // O símbolo principal fica em cima do vértice: "OH" alinha pelo O, "HO" pelo O do fim.
          <text
            key={`t${i}`}
            x={px(a.x) + (a.label.startsWith('H') && a.label.length > 1 ? HALF : -HALF)}
            y={py(a.y)}
            textAnchor={a.label.startsWith('H') && a.label.length > 1 ? 'end' : 'start'}
            className="molecule-label"
            fill={colorOf(a.label)}
          >
            {renderLabel(a.label)}
          </text>
        ) : null,
      )}
    </svg>
  )
}

/** "NH2" → N H₂ (números como subscrito) */
function renderLabel(label: string) {
  return label.split(/(\d+)/).map((part, i) =>
    /^\d+$/.test(part) ? (
      <tspan key={i} className="molecule-sub" dy="0.3em">
        {part}
      </tspan>
    ) : (
      <tspan key={i} dy={i > 0 ? '-0.3em' : undefined}>
        {part}
      </tspan>
    ),
  )
}
