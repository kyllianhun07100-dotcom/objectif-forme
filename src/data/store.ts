import { create } from 'zustand'
import type { AppData } from '../domain/types'
import { keyOf, mergeRecs, toAppData, type Col, type Rec, type Recs, type Shapes } from './records'

const KEY = 'objectif-forme:v1'
interface Disk { recs: Recs; dirty: string[]; owner?: string; cursor?: string }

export interface Toast { id: number; text: string; tone: 'ok' | 'err' | 'info'; undo?: () => void }
interface State extends Disk {
  data: AppData
  saveError: string | null
  toasts: Toast[]
}

/** localStorage : écriture synchrone et atomique, donc rien n'est perdu si l'onglet est fermé juste après une saisie. */
function read(): Disk {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return { recs: {}, dirty: [] }
    const d = JSON.parse(raw) as Disk
    if (!d.recs || typeof d.recs !== 'object') throw new Error('format')
    return { recs: mergeRecs({}, Object.values(d.recs)).recs, dirty: d.dirty ?? [], owner: d.owner, cursor: d.cursor }
  } catch (e) {
    // Données illisibles : on les met de côté au lieu de les écraser.
    try { const raw = localStorage.getItem(KEY); if (raw) localStorage.setItem(`${KEY}:illisible`, raw) } catch { /* stockage indisponible */ }
    console.error('Lecture des données impossible', e)
    return { recs: {}, dirty: [] }
  }
}

const disk = read()
export const useStore = create<State>(() => ({ ...disk, data: toAppData(disk.recs), saveError: null, toasts: [] }))

/** Appelé après chaque écriture locale (branché par la synchronisation). */
export const hooks: { onWrite?: () => void } = {}

function commit(p: Partial<Disk>) {
  const s = useStore.getState()
  const next: Disk = { recs: p.recs ?? s.recs, dirty: p.dirty ?? s.dirty, owner: 'owner' in p ? p.owner : s.owner, cursor: 'cursor' in p ? p.cursor : s.cursor }
  let saveError: string | null = null
  try { localStorage.setItem(KEY, JSON.stringify(next)) }
  catch { saveError = 'Enregistrement impossible sur cet appareil (stockage plein ou bloqué). Exporte tes données depuis le profil.' }
  useStore.setState({ ...next, saveError, ...(next.recs !== s.recs ? { data: toAppData(next.recs) } : {}) })
}

let clock = 0
/** Horodatage strictement croissant : deux écritures dans la même milliseconde restent ordonnées. */
const tick = () => (clock = Math.max(Date.now(), clock + 1))

export function putMany(items: { col: Col; id: string; data: unknown }[]) {
  if (!items.length) return
  const s = useStore.getState(), recs = { ...s.recs }, dirty = new Set(s.dirty)
  for (const i of items) { const k = keyOf(i.col, i.id); recs[k] = { ...i, at: Math.max(tick(), (recs[k]?.at ?? 0) + 1) }; dirty.add(k) }
  commit({ recs, dirty: [...dirty] }); hooks.onWrite?.()
}
export const put = <C extends Col>(col: C, id: string, data: Shapes[C]) => putMany([{ col, id, data }])

export function del(col: Col, id: string, undoText?: string) {
  const s = useStore.getState(), k = keyOf(col, id), old = s.recs[k]
  if (!old || old.del) return
  commit({ recs: { ...s.recs, [k]: { col, id, data: {}, at: Math.max(tick(), old.at + 1), del: true } }, dirty: [...new Set([...s.dirty, k])] })
  hooks.onWrite?.()
  if (undoText) toast(undoText, 'info', () => putMany([{ col, id, data: old.data }]))
}

/** Intègre des enregistrements distants ou importés. `asDirty` : à renvoyer au serveur. */
export function absorb(list: Rec[], asDirty = false): number {
  const s = useStore.getState(), m = mergeRecs(s.recs, list)
  if (!m.changed.length) return 0
  const dirty = asDirty ? [...new Set([...s.dirty, ...m.changed])] : s.dirty.filter(k => !m.changed.includes(k))
  commit({ recs: m.recs, dirty })
  return m.changed.length
}
/** Marque comme envoyés les seuls enregistrements inchangés depuis l'envoi. */
export function markClean(sent: Rec[], cursor?: string) {
  const s = useStore.getState(), ok = new Set(sent.filter(r => s.recs[keyOf(r.col, r.id)]?.at === r.at).map(r => keyOf(r.col, r.id)))
  commit({ dirty: s.dirty.filter(k => !ok.has(k)), ...(cursor ? { cursor } : {}) })
}
export const setMeta = (p: { owner?: string; cursor?: string }) => commit(p)
export const markAllDirty = () => commit({ dirty: Object.keys(useStore.getState().recs) })
export const wipeLocal = () => commit({ recs: {}, dirty: [], owner: undefined, cursor: undefined })

let tid = 0
export function toast(text: string, tone: Toast['tone'] = 'ok', undo?: () => void) {
  const id = ++tid
  useStore.setState(s => ({ toasts: [...s.toasts.slice(-2), { id, text, tone, undo }] }))
  setTimeout(() => dropToast(id), undo ? 7000 : 4000)
}
export const dropToast = (id: number) => useStore.setState(s => ({ toasts: s.toasts.filter(t => t.id !== id) }))

export const uid = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`)

// Deux onglets ouverts : chacun fusionne ce que l'autre vient d'écrire.
if (typeof window !== 'undefined') window.addEventListener('storage', e => {
  if (e.key !== KEY || !e.newValue) return
  try {
    const d = JSON.parse(e.newValue) as Disk, s = useStore.getState()
    if (d.owner !== s.owner) { useStore.setState({ ...d, data: toAppData(d.recs) }); return }
    const m = mergeRecs(s.recs, Object.values(d.recs))
    useStore.setState({ recs: m.recs, dirty: d.dirty, cursor: d.cursor, data: toAppData(m.recs) })
  } catch { /* écriture illisible d'un autre onglet : ignorée */ }
})
