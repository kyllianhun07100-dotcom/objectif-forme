import { describe, expect, it } from 'vitest'
import { addDays, diffDays, monthEnd, range, toTime } from '../src/domain/dates'
import { EXERCISES, dose, exById } from '../src/domain/exercises'
import { allSessions, buildProgram, createPlan, proposeReorg, runTotal, MAX_RUN, sessionsOn } from '../src/domain/program'
import { hydroDay, hydroGoal, hydroWarning } from '../src/domain/hydration'
import { sleepPlan, sleepStats, sleptMin, validateSleep, latencyMin } from '../src/domain/sleep'
import { adaptSession, readiness, weightAlert } from '../src/domain/coach'
import { applyConfig, buildReport } from '../src/domain/report'
import { buildIcs, dueReminders, remindersFor } from '../src/domain/reminders'
import { DERIVED, validateBody, hydroAvg, totals, weightTrend } from '../src/domain/stats'
import { data, log, night, profile } from './helpers'

const START = '2026-01-05' // lundi

describe('dates', () => {
  it('traverse fin de mois, bissextile et changement d’heure', () => {
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29')
    expect(addDays('2026-03-28', 2)).toBe('2026-03-30')
    expect(diffDays('2026-10-26', '2026-10-24')).toBe(2)
    expect(monthEnd('2026-02')).toBe('2026-02-28')
    expect(range('2026-12-30', '2027-01-02')).toHaveLength(4)
    expect(toTime(-30)).toBe('23:30')
  })
})

