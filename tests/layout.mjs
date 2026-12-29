// Mise en page des 10 rubriques avec 70 jours de données, dans Chromium sur le build de production (lancé par npm run test:e2e, après npm run build).
import { createRequire } from 'node:module'
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
const { chromium } = createRequire(import.meta.url)('playwright')
const PORT = 4179, URL0 = `http://localhost:${PORT}/`, SHOTS = process.env.SHOTS
if (SHOTS) mkdirSync(SHOTS, { recursive: true })
const PAGES = ['accueil', 'programme', 'entrainements', 'hydratation', 'repas', 'sommeil', 'poids', 'statistiques', 'bilans', 'calendrier', 'profil']
const browser = await chromium.launch()
const step = async (n, f) => { await f(); console.log('✓', n) }
try {
  for (let i = 0; i < 50; i++) { try { await fetch(URL0); break } catch { await new Promise(r => setTimeout(r, 200)) } }
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Europe/Paris', locale: 'fr-FR', acceptDownloads: true, permissions: ['notifications'] })
  const page = await ctx.newPage(), errors = []
  page.setDefaultTimeout(6000)
  page.on('pageerror', e => errors.push(String(e))); page.on('console', m => m.type() === 'error' && errors.push(m.text()))
  await page.clock.install({ time: new Date('2026-01-07T09:00:00+01:00') })
  await page.goto(URL0)
  const btn = (name, exact = false) => page.getByRole('button', { name, exact })

  await step('70 jours de données : aucune page ne déborde ni ne plante, mobile et ordinateur', async () => {
    await page.evaluate(() => {
      const k = 'objectif-forme:v1', d = { recs: {}, dirty: [] }, day = 864e5, t0 = Date.UTC(2025, 9, 29, 12), ds = i => new Date(t0 + i * day).toISOString().slice(0, 10)
      const rec = (col, id, data) => { d.recs[`${col}/${id}`] = { col, id, data, at: 1 } }, P = { name: 'Alex', birthYear: 1992, sex: '', heightCm: 178, startKg: 94, goalKg: 80, level: 'debutant', days: [1, 3, 5], minutes: 40, limits: [], limitNotes: '', canRun: true, medicalHold: false, fluidLimitMl: null, goals: ['poids', 'cardio'], createdOn: ds(0) }
      rec('profile', 'me', P)
      rec('plans', `plan-${ds(0)}`, { id: `plan-${ds(0)}`, startDate: ds(0), startRun: 0, startStrength: 0, configs: [{ from: ds(0), days: [1, 3, 5], minutes: 40, limits: [], canRun: true }] })
      let c = 0
      for (let i = 0; i < 70; i++) { const w = new Date(t0 + i * day).getUTCDay(), x = ds(i), s = (i * 7) % 5
        if ([1, 3, 5].includes(w) && i % 11) { const r = w === 3; rec('logs', `l${i}`, { id: `l${i}`, date: x, type: r ? 'renfo' : 'course', sessionId: `plan-${ds(0)}:${x}`, title: r ? 'Renforcement A' : 'Course / marche', minutes: 38, runMin: r ? 0 : 6 + i * .25, walkMin: r ? 0 : 22, km: r ? null : 3 + i * .02, rpe: 5 + (i % 3), notes: '', exercises: r ? [{ id: 'squat', tier: 0, sets: [8 + (c / 2 | 0), 8 + (c++ / 2 | 0)] }, { id: 'planche', tier: 0, sets: [20 + c * 2, 20 + c * 2] }] : [] }) }
        if (i % 3 === 0) rec('weights', x, { date: x, kg: Math.round((94 - i * .055 + (s - 2) * .15) * 10) / 10, fat: Math.round((29 - i * .04) * 10) / 10, muscle: 61.2, water: 51.3, visceral: 9, bone: 3.2, bmr: 1890, skeletal: 43.2, protein: 16.1, subcut: 19.4, bodyAge: 38 })
        if (i % 9) rec('sleeps', x, { date: x, bed: ['22:40', '23:10', '23:30', '22:50', '00:05'][s], asleep: ['22:55', '23:25', '23:45', '23:05', '00:25'][s], wake: w % 6 ? '06:30' : '08:15', awakenings: s % 3, quality: 3 + (s % 3), fatigue: 1 + (s % 3), targetMin: 480 })
        rec('days', x, { date: x, hydroGoal: 2700 }); for (let j = 0; j < 4 + (s % 3); j++) rec('drinks', `d${i}-${j}`, { id: `d${i}-${j}`, date: x, time: `${9 + j * 2}:00`.padStart(5, '0'), kind: j === 1 ? 'the-cafe' : 'eau', ml: 500 }) }
      localStorage.setItem(k, JSON.stringify(d))
    })
    for (const [n, w, h] of [['mobile', 390, 844], ['etroit', 320, 640], ['bureau', 1360, 900]]) {
      await page.setViewportSize({ width: w, height: h }); await page.reload()
      for (const p of PAGES) {
        await page.goto(`${URL0}#${p}`); await page.locator('h1').waitFor(); await page.clock.runFor(500)
        const over = await page.evaluate(() => { const W = document.documentElement.clientWidth; return document.documentElement.scrollWidth > W ? 'page' : [...document.querySelectorAll('main .card *')].filter(e => { if (e.closest('svg, .overflow-hidden, .sr-only')) return false; const r = e.getBoundingClientRect(); return r.width && r.right > W + 1 }).slice(0, 3).map(e => e.outerHTML.slice(0, 90)).join('\n') })
        if (over) errors.push(`débordement ${n} ${p}: ${over}`)
        if (SHOTS && n !== 'etroit') await page.screenshot({ path: `${SHOTS}/${n}-${p}.png`, fullPage: true })
      }
    }
  })
  await step('un nouveau bilan est proposé et s’applique', async () => {
    await page.goto(URL0 + '#bilans'); await page.getByLabel('Mois').selectOption('2025-12'); await btn(/ce programme/).click(); await page.getByText('Appliqué le').waitFor(); await page.reload(); await page.getByLabel('Mois').selectOption('2025-12'); await page.getByText('Appliqué le').waitFor()
  })
  assert.deepEqual(errors.filter(e => !/ERR_INTERNET_DISCONNECTED/.test(e)), [])
  console.log('\nMise en page validée')
} catch (e) { console.error('✗', e); process.exitCode = 1; if (SHOTS) for (const c of browser.contexts()) for (const p of c.pages()) await p.screenshot({ path: `${SHOTS}/echec.png` }).catch(() => {}) }
finally { await browser.close() }
