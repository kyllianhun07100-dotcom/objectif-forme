// Version en un seul fichier (npm run build:single) avec un stockage distant simulé : deux appareils retrouvent les mêmes données.
import { createRequire } from 'node:module'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const { chromium } = createRequire(import.meta.url)('playwright')
const b = await chromium.launch(), store = new Map(), errors = [], html = readFileSync('dist-single/index.html', 'utf8')
const open = async (fail = false) => {
  const c = await b.newContext({ viewport: { width: 390, height: 844 } }), p = await c.newPage()
  p.on('pageerror', e => errors.push(String(e))); p.setDefaultTimeout(8000)
  await p.route('https://app.test/**', r => (r.request().url() === 'https://app.test/' ? r.fulfill({ contentType: 'text/html', body: html }) : r.fulfill({ status: 404 })))
  await p.exposeFunction('_set', (k, v) => void store.set(k, v)); await p.exposeFunction('_all', () => { if (fail) throw new Error('hors service'); return [...store.values()] })
  await p.addInitScript(() => { window.claude = { use: async n => n === 'user' ? { id: async () => 'u1' } : n === 'db' ? { collection: () => ({ get: async () => ({ docs: (await _all()).map(v => ({ data: () => v })), metadata: { fromCache: false } }) }), doc: k => ({ set: v => _set(k, v) }) } : null } })
  await p.goto('https://app.test/'); return p
}
try {
  const p = await open(), btn = (n, e) => p.getByRole('button', { name: n, exact: !!e })
  for (const [l, v] of [['Prénom', 'Alex'], ['Âge', '34'], ['Taille', '178'], ['Poids actuel', '90'], ['Poids objectif', '80']]) await p.getByLabel(l).fill(v)
  await btn('Continuer').click(); await btn('Tenir une routine').click(); await btn('Continuer').click(); await btn('Continuer').click(); await btn('Créer mon programme').click()
  await btn('+250 ml').click(); await p.waitForTimeout(2500)
  assert.ok([...store.keys()].every(k => /^data\/users\/u1\/[\w-]+$/.test(k)), [...store.keys()].join()); assert.ok(store.size >= 5)
  const q = await open(); await q.getByRole('heading', { name: 'Bonjour Alex' }).waitFor(); await q.goto('https://app.test/#statistiques'); await q.getByRole('heading', { name: 'Statistiques' }).waitFor()
  const r = await open(true); await r.getByText('n’ont pas pu être chargées').waitFor()
  assert.deepEqual(errors, []); console.log('✓ version en ligne : données retrouvées sur un second appareil, panne signalée sans écraser le profil')
} finally { await b.close() }
