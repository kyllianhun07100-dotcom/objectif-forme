import type { SupabaseClient } from '@supabase/supabase-js'
import type { Rec } from './records'

/** Stockage distant interchangeable : Supabase en production, base de l'artifact Claude pour la version en ligne privée. */
export interface Remote {
  userId(): Promise<string | null>
  pull(cursor?: string): Promise<{ recs: Rec[]; cursor?: string }>
  push(recs: Rec[]): Promise<void>
}

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined
export const cloudEnabled = !!(url && key) && !__SINGLE__

let client: Promise<SupabaseClient> | null = null
/** Chargé à la demande : le mode local ne télécharge jamais le client Supabase. */
export const supabase = () => (client ??= import('@supabase/supabase-js').then(m => m.createClient(url!, key!)))

const PAGE = 1000
export const supabaseRemote = (get: () => Promise<SupabaseClient> = supabase): Remote => ({
  async userId() { return (await (await get()).auth.getSession()).data.session?.user.id ?? null },
  async pull(cursor) {
    const c = await get(), out: Rec[] = []
    // Recouvrement de 2 min : une transaction validée tardivement n'est jamais manquée.
    const since = cursor ? new Date(Date.parse(cursor) - 120_000).toISOString() : '1970-01-01T00:00:00Z'
    let last = cursor
    for (let from = 0; ; from += PAGE) {
      const { data, error } = await c.from('records').select('col,id,data,at,del,synced_at').gte('synced_at', since).order('synced_at').order('col').order('id').range(from, from + PAGE - 1)
      if (error) throw error
      for (const r of data) { out.push({ col: r.col, id: r.id, data: r.data, at: Number(r.at), ...(r.del ? { del: true } : {}) }); last = r.synced_at }
      if (data.length < PAGE) return { recs: out, cursor: last }
    }
  },
  async push(recs) {
    const c = await get()
    for (let i = 0; i < recs.length; i += 500) {
      const { error } = await c.rpc('push_records', { items: recs.slice(i, i + 500) })
      if (error) throw error
    }
  },
})

interface ClaudeDb { collection(p: string): { get(): Promise<{ docs: { data(): unknown }[]; metadata?: { fromCache?: boolean } }> }; doc(p: string): { set(v: unknown): Promise<void> } }
type ClaudeHost = { use(n: string): Promise<unknown> }

/** Version artifact : données privées du lecteur, sous data/users/<id>/. */
export async function artifactRemote(): Promise<Remote | null> {
  const host = (window as unknown as { claude?: ClaudeHost }).claude
  if (!host?.use) return null
  const slow = new Promise<never>((_, ko) => setTimeout(() => ko(new Error('Le stockage ne répond pas.')), 12_000))
  const [db, user] = (await Promise.race([Promise.all([host.use('db'), host.use('user')]), slow])) as [ClaudeDb | null, { id(): Promise<string | null> } | null]
  const id = await user?.id()
  if (!db || !id) return null
  const base = `data/users/${id}`
  let lastPull = 0
  const docId = (r: Rec) => `${r.col}__${r.id}`.replace(/[^\w-]/g, '_')
  return {
    userId: async () => id,
    async pull() {
      // Lecture complète : au plus une par minute, le reste du temps on ne fait qu'envoyer.
      if (Date.now() - lastPull < 60_000) return { recs: [] }
      const s = await db.collection(base).get()
      if (!s.docs.length && s.metadata?.fromCache) throw new Error('Données non chargées')
      lastPull = Date.now()
      return { recs: s.docs.map(x => (x.data() as { rec: string }).rec).filter(Boolean).map(j => JSON.parse(j) as Rec) }
    },
    async push(recs) { for (let i = 0; i < recs.length; i += 8) await Promise.all(recs.slice(i, i + 8).map(r => db.doc(`${base}/${docId(r)}`).set({ rec: JSON.stringify(r) }))) },
  }
}