describe('programme', () => {
  it('ne monte jamais brutalement', () => {
    for (let i = 1; i <= MAX_RUN; i++) { expect(runTotal(i) - runTotal(i - 1)).toBeGreaterThanOrEqual(0); expect(runTotal(i) - runTotal(i - 1)).toBeLessThanOrEqual(3) }
    for (const e of EXERCISES) for (let l = 1; l <= 20; l++) {
      const a = dose(e, l - 1), b = dose(e, l)
      if (a.tier === b.tier) expect(b.sets * b.reps, `${e.id} ${l}`).toBeLessThanOrEqual(a.sets * a.reps * 1.4 + 2)
      else expect(b.sets * b.reps, `${e.id} changement de variante ${l}`).toBeLessThanOrEqual(a.sets * a.reps)
      if (a.tier === b.tier) expect(b.sets * b.reps).toBeGreaterThan(a.sets * a.reps - 1)
    }
  })
  it('génère 12 semaines, les bons jours, dans le temps disponible, pour toutes les configurations', () => {
    const all = [1, 2, 3, 4, 5, 6, 0]
    for (const level of ['debutant', 'intermediaire', 'avance'] as const) for (let n = 1; n <= 7; n++) for (const minutes of [20, 30, 45, 60, 90]) {
      const p = profile({ level, minutes, days: all.slice(0, n) })
      const w = buildProgram(data({}, p), START)
      expect(w).toHaveLength(12)
      for (const s of allSessions(w)) {
        expect(s.minutes, `${level} ${n}j ${minutes}min ${s.type}`).toBeLessThanOrEqual(minutes + 1)
        expect(s.minutes).toBeGreaterThan(0)
        if (s.type === 'renfo') expect(s.exercises!.length).toBeGreaterThanOrEqual(2)
      }
      expect(w[0].sessions).toHaveLength(n)
      if (n >= 6) expect(w[0].sessions.some(s => s.type === 'recup')).toBe(true)
    }
  })
  it('progresse si les séances sont faites, recule après une semaine vide, allège 1 semaine sur 4', () => {
    const d = data()
    const w0 = buildProgram(d, START)
    expect(w0[3].deload).toBe(true); expect(w0[3].run).toBeLessThan(w0[2].run)
    d.logs = w0[0].sessions.map(s => log({ sessionId: s.id, date: s.date }))
    const ok = buildProgram(d, '2026-01-12')
    expect(ok[0].verdict!.delta).toBe(1); expect(ok[1].run).toBe(1)
    const ko = buildProgram(d, '2026-01-19')
    expect(ko[1].verdict!.delta).toBe(-1); expect(ko[2].run).toBe(0)
  })
  it('maintient le niveau si fatigue ou effort trop élevé, et recule sur douleur', () => {
    const d = data(); const s = buildProgram(d, START)[0].sessions
    d.logs = s.map(x => log({ sessionId: x.id, date: x.date, rpe: 8 }))
    expect(buildProgram(d, '2026-01-12')[0].verdict!.delta).toBe(0)
    d.logs.forEach(l => (l.rpe = 5)); d.days = { '2026-01-07': { date: '2026-01-07', fatigue: 5 } }
    expect(buildProgram(d, '2026-01-12')[0].verdict!.delta).toBe(0)
    d.days = {}; d.pains = [{ id: 'p', area: 'dos', level: 4, since: '2026-01-07', note: '' }]
    expect(buildProgram(d, '2026-01-12')[0].verdict!.delta).toBe(-1)
  })
  it('retire les exercices et la course sur la zone douloureuse, suspend si forte ou thoracique', () => {
    const pain = (area: 'genou' | 'poitrine', level: number) => buildProgram(data({ pains: [{ id: 'p', area, level, since: START, note: '' }] }), START)
    for (const s of allSessions(pain('genou', 4))) {
      expect(['course', 'longue']).not.toContain(s.type)
      s.exercises?.forEach(e => expect(exById(e.id).stress).not.toContain('genou'))
    }
    expect(allSessions(pain('genou', 8)).every(s => s.suspended)).toBe(true)
    expect(allSessions(pain('poitrine', 1)).every(s => s.suspended)).toBe(true)
  })
  it('aucune course sans feu vert médical, et objectif musculation pris en compte', () => {
    expect(allSessions(buildProgram(data({}, profile({ medicalHold: true })), START)).some(s => s.run)).toBe(false)
    const m = buildProgram(data({}, profile({ goals: ['muscle'] })), START)[0].sessions
    expect(m.filter(s => s.type === 'renfo')).toHaveLength(2)
  })
  it('réorganise les séances manquées sans accoler deux courses', () => {
    const d = data(); const w = buildProgram(d, '2026-01-08') // lundi et mercredi manqués
    const r = proposeReorg(w, '2026-01-08')
    expect(r.moves.length + r.drop.length).toBe(2)
    for (const m of r.moves) {
      expect(m.to >= '2026-01-08' && m.to <= '2026-01-11').toBe(true)
      if (m.session.type === 'course') expect(Math.abs(diffDays(m.to, '2026-01-09'))).toBeGreaterThan(1)
      d.moves[m.session.id] = { id: m.session.id, to: m.to }
    }
    const after = buildProgram(d, '2026-01-08')
    for (const m of r.moves) expect(sessionsOn(after, m.to).map(s => s.id)).toContain(m.session.id)
  })
  it('un changement de profil ne réécrit pas les semaines passées', () => {
    const d = data(); const w = buildProgram(d, '2026-01-14')
    const p2 = profile({ days: [2, 4], minutes: 30 })
    d.plans = [applyConfig(d, w, p2, '2026-01-14')]; d.profile = p2
    const w2 = buildProgram(d, '2026-01-14')
    expect(w2[0].sessions.map(s => s.id)).toEqual(w[0].sessions.map(s => s.id))
    expect(w2[2].sessions.map(s => s.date)).toEqual(['2026-01-20', '2026-01-22'])
  })
  it('cycle terminé : nouveau cycle au niveau atteint, historique conservé', () => {
    const d = data(); const now = '2026-04-10'
    const n = applyConfig(d, buildProgram(d, now), d.profile!, now)
    expect(n.id).not.toBe(d.plans[0].id)
    d.plans.push(n); expect(buildProgram(d, now)).toHaveLength(24)
  })
  it('deux plans qui se chevauchent ne produisent jamais deux séances de programme le même jour', () => {
    const d = data(); d.plans.push(createPlan(d.profile!, '2026-02-04'))
    const ds = allSessions(buildProgram(d, '2026-02-04')).map(s => s.date)
    expect(new Set(ds).size).toBe(ds.length)
  })
})

