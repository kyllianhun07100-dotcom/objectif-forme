import { useEffect, useState } from 'react'
import { create } from 'zustand'
import type { AppData, Day } from '../domain/types'
import { nowTime, today as t, toMin } from '../domain/dates'
import { buildProgram, type WeekInfo } from '../domain/program'
import { hydroGoal } from '../domain/hydration'
import { put, useStore } from '../data/store'

/** Horloge partagée : fait basculer l'application au jour suivant même si elle reste ouverte. */
export const useClock = create(() => ({ today: t(), min: toMin(nowTime()) }))
export const tickClock = () => { const n = { today: t(), min: toMin(nowTime()) }, c = useClock.getState(); if (n.today !== c.today || n.min !== c.min) useClock.setState(n) }

let memo: { d: AppData; now: string; weeks: WeekInfo[] } | null = null
export function programOf(d: AppData, now: string): WeekInfo[] {
  if (memo && memo.d.logs === d.logs && memo.d === d && memo.now === now) return memo.weeks
  memo = { d, now, weeks: buildProgram(d, now) }
  return memo.weeks
}
export function useApp() {
  const d = useStore(s => s.data), today = useClock(s => s.today)
  return { d, today, weeks: programOf(d, today) }
}

/** Modifie une journée ; l'objectif d'eau en vigueur est figé au passage pour l'historique. */
export function patchDay(date: string, p: Partial<Day>) {
  const d = useStore.getState().data, now = t()
  const next = { ...(d.days[date] ?? { date }), ...p }
  if (date === now) {
    const nd = { ...d, days: { ...d.days, [date]: next } }
    next.hydroGoal = hydroGoal(nd, buildProgram(nd, now), date).goal
  }
  put('days', date, next)
}

export const ROUTES = ['accueil', 'programme', 'entrainements', 'hydratation', 'repas', 'sommeil', 'poids', 'statistiques', 'bilans', 'calendrier', 'profil'] as const
export type Route = (typeof ROUTES)[number]
const parse = (): Route => { const h = location.hash.slice(1) as Route; return ROUTES.includes(h) ? h : 'accueil' }
export function useRoute(): Route {
  const [r, set] = useState(parse)
  useEffect(() => { const f = () => { set(parse()); window.scrollTo(0, 0) }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }, [])
  return r
}
export const go = (r: Route) => { location.hash = r }
