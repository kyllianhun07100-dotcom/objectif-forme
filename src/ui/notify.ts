import { toMin, nowTime, today } from '../domain/dates'
import { dueReminders } from '../domain/reminders'
import { toast, useStore } from '../data/store'
import { programOf, tickClock } from './app'

const KEY = 'objectif-forme:rappel'
export const canNotify = () => !__SINGLE__ && 'Notification' in window
export const permission = () => (canNotify() ? Notification.permission : 'denied')

export async function notify(title: string, body: string, route: string, tag: string) {
  if (permission() !== 'granted') return false
  const opt = { body, tag, icon: './icon-192.png', badge: './icon-192.png', data: { route }, lang: 'fr' }
  try {
    const reg = await navigator.serviceWorker?.getRegistration()
    if (reg) await reg.showNotification(title, opt)
    else { const n = new Notification(title, opt); n.onclick = () => { focus(); location.hash = route; n.close() } }
    return true
  } catch { return false }
}

/** Vérifie les rappels toutes les 20 s tant que l'application est ouverte ou en arrière-plan. */
export function startClock() {
  const run = () => {
    tickClock()
    const d = useStore.getState().data
    if (!d.profile) return
    const date = today(), min = toMin(nowTime())
    let last = -1
    // Relu à chaque passage : deux onglets ouverts ne notifient pas deux fois.
    try { const [a, b] = (localStorage.getItem(KEY) ?? '').split('|'); if (a === date) last = Number(b) } catch { /* stockage bloqué */ }
    if (min <= last) return
    try { localStorage.setItem(KEY, `${date}|${min}`) } catch { /* idem */ }
    for (const r of dueReminders(d, programOf(d, date), date, min, last)) void notify(r.title, r.body, r.route, r.id).then(ok => { if (!ok || document.visibilityState === 'visible') toast(`${r.title}. ${r.body}`, 'info') })
  }
  run(); setInterval(run, 20_000); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') run() })
}
