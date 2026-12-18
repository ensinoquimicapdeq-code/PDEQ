/**
 * Campos "data e hora" do formulário <-> ISO, sempre no horário de São Luís
 * (UTC-3, sem horário de verão), mesmo que o aparelho esteja em outro fuso.
 */
const TZ = 'America/Fortaleza'

/** "2026-12-10T23:59" (hora de São Luís) -> ISO */
export const localToIso = (v: string) => new Date(`${v.slice(0, 16)}:00-03:00`).toISOString()

/** ISO -> "2026-12-10T23:59" na hora de São Luís */
export function isoToLocal(iso: string): string {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
      .formatToParts(new Date(iso))
      .map((p) => [p.type, p.value]),
  )
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`
}

/** Daqui a n dias, às h:m de São Luís, no formato do campo. */
export const inDays = (n: number, h = 23, m = 59) => {
  const today = isoToLocal(new Date().toISOString()).slice(0, 10)
  const d = new Date(`${today}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  const pad = (x: number) => String(x).padStart(2, '0')
  return `${d.toISOString().slice(0, 10)}T${pad(h)}:${pad(m)}`
}