describe('hydratation', () => {
  it('reste prudente et réagit à l’activité et à la chaleur', () => {
    const d = data(); const w = buildProgram(d, START)
    const rest = hydroGoal(d, w, '2026-01-06').goal, sport = hydroGoal(d, w, START).goal
    expect(rest).toBe(2500); expect(sport).toBeGreaterThan(rest)
    d.days[START] = { date: START, tempC: 33 }
    expect(hydroGoal(d, w, START).goal).toBe(sport + 500)
    d.logs = [log({ minutes: 300 })]; d.weights = [{ date: START, kg: 180 }]
    expect(hydroGoal(d, w, START).goal).toBe(3500)
  })
  it('distingue l’eau des autres boissons ; une limite médicale prime et compte tout', () => {
    const d = data(); const w = buildProgram(d, START)
    d.drinks = [{ id: '1', date: START, time: '09:00', kind: 'eau', ml: 500 }, { id: '2', date: START, time: '10:00', kind: 'the-cafe', ml: 200 }, { id: '3', date: START, time: '20:00', kind: 'alcool', ml: 250 }]
    expect(hydroDay(d, w, START, START)).toMatchObject({ water: 500, others: 450, counted: 500 })
    d.settings.countOthers = true
    expect(hydroDay(d, w, START, START).counted).toBe(700)
    d.profile!.fluidLimitMl = 900
    const h = hydroDay(d, w, START, START)
    expect(h.goal).toBe(900); expect(h.counted).toBe(950); expect(hydroWarning(d, h, START)).toMatch(/médecin/)
  })
  it('alerte si trop d’eau en une heure', () => {
    const d = data(); d.drinks = ['09:00', '09:20', '09:40'].map((time, i) => ({ id: String(i), date: START, time, kind: 'eau' as const, ml: 500 }))
    expect(hydroWarning(d, hydroDay(d, [], START, START), START)).toMatch(/une heure/)
  })
  it('l’objectif des jours passés reste figé', () => {
    const d = data({ days: { [START]: { date: START, hydroGoal: 2000 } }, drinks: [{ id: '1', date: START, time: '09:00', kind: 'eau', ml: 2000 }] })
    d.settings.hydroGoalMl = 3000
    expect(hydroDay(d, [], START, '2026-01-10').pct).toBe(1)
    expect(hydroAvg(d, [], START, '2026-01-10', '2026-01-10')).toMatchObject({ days: 1, reached: 1 })
  })
})

describe('sommeil', () => {
  it('calcule les durées avant et après minuit', () => {
    expect(sleptMin(night('2026-01-06'))).toBe(480)
    expect(sleptMin(night('2026-01-06', { bed: '00:30', asleep: '01:00', wake: '08:00' }))).toBe(420)
    expect(latencyMin(night('2026-01-06', { bed: '23:50', asleep: '00:10' }))).toBe(20)
  })
  it('tient compte du passage à l’heure d’été (Europe/Paris)', () => {
    expect(process.env.TZ).toBe('Europe/Paris')
    expect(sleptMin(night('2026-03-29', { asleep: '23:00', wake: '07:00' }))).toBe(420)
    expect(sleptMin(night('2026-10-25', { asleep: '23:00', wake: '07:00' }))).toBe(540)
  })
  it('refuse les saisies incohérentes', () => {
    expect(validateSleep(night('2026-01-06'))).toBeNull()
    expect(validateSleep(night('2026-01-06', { bed: '23:30', asleep: '23:00' }))).toBeTruthy()
    expect(validateSleep(night('2026-01-06', { bed: '', asleep: '23:00' }))).toBeTruthy()
  })
  it('réveil plus tôt → coucher plus tôt ; adulte entre 7 et 9 h', () => {
    const d = data({ plans: [] })
    const sun = sleepPlan(d, [], '2026-01-11'), mon = sleepPlan(d, [], '2026-01-12')
    expect(mon.bedRel).toBeLessThan(sun.bedRel)
    expect(mon.bed).toBe('22:15'); expect(mon.prep).toBe('21:55')
    d.days['2026-01-11'] = { date: '2026-01-11', fatigue: 5 }
    const tired = sleepPlan(d, [], '2026-01-12')
    expect(tired.needMin).toBe(495); expect(tired.needMin).toBeLessThanOrEqual(540)
  })
  it('propose un retour progressif après plusieurs couchers tardifs', () => {
    const d = data({ plans: [], sleeps: ['2026-01-09', '2026-01-10', '2026-01-11'].map(x => night(x, { bed: '01:30', asleep: '01:45', wake: '08:00' })) })
    expect(sleepPlan(d, [], '2026-01-12').gradual!.bed).toBe('01:00')
  })
  it('régularité calculée autour de minuit', () => {
    const d = data({ sleeps: [night('2026-01-06', { bed: '23:50', asleep: '23:55' }), night('2026-01-07', { bed: '00:10', asleep: '00:15' }), night('2026-01-08', { bed: '00:00', asleep: '00:05' })] })
    expect(sleepStats(d, '2026-01-01', '2026-01-31').regularityMin!).toBeLessThan(10)
  })
})

