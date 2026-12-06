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

/** Telefone digitado → só os dígitos, sem o +55 do começo. */
export function phoneDigits(raw: string): string {
  const d = raw.replace(/\D/g, '')
  return d.length > 11 && d.startsWith('55') ? d.slice(2) : d
}

/** Telefone com DDD: 10 dígitos (fixo) ou 11 (celular). */
export const validPhone = (digits: string) => /^[1-9]{2}9?\d{8}$/.test(digits)

/** "98988887777" → "(98) 98888-7777", também enquanto a pessoa digita. */
export function formatPhone(raw: string): string {
  const d = phoneDigits(raw).slice(0, 11)
  if (d.length <= 2) return d.length ? `(${d}` : ''
  const split = d.length === 11 ? 7 : 6
  if (d.length <= split) return `(${d.slice(0, 2)}) ${d.slice(2)}`
  return `(${d.slice(0, 2)}) ${d.slice(2, split)}-${d.slice(split)}`
}
