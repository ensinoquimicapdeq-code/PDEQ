/** "2026-12-10T23:59" (hora local) <-> ISO */
export const localToIso = (v: string) => new Date(v).toISOString()
export function isoToLocal(iso: string): string {
  const d = new Date(iso)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}
export const inDays = (n: number, h = 23, m = 59) => {
  const d = new Date()
  d.setDate(d.getDate() + n)
  d.setHours(h, m, 0, 0)
  return isoToLocal(d.toISOString())
}
