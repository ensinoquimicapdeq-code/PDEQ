import { superscript } from '../format'

/** Ordem de preenchimento do diagrama de Linus Pauling. */
const ORDER = ['1s', '2s', '2p', '3s', '3p', '4s', '3d', '4p', '5s', '4d', '5p', '6s', '4f', '5d', '6p', '7s', '5f', '6d', '7p']
const CAPACITY: Record<string, number> = { s: 2, p: 6, d: 10, f: 14 }

export interface Sublevel {
  name: string
  electrons: number
}

/**
 * Distribuição pelo diagrama de Pauling, como ensinada no ensino médio.
 * Alguns elementos reais fogem dela (Cr, Cu, Ag, Au…); a tela avisa isso.
 */
export function paulingDistribution(z: number): Sublevel[] {
  const out: Sublevel[] = []
  let left = z
  for (const name of ORDER) {
    if (left <= 0) break
    const n = Math.min(left, CAPACITY[name[1]])
    out.push({ name, electrons: n })
    left -= n
  }
  return out
}

export function formatDistribution(levels: Sublevel[]): string {
  return levels.map((l) => `${l.name}${superscript(l.electrons)}`).join(' ')
}

/** Elétrons por camada (K, L, M, N, O, P, Q) a partir da distribuição. */
export function electronsPerShell(levels: Sublevel[]): number[] {
  const shells: number[] = []
  for (const l of levels) {
    const n = Number(l.name[0]) - 1
    shells[n] = (shells[n] ?? 0) + l.electrons
  }
  return Array.from(shells, (v) => v ?? 0)
}