describe('coach', () => {
  it('allège ou remplace la séance selon la nuit et la fatigue', () => {
    const d = data(); const s = buildProgram(d, START)[0].sessions
    expect(readiness(d, START)).toMatchObject({ state: 'ok', known: false })
    d.sleeps = [night(START, { bed: '01:00', asleep: '01:15', wake: '06:45' })]
    const r = readiness(d, START); expect(r.state).toBe('leger')
    const a = adaptSession(s[0], r)
    expect(a.run!.reps * a.run!.run).toBeLessThan(s[0].run!.reps * s[0].run!.run); expect(a.minutes).toBeLessThan(s[0].minutes)
    const b = adaptSession(s[1], r); expect(b.exercises!.every((e, i) => e.sets < s[1].exercises![i].sets)).toBe(true)
    d.days[START] = { date: START, fatigue: 5 }
    expect(adaptSession(s[0], readiness(d, START)).type).toBe('recup')
  })
  it('alerte sur une perte de poids trop rapide', () => {
    expect(weightAlert(data({ weights: [{ date: '2026-01-05', kg: 90 }, { date: '2026-01-12', kg: 88 }, { date: '2026-01-19', kg: 86.5 }] }), '2026-01-19')).toBeTruthy()
    expect(weightAlert(data({ weights: [{ date: '2026-01-05', kg: 90 }, { date: '2026-01-12', kg: 89.5 }, { date: '2026-01-19', kg: 89 }] }), '2026-01-19')).toBeNull()
  })
})

describe('bilan et statistiques', () => {
  it('n’agrège que des données saisies', () => {
    const d = data(); const r = buildReport(d, buildProgram(d, '2026-01-06'), '2026-01', '2026-01-06')
    expect(r.t.km).toBe(0); expect(r.sleep.avgMin).toBeNull(); expect(r.hydro.avgMl).toBeNull(); expect(r.weightEnd).toBeNull()
  })
  it('totaux, allure et tendance', () => {
    const d = data({ logs: [log({ km: 5, runMin: 30, walkMin: 0 }), log({ km: 2, runMin: 0, walkMin: 25, type: 'marche', habit: true })], weights: [{ date: '2026-01-05', kg: 90 }, { date: '2026-01-06', kg: 91 }] })
    expect(totals(d, START, START)).toMatchObject({ sessions: 1, km: 7, runMin: 30, walkMin: 25, paceMinKm: 6 })
    expect(weightTrend(d)[1].trend).toBe(90.5)
  })
  it('propose moins de jours si le programme n’est pas tenu, un peu plus s’il l’est', () => {
    const d = data(); const now = '2026-02-02'
    expect(buildReport(d, buildProgram(d, now), '2026-01', now).proposal.days).toHaveLength(2)
    d.logs = allSessions(buildProgram(d, START)).filter(s => s.date < '2026-02-01').map(s => log({ sessionId: s.id, date: s.date }))
    const r = buildReport(d, buildProgram(d, now), '2026-01', now)
    expect(r.adherence).toBe(1); expect(r.proposal.minutes).toBe(45); expect(r.complete).toBe(true)
  })
})

