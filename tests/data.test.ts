// @vitest-environment node
import { readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import type { Rec } from '../src/data/records'
import type { Remote } from '../src/data/remote'

const mem = new Map<string, string>()
Object.assign(globalThis, { __SINGLE__: false, localStorage: { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k) } })
const store = await import('../src/data/store')
const sync = await import('../src/data/sync')
const { mergeRecs } = await import('../src/data/records')

const A = '00000000-0000-0000-0000-00000000000a', B = '00000000-0000-0000-0000-00000000000b'
let db: PGlite
const as = async <T,>(uid: string | null, sql: string, p: unknown[] = []) => {
  await db.exec(`reset role; select set_config('app.uid', '${uid ?? ''}', false); set role ${uid ? 'authenticated' : 'anon'}`)
  try { return (await db.query<T>(sql, p)).rows } finally { await db.exec('reset role') }
}
const remote = (uid: string): Remote => ({
  userId: async () => uid,
  pull: async cur => { const r = await as<Rec & { synced_at: Date }>(uid, 'select * from public.records where synced_at >= $1 order by synced_at', [cur ?? '1970-01-01']); return { recs: r.map(x => ({ col: x.col, id: x.id, data: x.data, at: Number(x.at), ...(x.del ? { del: true } : {}) })), cursor: r.at(-1)?.synced_at.toISOString() ?? cur } },
  push: async recs => { await as(uid, 'select public.push_records($1::jsonb)', [JSON.stringify(recs)]) },
})

beforeAll(async () => {
  db = new PGlite()
  await db.exec(`create role anon; create role authenticated; create schema auth; create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('app.uid', true), '')::uuid $$;
    grant usage on schema auth, public to anon, authenticated; insert into auth.users values ('${A}'), ('${B}');`)
  await db.exec(readFileSync('supabase/migrations/0001_init.sql', 'utf8'))
}, 60000)
beforeEach(async () => { await db.exec('reset role; truncate public.records'); store.wipeLocal() })

const w = (id: string, kg: number, at: number): Rec => ({ col: 'weights', id, data: { date: id, kg }, at })

describe('stockage local', () => {
  it('persiste chaque écriture et la suppression annulable', () => {
    store.put('weights', '2026-01-05', { date: '2026-01-05', kg: 90 })
    expect(JSON.parse(mem.get('objectif-forme:v1')!).recs['weights/2026-01-05'].data.kg).toBe(90)
    store.del('weights', '2026-01-05'); expect(store.useStore.getState().data.weights).toEqual([])
  })
  it('signale un stockage plein au lieu de perdre la donnée en silence', () => {
    const o = localStorage.setItem; localStorage.setItem = () => { throw new Error('quota') }
    store.put('weights', 'x', { date: 'x', kg: 1 }); expect(store.useStore.getState().saveError).toBeTruthy()
    localStorage.setItem = o
  })
  it('la fusion garde le plus récent et ignore les entrées invalides', () => {
    const { recs } = mergeRecs({}, [w('d', 90, 2), w('d', 80, 1), { nope: 1 } as unknown as Rec])
    expect(Object.values(recs)).toHaveLength(1); expect(recs['weights/d'].data).toEqual({ date: 'd', kg: 90 })
  })
})

describe('sécurité de la base', () => {
  it('isole les utilisateurs et bloque les anonymes', async () => {
    await remote(A).push([w('d', 90, 1)])
    expect((await remote(B).pull()).recs).toEqual([])
    await as(B, "update public.records set data='{}'"); await as(B, 'delete from public.records')
    expect((await remote(A).pull()).recs[0].data).toEqual({ date: 'd', kg: 90 })
    await expect(as(B, `insert into public.records(user_id,col,id,data,at) values ('${A}','weights','z','{}',1)`)).rejects.toThrow(/row-level security/)
    await expect(as(null, 'select * from public.records')).rejects.toThrow(/permission denied/)
    await expect(as(null, "select public.push_records('[]')")).rejects.toThrow(/permission denied/)
  })
  it('une version ancienne n’écrase pas une récente ; suppression de compte en cascade', async () => {
    await remote(B).push([w('d', 90, 5)]); await remote(B).push([w('d', 70, 4)])
    expect((await remote(B).pull()).recs[0].data).toEqual({ date: 'd', kg: 90 })
    await remote(A).push([w('d', 60, 1)])
    await as(B, 'select public.delete_account()')
    expect((await remote(B).pull()).recs).toEqual([]); expect((await remote(A).pull()).recs).toHaveLength(1)
    await db.exec(`insert into auth.users values ('${B}')`)
  })
})

describe('synchronisation', () => {
  it('deux appareils convergent, suppressions comprises', async () => {
    sync.setRemote(remote(A))
    store.put('weights', 'd1', { date: 'd1', kg: 90 }); store.put('weights', 'd2', { date: 'd2', kg: 89 })
    await sync.syncNow(); expect(store.useStore.getState().dirty).toEqual([])
    store.wipeLocal(); await sync.syncNow() // second appareil
    expect(store.useStore.getState().data.weights).toHaveLength(2)
    store.del('weights', 'd1'); await sync.syncNow()
    store.wipeLocal(); await sync.syncNow()
    expect(store.useStore.getState().data.weights.map(x => x.date)).toEqual(['d2'])
  })
  it('hors ligne : les saisies restent en attente puis partent', async () => {
    const ok = remote(A); sync.setRemote({ ...ok, pull: async () => { throw new Error('fetch') } })
    store.put('weights', 'd', { date: 'd', kg: 90 }); await sync.syncNow()
    expect(store.useStore.getState().dirty).toHaveLength(1)
    sync.setRemote(ok); await sync.syncNow()
    expect((await ok.pull()).recs).toHaveLength(1)
  })
  it('un changement de compte ne mélange pas les données', async () => {
    sync.setRemote(remote(A)); store.put('weights', 'd', { date: 'd', kg: 90 }); await sync.syncNow()
    sync.setRemote(remote(B)); await sync.syncNow()
    expect(store.useStore.getState().data.weights).toEqual([]); expect((await remote(B).pull()).recs).toEqual([])
  })
})
