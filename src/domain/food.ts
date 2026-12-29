import type { AppData, DateStr, Slot } from './types'
import { diffDays } from './dates'
import { weightAt } from './hydration'
import { age } from './sleep'
import { FOODS, RECIPES, recipeById, tagsOf, type Food, type FoodKey, type Recipe } from './recipes'

export const SLOTS: { v: Slot; l: string; part: number }[] = [{ v: 'matin', l: 'Matin', part: .25 }, { v: 'midi', l: 'Midi', part: .35 }, { v: 'gouter', l: 'Collation', part: .1 }, { v: 'soir', l: 'Soir', part: .3 }]
export const kindOf = (s: Slot) => (s === 'matin' ? 'matin' : s === 'gouter' ? 'encas' : 'plat')

export interface Energy { kcal: number; bmr: number; fromScale: boolean; factor: number; keep: number; delta: number; protein: number; floor: number; mode: 'perte' | 'stable' | 'prise'; block: 'age' | 'medical' | null; manual: boolean }
/** Besoin quotidien estimé. Le déficit est plafonné et ne descend jamais sous le métabolisme de base ; aucun déficit avant 18 ans ni sans feu vert médical. */
export function energyGoal(d: AppData, date: DateStr): Energy {
  const p = d.profile!, kg = weightAt(d, date), a = age(d, date), h = p.heightCm
  const scale = [...d.weights].reverse().find(w => w.date <= date && w.bmr !== undefined && diffDays(date, w.date) <= 60)?.bmr
  const theory = 10 * kg + 6.25 * h - 5 * a + (p.sex === 'h' ? 5 : p.sex === 'f' ? -161 : -78)
  // Une valeur recopiée très éloignée du calcul est sans doute une erreur de saisie.
  const fromScale = scale !== undefined && Math.abs(scale / theory - 1) <= .25, bmr = Math.round(fromScale ? scale : theory)
  const factor = p.days.length >= 5 ? 1.6 : p.days.length >= 3 ? 1.5 : 1.4, keep = bmr * factor
  const block = a < 18 ? 'age' as const : p.medicalHold ? 'medical' as const : null
  const mode = block || Math.abs(kg - p.goalKg) < 1 ? 'stable' : kg > p.goalKg ? 'perte' : 'prise'
  const floor = block ? Math.round(keep) : Math.max(bmr, p.sex === 'f' ? 1300 : p.sex === 'h' ? 1500 : 1400), r50 = (n: number) => Math.round(n / 50) * 50, up50 = (n: number) => Math.ceil(n / 50) * 50
  const raw = mode === 'perte' ? keep - Math.min(500, keep * .18) : mode === 'prise' ? keep + 250 : keep
  const own = block ? null : d.settings.food?.kcal ?? null
  const kcal = Math.max(up50(floor) * (block ? 0 : 1), r50(own ?? raw))
  return { kcal, bmr, fromScale, factor, keep: r50(keep), delta: kcal - r50(keep), protein: Math.round(Math.min(kg, 25 * (h / 100) ** 2) * 1.6 / 5) * 5, floor: up50(floor), mode, block, manual: own !== null }
}

