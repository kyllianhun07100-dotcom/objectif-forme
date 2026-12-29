import { describe, expect, it } from 'vitest'
import { addDays, range } from '../src/domain/dates'
import { energyGoal, macros, menuOf, portion, SLOTS } from '../src/domain/food'
import { RECIPES, tagsOf, type Tag } from '../src/domain/recipes'
import { data, profile } from './helpers'

const D = '2026-01-05', food = (p: object) => ({ avoid: [], liked: [], disliked: [], kcal: null, ...p })
describe('objectif calorique', () => {
  it('utilise la balance, avec un déficit modéré', () => {
    const e = energyGoal(data({ weights: [{ date: D, kg: 90, bmr: 1800 }] }), D)
    expect(e).toMatchObject({ bmr: 1800, fromScale: true, keep: 2700, kcal: 2200, mode: 'perte' })
    expect(energyGoal(data({ weights: [{ date: D, kg: 90, bmr: 900 }] }), D).fromScale).toBe(false)
  })
  it('jamais sous le métabolisme de base, même avec un objectif manuel', () => {
    for (const sex of ['f', 'h', ''] as const) for (const kg of [50, 70, 110, 180]) for (const days of [[1], [1, 3, 5], [1, 2, 3, 4, 5]]) {
      const d = data({}, profile({ sex, startKg: kg, goalKg: kg - 5, heightCm: 160, days })); d.settings.food = food({ kcal: 800 })
      const e = energyGoal(d, D); expect(e.kcal).toBeGreaterThanOrEqual(e.bmr); expect(e.kcal).toBeGreaterThanOrEqual(1300)
      d.settings.food = undefined; const a = energyGoal(d, D); expect(a.keep - a.kcal).toBeLessThanOrEqual(550)
    }
  })
  it('aucun déficit avant 18 ans ni sans feu vert médical', () => {
    for (const p of [{ birthYear: 2010 }, { medicalHold: true }]) { const d = data({}, profile(p)); d.settings.food = food({ kcal: 1500 }); const e = energyGoal(d, D); expect(e.kcal).toBe(e.keep); expect(e.block).toBeTruthy() }
  })
})
describe('recettes', () => {
  it('identifiants uniques, calories de base réalistes, portions proches de la cible', () => {
    expect(new Set(RECIPES.map(r => r.id)).size).toBe(RECIPES.length)
    const off: string[] = []
    for (const r of RECIPES) {
      const k = macros(r.ing).kcal, [lo, hi] = r.kind === 'plat' ? [430, 700] : r.kind === 'matin' ? [350, 560] : [130, 270]
      if (k < lo || k > hi) off.push(`${r.id} ${Math.round(k)}`)
      if (r.kind === 'plat' && macros(r.ing).p < 18) off.push(`${r.id} protéines`)
      for (const s of SLOTS.filter(x => (r.kind === 'plat' ? ['midi', 'soir'] : r.kind === 'matin' ? ['matin'] : ['gouter']).includes(x.v))) for (const day of [1800, 2400, 2800]) { const t = day * s.part, m = portion(r, t).m.kcal; if (Math.abs(m / t - 1) > (r.kind === 'encas' ? .35 : .12)) off.push(`${r.id} cible ${t} → ${Math.round(m)}`) }
    }
    expect(off).toEqual([])
  })
})
describe('menus', () => {
  it('riz ou nouilles presque toujours, Asie en majorité, peu de répétitions', () => {
    const d = data(), days = range(D, addDays(D, 27)).map(x => menuOf(d, x)), mains = days.flatMap(m => [m.midi!, m.soir!])
    expect(mains.every(r => ['riz', 'nouilles', 'soupe'].includes(r.base))).toBe(true)
    expect(mains.filter(r => r.style === 'asie').length / mains.length).toBeCloseTo(2 / 3, 1)
    for (let i = 0; i + 14 <= mains.length; i += 14) expect(new Set(mains.slice(i, i + 14).map(r => r.id)).size).toBeGreaterThanOrEqual(13)
    expect(menuOf(d, D)).toEqual(menuOf(d, D))
  })
  it('respecte exclusions et recettes masquées, même contre un ancien choix manuel', () => {
    for (const t of ['porc', 'gluten', 'soja', 'viande', 'poisson', 'oeuf', 'lait', 'arachide'] as Tag[]) {
      const d = data(); d.settings.food = food({ avoid: [t] }); d.days[D] = { date: D, menu: { midi: 'mapo', soir: 'krapow' } }
      for (const x of range(D, addDays(D, 13))) { const m = menuOf(d, x); expect(Object.values(m)).toHaveLength(4); for (const r of Object.values(m)) expect(tagsOf(r)).not.toContain(t); expect(m.midi!.id).not.toBe(m.soir!.id) }
    }
    const d = data(); d.settings.food = food({ avoid: ['viande', 'poisson', 'crustaces', 'oeuf', 'soja', 'gluten', 'lait', 'arachide', 'noix', 'sesame'] }); expect(() => menuOf(d, D)).not.toThrow()
    const e = data(), id = menuOf(e, D).midi!.id; e.settings.food = food({ disliked: [id] }); expect(menuOf(e, D).midi!.id).not.toBe(id)
  })
})
