import type { AppData, DateStr } from './types'
import { addDays, dow, fDur, fL, monthOf, monthStart, prevMonth, fMonth, toMin, toTime } from './dates'
import { allSessions, sessionsOn, type WeekInfo } from './program'
import { hydroDay } from './hydration'
import { sleepPlan } from './sleep'
import { totals } from './stats'

export interface Reminder { id: string; date: DateStr; min: number; title: string; body: string; route: string }

/** Créneaux d'hydratation d'une journée, hors sommeil (du réveil jusqu'à 45 min avant le coucher). */
export function hydrationSlots(d: AppData, wakeMin: number, bedMin: number): number[] {
  const h = d.settings.reminders.hydration
  const out: number[] = []
  const from = toMin(h.start); let to = toMin(h.end); if (to < from) to += 1440
  for (let m = from; m <= to; m += Math.max(30, h.every)) if (m >= wakeMin && m <= bedMin - 45 && m < 1440) out.push(m)
  return out
}

export function remindersFor(d: AppData, weeks: WeekInfo[], date: DateStr, now: DateStr): Reminder[] {
  if (!d.profile) return []
  const r = d.settings.reminders, out: Reminder[] = []
  const wake = toMin(d.settings.wake[dow(date)])
  const night = sleepPlan(d, weeks, addDays(date, 1))
  const bed = night.bedRel + 1440
  const add = (kind: string, min: number, title: string, body: string, route: string) => out.push({ id: `${date}-${kind}-${min}`, date, min, title, body, route })
  const awake = (m: number) => m >= wake && m < bed

  if (r.wake.on) add('wake', wake, 'Bonjour', 'Renseigne ta nuit pour adapter ta journée.', 'sommeil')
  const s = sessionsOn(weeks, date).find(x => x.status === 'planned' && !x.suspended)
  if (r.session.on && s && awake(toMin(r.session.time))) add('session', toMin(r.session.time), `Séance du jour : ${s.title}`, `${s.minutes} min. ${s.goal}`, 'entrainements')
  if (r.hydration.on) {
    const h = hydroDay(d, weeks, date, now)
    if (h.pct < 1) for (const m of hydrationSlots(d, wake, bed)) add('water', m, 'Pause eau', `Encore ${fL(h.left)} pour ton objectif du jour.`, 'hydratation')
  }
  // Coucher calculé après minuit : le rappel tombe alors le lendemain, il est rattaché à la date où il sonne.
  if (r.bedtime.on) {
    const m = night.bedRel + 1440 - d.settings.prepMin
    if (m < 1440) add('bed', m, 'Prépare-toi au coucher', `Coucher conseillé à ${night.bed} pour ${fDur(night.needMin)} de sommeil.`, 'sommeil')
    const last = sleepPlan(d, weeks, date), lm = last.bedRel - d.settings.prepMin
    if (lm >= 0) add('bed', lm, 'Prépare-toi au coucher', `Coucher conseillé à ${last.bed} pour ${fDur(last.needMin)} de sommeil.`, 'sommeil')
  }
  if (r.weekly.on && dow(date) === r.weekly.dow && awake(toMin(r.weekly.time))) {
    const t = totals(d, addDays(date, -6), date)
    add('weekly', toMin(r.weekly.time), 'Bilan de la semaine', `${t.sessions} séance(s), ${Math.round(t.runMin)} min de course, ${Math.round(t.walkMin)} min de marche.`, 'statistiques')
  }
  if (r.monthly.on && date === monthStart(monthOf(date)) && d.profile.createdOn < date && awake(toMin(r.monthly.time)))
    add('monthly', toMin(r.monthly.time), `Bilan de ${fMonth(prevMonth(monthOf(date))).toLowerCase()}`, 'Ton bilan mensuel est prêt.', 'bilans')
  return out.sort((a, b) => a.min - b.min)
}

