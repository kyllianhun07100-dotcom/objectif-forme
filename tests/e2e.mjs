// Parcours complet dans Chromium sur le build de production (lancé par npm run test:e2e, après npm run build).
import { createRequire } from 'node:module'
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
const { chromium } = createRequire(import.meta.url)('playwright')
const PORT = 4179, URL0 = `http://localhost:${PORT}/`, SHOTS = process.env.SHOTS
if (SHOTS) mkdirSync(SHOTS, { recursive: true })
let backup
const browser = await chromium.launch()
const step = async (n, f) => { await f(); console.log('✓', n) }
try {
  for (let i = 0; i < 50; i++) { try { await fetch(URL0); break } catch { await new Promise(r => setTimeout(r, 200)) } }
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Europe/Paris', locale: 'fr-FR', acceptDownloads: true, permissions: ['notifications'] })
  const page = await ctx.newPage(), errors = []
  page.setDefaultTimeout(6000)
  page.on('pageerror', e => errors.push(String(e))); page.on('console', m => m.type() === 'error' && errors.push(m.text()))
  await page.clock.install({ time: new Date('2026-01-05T09:00:00+01:00') })
  await page.goto(URL0)
  const btn = (name, exact = false) => page.getByRole('button', { name, exact }), db = () => page.evaluate(() => Object.values(JSON.parse(localStorage.getItem('objectif-forme:v1')).recs).filter(r => !r.del))
  const count = async c => (await db()).filter(r => r.col === c).length

  await step('questionnaire : validation puis création', async () => {
    await btn('Continuer').click(); assert.ok(await page.getByText('Âge entre 16 et 95 ans.').isVisible())
    await page.getByLabel('Prénom').fill('Alex'); await page.getByLabel('Âge').fill('34'); await page.getByLabel('Taille').fill('178'); await page.getByLabel('Poids actuel').fill('91,5')
    await page.getByLabel('Poids objectif').fill('45'); await btn('Continuer').click(); assert.ok(await page.getByText('Trop bas pour ta taille').isVisible())
    await page.getByLabel('Poids objectif').fill('80'); await btn('Continuer').click()
    await btn('Perdre du poids').click(); await btn('Cardio et course').click(); await btn('Continuer').click(); await btn('Continuer').click(); await btn('Créer mon programme').click()
    await page.getByRole('heading', { name: 'Bonjour Alex' }).waitFor(); assert.equal(await count('plans'), 1); assert.equal(await count('weights'), 1)
  })
  await step('eau : ajout rapide, annulation, quantité libre refusée puis acceptée', async () => {
    await page.goto(URL0 + '#hydratation'); await btn('+500 ml').click(); await btn('+250 ml').click(); assert.equal(await count('drinks'), 2)
    await btn('Annuler').last().click(); assert.equal(await count('drinks'), 1)
    await page.getByLabel('Autre quantité').fill('5'); await btn('Ajouter').click(); assert.ok(await page.getByText('Quantité entre 10').isVisible())
    await page.getByLabel('Autre quantité').fill('400'); await btn('Ajouter').click()
    await page.getByRole('radio', { name: 'Thé / café' }).click(); await btn('+150 ml').click()
    assert.ok(await page.getByText('et 0,15 L d’autres boissons').isVisible()); assert.ok(await page.getByText('0,9 L', { exact: true }).first().isVisible())
    await page.getByLabel('Température').fill('32'); await btn('OK').click(); assert.ok(await page.getByText('Chaleur : 32 °C').isVisible())
    await page.getByRole('checkbox', { name: 'Valider mon hydratation du jour' }).click()
  })
  await step('sommeil : nuit courte → séance allégée', async () => {
    await page.goto(URL0 + '#sommeil'); await btn('Renseigner ma nuit').first().click()
    await page.getByLabel('Coucher', { exact: true }).fill('00:45'); await page.getByLabel('Endormi vers').fill('01:00'); await page.getByLabel('Réveil', { exact: true }).fill('06:30')
    await btn('Enregistrer').click(); assert.ok(await page.getByText('Note la qualité ressentie.').isVisible())
    await page.getByRole('radiogroup', { name: 'Qualité ressentie' }).getByText('2').click(); await page.getByRole('radiogroup', { name: 'Fatigue au réveil' }).getByText('3').click(); await btn('Enregistrer').click()
    await page.getByText('la séance du jour est allégée').waitFor(); assert.equal(await count('sleeps'), 1)
  })
  await step('séance guidée au chronomètre jusqu’à l’enregistrement', async () => {
    await page.goto(URL0 + '#entrainements'); await btn('Démarrer').click(); await page.getByRole('timer').waitFor()
    for (let i = 0; i < 40 && !(await page.getByText('Valider : ').isVisible()); i++) await page.clock.runFor(60_000)
    const run = await page.getByLabel('Course', { exact: true }).inputValue(); assert.ok(Number(run.replace(',', '.')) >= 5, `course ${run}`)
    await page.getByRole('radio', { name: '5', exact: true }).click(); await btn('Valider', true).click(); await page.getByText('Séance validée.').waitFor()
    const l = (await db()).find(r => r.col === 'logs').data; assert.ok(l.sessionId && l.adapted && l.runMin >= 5 && l.runMin < 8, JSON.stringify(l))
  })
  await step('lendemain : l’application change de jour seule', async () => {
    await page.goto(URL0 + '#accueil'); await page.clock.setFixedTime(new Date('2026-01-07T09:00:00+01:00')); await page.clock.runFor(21_000)
    await page.getByText('Mercredi 7 janvier').first().waitFor(); assert.ok(await page.getByText('0/4').first().isVisible())
  })
  await step('renforcement guidé avec séries, marche du jour', async () => {
    await page.clock.resume(); await btn('Démarrer').click(); await btn('Passer').click(); await page.getByRole('img', { name: /^Démonstration/ }).waitFor(); await btn('Plus').first().click()
    if (SHOTS) { await page.screenshot({ path: `${SHOTS}/serie.png` }); await page.setViewportSize({ width: 375, height: 600 }); await page.screenshot({ path: `${SHOTS}/serie-petit.png` }) }
    await btn('Série terminée').click(); await page.getByRole('timer').waitFor(); if (SHOTS) { await page.screenshot({ path: `${SHOTS}/repos-petit.png` }); await page.setViewportSize({ width: 390, height: 844 }) }
    await btn('Quitter la séance').click(); await btn('Enregistrer ce qui est fait').click(); await page.getByRole('radio', { name: '6', exact: true }).click(); await btn('Valider', true).click()
    await page.getByText('Séance validée. Bravo').waitFor()
    const l = (await db()).filter(r => r.col === 'logs').map(r => r.data).find(x => x.type === 'renfo'); assert.equal(l.exercises[0].sets[0], 9); assert.equal(l.exercises[0].sets[1], 0)
    await page.getByRole('checkbox', { name: 'Valider : Marche' }).click(); await btn('Valider', true).click(); await page.getByRole('checkbox', { name: 'Valider : Marche', checked: true }).waitFor()
  })
  await step('douleur au genou : la course disparaît du programme, puis revient', async () => {
    await page.goto(URL0 + '#entrainements'); await btn('Signaler').click(); await page.getByRole('radio', { name: 'Genou' }).click(); await page.getByRole('radio', { name: '4', exact: true }).click(); await btn('Adapter mon programme').click()
    await page.goto(URL0 + '#programme'); await page.getByText('Marche rapide').first().waitFor()
    await page.goto(URL0 + '#entrainements'); await btn('Résolue').click(); await page.getByText('Aucune douleur en cours').waitFor()
  })
  await step('démonstrations : toutes les variantes s’ouvrent, s’animent et se mettent en pause', async () => {
    await page.goto(URL0 + '#entrainements')
    for (const n of ['Squat', 'Pompes', 'Gainage planche', 'Fentes', 'Mountain climbers', 'Abdominaux', 'Pont fessier', 'Gainage latéral', 'Chaise au mur', 'Superman', 'Dead bug', 'Mollets']) {
      await page.getByRole('button', { name: new RegExp(`^${n}`) }).last().click()
      for (const v of ['Facile', 'Moyen', 'Avancé']) { await page.getByRole('radio', { name: v }).click(); await page.getByRole('img', { name: /^Démonstration/ }).waitFor() }
      await btn('Fermer').click()
    }
    await page.getByRole('button', { name: /^Squat/ }).last().click(); const pic = () => page.locator('dialog svg').first().innerHTML().then(() => page.getByRole('img', { name: /^Démonstration/ }).innerHTML())
    const a = await pic(); await page.clock.runFor(900); assert.notEqual(await pic(), a); await btn('Pause').click(); const c = await pic(); await page.clock.runFor(900); assert.equal(await pic(), c)
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/demo.png` }); await btn('Fermer').click()
  })
  await step('poids : écart suspect à confirmer', async () => {
    await page.goto(URL0 + '#poids'); await page.getByLabel('Poids', { exact: true }).fill('61'); await btn('Enregistrer').click(); await page.getByText('Écart important').waitFor(); assert.equal(await count('weights'), 1)
    await page.getByLabel('Poids', { exact: true }).fill('91'); await btn('Enregistrer').click(); await page.getByText('Pesée enregistrée').waitFor(); assert.equal(await count('weights'), 2)
    await btn('Ajouter les mesures de ma balance').click(); await page.getByLabel('Graisse corporelle').fill('28,4'); await page.getByLabel('Masse musculaire').fill('80'); await btn('Enregistrer').click(); await page.getByText('dépassent ton poids total').waitFor()
    await page.getByLabel('Poids', { exact: true }).fill('90,85'); await page.getByLabel('Masse musculaire').fill('61,25'); await page.getByLabel('Graisse sous-cutanée').fill('30'); await btn('Enregistrer').click(); await page.getByText('ne peut pas dépasser la graisse').waitFor(); await page.getByLabel('Graisse sous-cutanée').fill('19,5'); await page.getByLabel('Muscle squelettique').fill('43,1'); await page.getByLabel('Protéines').fill('16,2'); await page.getByLabel('Âge corporel').fill('40'); await btn('Enregistrer').click(); await page.getByRole('heading', { name: 'Composition corporelle' }).waitFor()
    const w = (await db()).filter(r => r.col === 'weights').map(r => r.data).at(-1); assert.deepEqual([w.kg, w.fat, w.muscle, w.subcut, w.skeletal, w.protein, w.bodyAge, 'water' in w], [90.85, 28.4, 61.25, 19.5, 43.1, 16.2, 40, false]); await page.getByText('Masse maigre', { exact: true }).waitFor()
    await page.getByLabel('Mesure affichée').selectOption({ label: 'Graisse corporelle' }); await page.getByRole('img', { name: 'Graisse corporelle' }).waitFor()
  })
  await step('repas : validation, recette, changement, exclusion', async () => {
    await page.goto(URL0 + '#repas'); await page.getByRole('heading', { name: 'Menu du jour' }).waitFor()
    await page.getByRole('checkbox', { name: 'Mangé : Midi' }).click(); await page.getByText('dans tes repas validés').waitFor()
    const day = async () => (await db()).filter(r => r.col === 'days').map(r => r.data).find(x => x.meals); const m = (await day()).meals.midi; assert.ok(m.kcal > 400 && m.p > 15, JSON.stringify(m))
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/repas.png` })
    await btn('Changer : Soir').click(); await page.getByRole('dialog').getByRole('button', { name: /^Spaghettis bolognaise/ }).click(); assert.equal((await day()).menu.soir, 'bolognaise')
    await btn(/^Spaghettis bolognaise/).first().click(); await page.getByRole('radio', { name: '4', exact: true }).click(); await page.getByText('Ingrédients pour 4 personnes').waitFor()
    if (SHOTS) { await page.getByRole('dialog').evaluate(e => { e.style.maxHeight = 'none' }); await page.setViewportSize({ width: 390, height: 1500 }); await page.screenshot({ path: `${SHOTS}/recette.png` }); await page.getByRole('dialog').evaluate(e => { e.style.maxHeight = '' }); await page.setViewportSize({ width: 390, height: 844 }) }
    await btn('J’aime').click(); await btn('Fermer').click()
    await btn('Bœuf', true).click(); assert.equal(await btn(/^Spaghettis bolognaise/).count(), 0); await btn('Bœuf', true).click()
    await btn('Demain').or(page.getByRole('radio', { name: 'Demain' })).first().click(); assert.equal(await page.getByRole('checkbox', { name: /^Mangé/ }).count(), 0)
    await page.goto(URL0 + '#accueil'); await page.getByLabel('Mangé', { exact: true }).waitFor()
  })
  await step('profil : modification, export, agenda, import', async () => {
    await page.goto(URL0 + '#profil'); await page.getByRole('radio', { name: '60 min' }).click(); await btn('Enregistrer les modifications').first().click(); await page.getByText('programme ajusté').waitFor()
    const dl = async n => { const [f] = await Promise.all([page.waitForEvent('download'), btn(n, n === 'Exporter').click()]); return f }
    assert.match((await dl('Exporter vers')).suggestedFilename(), /ics$/)
    const f = await dl('Exporter'), path = await (f).path(); assert.ok(path)
    await btn('Tout effacer').click(); await btn('Tout effacer').last().click(); await page.getByText('Parle-moi de toi').waitFor()
    backup = path
  })
  await step('restauration : la sauvegarde rend toutes les données', async () => {
    await page.locator('input[type=file]').setInputFiles({ name: 'autre.json', mimeType: 'application/json', buffer: Buffer.from('{}') }); await page.getByText('n’est pas une sauvegarde').waitFor()
    await page.locator('input[type=file]').setInputFiles(backup); await page.getByRole('heading', { name: 'Profil et paramètres' }).waitFor()
    await page.goto(URL0 + '#accueil'); await page.reload(); await page.getByRole('heading', { name: 'Bonjour Alex' }).waitFor(); assert.equal(await count('logs'), 3)
  })
  await step('hors ligne : rechargement complet et saisie', async () => {
    await page.evaluate(() => navigator.serviceWorker.ready); await page.reload(); await page.waitForFunction(() => !!navigator.serviceWorker.controller)
    await ctx.setOffline(true); await page.reload(); await page.getByRole('heading', { name: 'Bonjour Alex' }).waitFor()
    await page.goto(URL0 + '#statistiques'); await page.getByRole('heading', { name: 'Statistiques' }).waitFor(); await page.goto(URL0 + '#accueil'); await btn('+250 ml').click(); assert.equal(await count('drinks'), 4); await ctx.setOffline(false)
  })
  await step('notification système à l’heure prévue', async () => {
    await page.clock.setSystemTime(new Date('2026-01-07T12:00:05+01:00')); await page.clock.runFor(21_000)
    await page.waitForFunction(async () => (await (await navigator.serviceWorker.getRegistration()).getNotifications()).some(n => n.title === 'Pause eau'))
  })

  assert.deepEqual(errors.filter(e => !/ERR_INTERNET_DISCONNECTED/.test(e)), [])
  console.log('\nParcours complet réussi')
} catch (e) { console.error('✗', e); process.exitCode = 1; if (SHOTS) for (const c of browser.contexts()) for (const p of c.pages()) await p.screenshot({ path: `${SHOTS}/echec.png` }).catch(() => {}) }
finally { await browser.close() }
