const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹'

export function superscript(n: number | string): string {
  return String(n)
    .split('')
    .map((c) => (c === '-' ? '⁻' : /\d/.test(c) ? SUP[Number(c)] : c))
    .join('')
}

/** 6.022e23 → "6,02 × 10²³" */
export function scientific(n: number, digits = 2): string {
  if (n === 0 || !Number.isFinite(n)) return String(n).replace('.', ',')
  const exp = Math.floor(Math.log10(Math.abs(n)))
  const mantissa = n / 10 ** exp
  const m = mantissa.toLocaleString('pt-BR', { minimumFractionDigits: digits, maximumFractionDigits: digits })
  return exp === 0 ? m : `${m} × 10${superscript(exp)}`
}

export function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60)
  const s = sec % 60
  return m ? `${m} min ${s} s` : `${s} s`
}
