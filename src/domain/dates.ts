import type { DateStr, TimeStr } from './types'

/* Toutes les dates métier sont des dates civiles locales. Les calculs de jours passent par midi UTC :
   aucun changement d'heure ne peut donc faire sauter ou doubler une journée. */

const p2 = (n: number) => String(n).padStart(2, '0')

export const toDateStr = (d: Date): DateStr => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`
export const today = (): DateStr => toDateStr(new Date())
export const nowTime = (): TimeStr => { const d = new Date(); return `${p2(d.getHours())}:${p2(d.getMinutes())}` }

const noon = (s: DateStr) => { const [y, m, d] = s.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d, 12)) }
const fromNoon = (d: Date): DateStr => d.toISOString().slice(0, 10)

export const addDays = (s: DateStr, n: number): DateStr => { const d = noon(s); d.setUTCDate(d.getUTCDate() + n); return fromNoon(d) }
export const diffDays = (a: DateStr, b: DateStr): number => Math.round((noon(a).getTime() - noon(b).getTime()) / 864e5)
export const dow = (s: DateStr): number => noon(s).getUTCDay()
export const monday = (s: DateStr): DateStr => addDays(s, -((dow(s) + 6) % 7))
export const range = (from: DateStr, to: DateStr): DateStr[] => {
  const out: DateStr[] = []
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d)
  return out
}

export const monthOf = (s: DateStr) => s.slice(0, 7)
export const monthStart = (ym: string): DateStr => `${ym}-01`
export const nextMonth = (ym: string) => { const [y, m] = ym.split('-').map(Number); return m === 12 ? `${y + 1}-01` : `${y}-${p2(m + 1)}` }
export const prevMonth = (ym: string) => { const [y, m] = ym.split('-').map(Number); return m === 1 ? `${y - 1}-12` : `${y}-${p2(m - 1)}` }
export const monthEnd = (ym: string): DateStr => addDays(monthStart(nextMonth(ym)), -1)

export const toMin = (t: TimeStr): number => { const [h, m] = t.split(':').map(Number); return h * 60 + m }
/** Minutes (éventuellement négatives ou > 1440) vers « HH:mm ». */
export const toTime = (min: number): TimeStr => { const m = ((Math.round(min) % 1440) + 1440) % 1440; return `${p2(Math.floor(m / 60))}:${p2(m % 60)}` }

/** Instant réel d'une heure civile dans le fuseau de l'appareil (gère les changements d'heure). */
export const instant = (date: DateStr, time: TimeStr): number => {
  const [y, m, d] = date.split('-').map(Number); const [h, mi] = time.split(':').map(Number)
  return new Date(y, m - 1, d, h, mi).getTime()
}

const fmt = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('fr-FR', { ...o, timeZone: 'UTC' })
const F = {
  long: fmt({ weekday: 'long', day: 'numeric', month: 'long' }),
  short: fmt({ day: 'numeric', month: 'short' }),
  wd: fmt({ weekday: 'short', day: 'numeric' }),
  month: fmt({ month: 'long', year: 'numeric' }),
  full: fmt({ day: 'numeric', month: 'long', year: 'numeric' }),
}
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
export const fLong = (s: DateStr) => cap(F.long.format(noon(s)))
export const fShort = (s: DateStr) => F.short.format(noon(s))
export const fWd = (s: DateStr) => cap(F.wd.format(noon(s)))
export const fFull = (s: DateStr) => F.full.format(noon(s))
export const fMonth = (ym: string) => cap(F.month.format(noon(`${ym}-01`)))
export const DOW_LONG = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi']
export const DOW_SHORT = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam']
/** Ordre d'affichage : lundi en premier. */
export const DOW_ORDER = [1, 2, 3, 4, 5, 6, 0]

export const fDur = (min: number): string => {
  const m = Math.round(Math.abs(min)); const h = Math.floor(m / 60); const s = min < 0 ? '−' : ''
  return h ? `${s}${h} h${m % 60 ? ' ' + p2(m % 60) : ''}` : `${s}${m} min`
}
export const fNum = (n: number, d = 1) => n.toLocaleString('fr-FR', { maximumFractionDigits: d })
export const fL = (ml: number) => `${(ml / 1000).toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 2 })} L`