describe('composition corporelle', () => {
  it('déduit masses et taux, refuse les valeurs incohérentes, n’invente rien', () => {
    const w = { date: '2026-01-05', kg: 80, fat: 25, muscle: 57, water: 52, protein: 18, subcut: 20 }, get = (l: string, x: typeof w | { date: string; kg: number } = w) => DERIVED.find(y => y.label === l)!.get(x)
    expect(['Masse grasse', 'Masse maigre', 'Taux musculaire', 'Masse hydrique', 'Masse de protéines'].map(l => Math.round(get(l)! * 100) / 100)).toEqual([20, 60, 71.25, 41.6, 14.4])
    expect(DERIVED.every(x => x.get({ date: w.date, kg: 80 }) === undefined)).toBe(true)
    expect(validateBody(w)).toBeNull(); expect(validateBody({ ...w, subcut: 26 })).toMatch(/sous-cutanée/); expect(validateBody({ ...w, water: 65 })).toMatch(/100 %/)
  })
  it('le bilan voit la perte de graisse même à poids stable, sans rien inventer', () => {
    const d = data({ weights: [{ date: '2026-01-05', kg: 90, fat: 30, muscle: 59 }, { date: '2026-01-12', kg: 90 }, { date: '2026-01-28', kg: 90, fat: 28.5, muscle: 60 }] })
    const r = buildReport(d, buildProgram(d, '2026-02-02'), '2026-01', '2026-02-02')
    expect(r.body.fatKg!.n).toBe(2); expect(r.body.fatKg!.diff).toBeCloseTo(-1.35)
    expect(r.good.join()).toMatch(/Masse grasse en baisse/); expect(r.good.join()).toMatch(/musculaire en hausse/)
    d.weights = [{ date: '2026-01-05', kg: 90 }]; expect(buildReport(d, [], '2026-01', '2026-02-02').body.fatKg).toBeNull()
  })
})

describe('rappels', () => {
  it('aucun rappel d’eau pendant le sommeil, même avec une plage de 24 h', () => {
    const d = data(); d.settings.reminders.hydration = { on: true, start: '00:00', end: '23:59', every: 60 }
    const w = buildProgram(d, START)
    for (const date of range(START, '2026-01-11')) {
      const bed = sleepPlan(d, w, addDays(date, 1)).bedRel + 1440
      const wk = d.settings.wake[new Date(date + 'T12:00').getDay()]
      const water = remindersFor(d, w, date, date).filter(r => r.id.includes('-water-'))
      expect(water.length).toBeGreaterThan(5)
      for (const r of water) { expect(r.min).toBeLessThan(bed); expect(toTime(r.min) >= wk).toBe(true) }
    }
  })
  it('s’arrête quand l’objectif est atteint et ne rattrape pas les vieux rappels', () => {
    const d = data(); const w = buildProgram(d, START)
    expect(dueReminders(d, w, START, 601, 599).map(r => r.title)).toEqual(['Pause eau'])
    expect(dueReminders(d, w, START, 659, 0)).toEqual([])
    d.drinks = [{ id: '1', date: START, time: '09:00', kind: 'eau', ml: 3500 }]
    expect(dueReminders(d, w, START, 601, 599)).toEqual([])
  })
  it('fichier .ics valide', () => {
    const d = data(); const ics = buildIcs(d, buildProgram(d, START), START)
    const enc = new TextEncoder()
    for (const l of ics.split('\r\n')) expect(enc.encode(l).length).toBeLessThanOrEqual(75)
    expect(ics.match(/BEGIN:VEVENT/g)!.length).toBe(ics.match(/END:VEVENT/g)!.length)
    const uids = ics.match(/UID:.*/g)!; expect(new Set(uids).size).toBe(uids.length)
  })
})
