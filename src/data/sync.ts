import { create } from 'zustand'
import { absorb, hooks, markAllDirty, markClean, setMeta, useStore, wipeLocal } from './store'
import { artifactRemote, cloudEnabled, supabase, supabaseRemote, type Remote } from './remote'

export type SyncState = 'local' | 'idle' | 'syncing' | 'offline' | 'error'
export const useSync = create<{ state: SyncState; email: string | null; error: string | null; last: number | null; ready: boolean }>(() => ({ state: 'local', email: null, error: null, last: null, ready: false }))

let remote: Remote | null = null
let running: Promise<void> | null = null, again = false, timer: ReturnType<typeof setTimeout> | undefined

export const setRemote = (r: Remote | null) => { remote = r }

/** Tire puis pousse. Un seul passage à la fois ; une écriture survenue pendant un passage en déclenche un autre. */
export function syncNow(): Promise<void> {
  if (running) { again = true; return running }
  running = pass().finally(() => { running = null; if (again) { again = false; schedule() } })
  return running
}
async function pass() {
  if (!remote) return
  try {
    const uid = await remote.userId()
    if (!uid) { useSync.setState({ state: 'local' }); return }
    useSync.setState({ state: 'syncing', error: null })
    const owner = useStore.getState().owner
    // Autre compte sur le même appareil : ses données ne doivent jamais être mélangées.
    if (owner && owner !== uid) wipeLocal()
    if (owner !== uid) { setMeta({ owner: uid, cursor: undefined }); markAllDirty() }
    const { recs, cursor } = await remote.pull(useStore.getState().cursor)
    absorb(recs)
    const s = useStore.getState(), out = s.dirty.map(k => s.recs[k]).filter(Boolean)
    if (out.length) await remote.push(out)
    markClean(out, cursor)
    useSync.setState({ state: 'idle', last: Date.now() })
  } catch (e) {
    const off = typeof navigator !== 'undefined' && !navigator.onLine
    useSync.setState({ state: off ? 'offline' : 'error', error: off ? null : (e as Error)?.message ?? 'Erreur inconnue' })
  }
}
const schedule = () => { clearTimeout(timer); timer = setTimeout(() => void syncNow(), 1200) }

export async function initSync() {
  try {
    if (__SINGLE__) remote = await artifactRemote()
    else if (cloudEnabled) {
      remote = supabaseRemote()
      const c = await supabase()
      c.auth.onAuthStateChange((_e, session) => { useSync.setState({ email: session?.user.email ?? null, ...(session ? {} : { state: 'local' }) }); if (session) schedule() })
      useSync.setState({ email: (await c.auth.getSession()).data.session?.user.email ?? null })
    }
    if (remote) {
      hooks.onWrite = schedule
      window.addEventListener('online', schedule)
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') schedule() })
      await syncNow()
    }
  } catch (e) { useSync.setState({ state: 'error', error: (e as Error).message }) }
  finally { useSync.setState({ ready: true }) }
}

const FR: [RegExp, string][] = [
  [/invalid login/i, 'E-mail ou mot de passe incorrect.'], [/already registered/i, 'Un compte existe déjà avec cet e-mail.'],
  [/not confirmed/i, 'Confirme d’abord ton adresse avec le lien reçu par e-mail.'], [/password/i, 'Mot de passe trop faible : 8 caractères minimum.'],
  [/rate limit/i, 'Trop de tentatives. Réessaie dans quelques minutes.'], [/fetch|network/i, 'Connexion au serveur impossible.'],
]
export const authError = (m: string) => FR.find(([r]) => r.test(m))?.[1] ?? m

export async function signIn(email: string, password: string) {
  const { error } = await (await supabase()).auth.signInWithPassword({ email, password }); if (error) throw new Error(authError(error.message))
  await syncNow()
}
export async function signUp(email: string, password: string): Promise<'ok' | 'confirm'> {
  const { data, error } = await (await supabase()).auth.signUp({ email, password, options: { emailRedirectTo: location.href.split('#')[0] } })
  if (error) throw new Error(authError(error.message))
  if (!data.session) return 'confirm'
  await syncNow(); return 'ok'
}
/** Déconnexion : envoie d'abord ce qui reste, puis efface l'appareil. */
export async function signOut(): Promise<void> {
  await syncNow()
  if (useStore.getState().dirty.length) throw new Error('Des données ne sont pas encore synchronisées. Reconnecte-toi à Internet avant de te déconnecter.')
  await (await supabase()).auth.signOut(); wipeLocal()
}
export async function deleteAccount() {
  const c = await supabase()
  const { error } = await c.rpc('delete_account'); if (error) throw error
  await c.auth.signOut({ scope: 'local' }); wipeLocal()
}