/** Rappels tombés entre deux vérifications ; au-delà de 10 min de retard ils sont ignorés. */
export function dueReminders(d: AppData, weeks: WeekInfo[], now: DateStr, minNow: number, lastMin: number): Reminder[] {
  const from = Math.max(lastMin, minNow - 10)
  return remindersFor(d, weeks, now, now).filter(r => r.min > from && r.min <= minNow)
}

const BY = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA']
const esc = (s: string) => s.replace(/([\\;,])/g, '\\$1').replace(/\n/g, '\\n')
/** RFC 5545 : lignes de 75 octets maximum. */
const fold = (line: string) => {
  const enc = new TextEncoder(); let out = '', cur = '', max = 75
  for (const ch of line) { if (enc.encode(cur + ch).length > max) { out += cur + '\r\n '; cur = ''; max = 74 } cur += ch }
  return out + cur
}

/** Agenda .ics avec alarmes : les rappels sonnent même application fermée. Heures flottantes = fuseau du téléphone. */
export function buildIcs(d: AppData, weeks: WeekInfo[], now: DateStr, stamp = new Date()): string {
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Objectif Forme//FR', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:Objectif Forme']
  const ds = stamp.toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z'
  const ev = (uid: string, date: DateStr, min: number, dur: number, title: string, desc: string, rrule?: string) => {
    const day = min >= 1440 ? addDays(date, 1) : min < 0 ? addDays(date, -1) : date
    L.push('BEGIN:VEVENT', `UID:${uid}@objectif-forme`, `DTSTAMP:${ds}`, `DTSTART:${day.replace(/-/g, '')}T${toTime(min).replace(':', '')}00`, `DURATION:PT${dur}M`,
      `SUMMARY:${esc(title)}`, `DESCRIPTION:${esc(desc)}`, ...(rrule ? [`RRULE:${rrule}`] : []), 'TRANSP:TRANSPARENT',
      'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(title)}`, 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT')
  }
  const r = d.settings.reminders
  if (r.session.on) for (const s of allSessions(weeks)) if (s.status === 'planned' && !s.suspended && s.date >= now) ev(`seance-${s.id.replace(/[^\w-]/g, '-')}`, s.date, toMin(r.session.time), s.minutes, s.title, s.goal)
  const at = (k: number) => Array.from({ length: 7 }, (_, i) => addDays(now, i)).find(x => dow(x) === k)!
  for (let k = 0; k < 7; k++) {
    const date = at(k), wake = toMin(d.settings.wake[k]), night = sleepPlan(d, weeks, addDays(date, 1)), bed = night.bedRel + 1440
    if (r.wake.on) ev(`reveil-${k}`, date, wake, 5, 'Réveil', 'Renseigne ta nuit dans Objectif Forme.', 'FREQ=WEEKLY')
    if (r.bedtime.on) ev(`coucher-${k}`, date, bed - d.settings.prepMin, d.settings.prepMin, 'Préparation au coucher', `Coucher conseillé à ${night.bed}.`, 'FREQ=WEEKLY')
    if (r.hydration.on) for (const m of hydrationSlots(d, wake, bed)) ev(`eau-${k}-${m}`, date, m, 5, 'Pause eau', 'Un verre d’eau, selon ta soif.', 'FREQ=WEEKLY')
  }
  if (r.weekly.on) ev('bilan-hebdo', at(r.weekly.dow), toMin(r.weekly.time), 10, 'Bilan de la semaine', 'Consulte tes statistiques.', `FREQ=WEEKLY;BYDAY=${BY[r.weekly.dow]}`)
  if (r.monthly.on) { const ym = monthOf(now), next = now === monthStart(ym) ? now : monthStart(monthOf(addDays(monthStart(ym), 32))); ev('bilan-mensuel', next, toMin(r.monthly.time), 10, 'Bilan mensuel', 'Ton bilan est prêt dans Objectif Forme.', 'FREQ=MONTHLY;BYMONTHDAY=1') }
  L.push('END:VCALENDAR')
  return L.map(fold).join('\r\n') + '\r\n'
}