export interface Macro { kcal: number; p: number; c: number; f: number }
export const macros = (ing: [FoodKey, number][]): Macro => {
  const t = ing.reduce((s, [k, g]) => { const x = FOODS[k]; return { p: s.p + x.p * g / 100, c: s.c + x.c * g / 100, f: s.f + x.f * g / 100 } }, { p: 0, c: 0, f: 0 })
  return { ...t, kcal: 4 * t.p + 4 * t.c + 9 * t.f }
}
/** Adapte les quantités à la cible, avec des mesures réalisables : œufs entiers, demi-cuillères, pas de 5 g. */
export function portion(r: Recipe, target: number): { ing: [FoodKey, number][]; m: Macro } {
  const k = Math.max(.6, Math.min(1.8, target / macros(r.ing).kcal))
  const round = (key: FoodKey, g: number) => { const un = (FOODS[key] as Food).unit; if (un) return Math.max(un.step, Math.round(g / un.g / un.step) * un.step) * un.g; return g < 20 ? Math.max(1, Math.round(g)) : Math.round(g / 5) * 5 }
  // Deuxième passe : les aliments pesés rattrapent l'écart laissé par les œufs et les cuillères entières.
  const solid = (key: FoodKey) => !(FOODS[key] as Food).unit
  const one = r.ing.map(([key, g]) => [key, round(key, g * k)] as [FoodKey, number]), fixed = macros(one.filter(([x]) => !solid(x))).kcal, free = macros(one.filter(([x]) => solid(x))).kcal
  const adj = free > 50 ? Math.max(.7, Math.min(1.4, (k * macros(r.ing).kcal - fixed) / free)) : 1
  const ing = one.map(([key, g]) => [key, solid(key) ? round(key, g * adj) : g] as [FoodKey, number])
  return { ing, m: macros(ing) }
}
export function fmtQty(key: FoodKey, g: number): string {
  const x: Food = FOODS[key], n = (v: number, d = 1) => v.toLocaleString('fr-FR', { maximumFractionDigits: d })
  if (x.unit) { const q = g / x.unit.g; return `${n(q)}${x.unit.one ? ` ${q > 1 ? x.unit.many : x.unit.one}` : ''}` }
  return g >= 1000 ? `${n(g / 1000, 2)} ${x.ml ? 'L' : 'kg'}` : `${n(g, 0)} ${x.ml ? 'ml' : 'g'}`
}

export const isAllowed = (d: AppData, r: Recipe) => { const f = d.settings.food; return !f || (!f.disliked.includes(r.id) && !tagsOf(r).some(t => f.avoid.includes(t))) }
/** Ordre fixe mais mélangé, pour que le même jour donne toujours le même menu. */
const shuffled = (list: Recipe[]) => { const h = (s: string) => [...s].reduce((a, c) => (Math.imul(a, 31) + c.charCodeAt(0)) >>> 0, 7) * 2654435761 >>> 0; return [...list].sort((a, b) => h(a.id) - h(b.id)) }
const POOL = { matinA: shuffled(RECIPES.filter(r => r.kind === 'matin' && r.style === 'asie')), matinB: shuffled(RECIPES.filter(r => r.kind === 'matin' && r.style !== 'asie')), asie: shuffled(RECIPES.filter(r => r.kind === 'plat' && r.style === 'asie')), autre: shuffled(RECIPES.filter(r => r.kind === 'plat' && r.style !== 'asie')), encas: shuffled(RECIPES.filter(r => r.kind === 'encas')) }

export type Menu = Partial<Record<Slot, Recipe>>
/** Menu du jour : deux plats asiatiques sur trois, sans répétition tant que le choix le permet. Un choix manuel l'emporte. */
export function menuOf(d: AppData, date: DateStr): Menu {
  const n = diffDays(date, '2024-01-01'), own = d.days[date]?.menu, mod = (a: number, b: number) => ((a % b) + b) % b, used = new Set<string>(Object.values(own ?? {}))
  const pick = (pool: Recipe[], i: number, back: Recipe[] = []) => { for (const list of [pool, back]) for (let k = 0; k < list.length; k++) { const r = list[mod(i + k, list.length)]; if (!used.has(r.id) && isAllowed(d, r)) { used.add(r.id); return r } } return undefined }
  const main = (i: number) => (mod(i, 3) === 2 ? pick(POOL.autre, Math.floor(i / 3), POOL.asie) : pick(POOL.asie, i - Math.floor(i / 3), POOL.autre))
  const auto: Record<Slot, () => Recipe | undefined> = { matin: () => (mod(n, 3) === 2 ? pick(POOL.matinB, Math.floor(n / 3), POOL.matinA) : pick(POOL.matinA, n - Math.floor(n / 3), POOL.matinB)), midi: () => main(2 * n), gouter: () => pick(POOL.encas, n), soir: () => main(2 * n + 1) }
  // Un choix manuel devenu interdit (allergie déclarée ensuite) est remplacé.
  return Object.fromEntries(SLOTS.map(({ v }) => { const r = recipeById(own?.[v]); return [v, r && isAllowed(d, r) ? r : auto[v]()] }).filter(x => x[1]))
}
export const eaten = (d: AppData, date: DateStr) => Object.values(d.days[date]?.meals ?? {}).reduce((s, m) => ({ kcal: s.kcal + m.kcal, p: s.p + m.p }), { kcal: 0, p: 0 })
