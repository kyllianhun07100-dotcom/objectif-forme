import type { AppData, Area, DateStr, Level, Plan, PlanConfig, Profile, Session as _S, SessionType } from './types-session'
import { addDays, diffDays, dow } from './dates'
import { dose, exById, EXERCISES, MAX_STRENGTH, WORKOUTS } from './exercises'

export type Session = _S
export const WEEKS = 12

/** Paliers de course [min course, min marche, répétitions] : jamais plus de 3 min de course ajoutées d'un palier à l'autre. */
export const RUN_STAGES: [number, number, number][] = [
  [1, 2, 6], [1, 2, 8], [1.5, 2, 6], [1.5, 2, 7], [2, 2, 6], [2, 1.5, 7], [3, 2, 5], [3, 1.5, 6],
  [4, 2, 5], [5, 2, 4], [7, 2, 3], [8, 2, 3], [9, 1.5, 3], [14, 2, 2], [15, 1, 2],
  [30, 0, 1], [33, 0, 1], [36, 0, 1], [39, 0, 1], [42, 0, 1], [45, 0, 1], [48, 0, 1], [51, 0, 1], [54, 0, 1], [57, 0, 1], [60, 0, 1],
]
export const MAX_RUN = RUN_STAGES.length - 1
const clampStage = (s: number) => Math.max(0, Math.min(MAX_RUN, s))
export const runTotal = (s: number) => { const [r, , n] = RUN_STAGES[clampStage(s)]; return r * n }

export const START: Record<Level, { run: number; strength: number }> = {
  debutant: { run: 0, strength: 0 },
  intermediaire: { run: 8, strength: 6 },
  avance: { run: 15, strength: 12 },
}

const TEMPLATES: Record<number, SessionType[]> = {
  2: ['course', 'renfo'],
  3: ['course', 'renfo', 'longue'],
  4: ['course', 'renfo', 'longue', 'renfo'],
  5: ['course', 'renfo', 'marche', 'longue', 'renfo'],
  6: ['course', 'renfo', 'recup', 'course', 'renfo', 'longue'],
  7: ['course', 'renfo', 'recup', 'course', 'renfo', 'longue', 'recup'],
}

/** Priorité « muscle » sans « cardio » : une séance de renforcement de plus, la course restant présente. */
const MUSCLE: Record<number, SessionType[]> = {
  3: ['renfo', 'course', 'renfo'],
  5: ['renfo', 'course', 'renfo', 'longue', 'renfo'],
}

export const configOf = (p: Profile, from: DateStr): PlanConfig => ({
  from, days: [...p.days].sort(), minutes: p.minutes, limits: p.limits, canRun: p.canRun && !p.medicalHold,
  ...(p.goals.includes('muscle') && !p.goals.includes('cardio') ? { focus: 'muscle' as const } : {}),
})
export const createPlan = (p: Profile, startDate: DateStr, run = START[p.level].run, strength = START[p.level].strength): Plan => ({
  id: `plan-${startDate}`, startDate, startRun: run, startStrength: strength, configs: [configOf(p, startDate)],
})

const LOWER: Area[] = ['genou', 'cheville', 'hanche']
export const activePains = (d: AppData, date: DateStr) => d.pains.filter(p => p.since <= date && (!p.resolvedOn || p.resolvedOn > date))
export const isSuspended = (d: AppData, date: DateStr) => activePains(d, date).some(p => p.area === 'poitrine' || p.level >= 7)

export interface BuildCtx { type: SessionType; stage: number; strength: number; minutes: number; limits: Area[]; canRun: boolean; variant: 'A' | 'B' }

/** Construit le contenu d'une séance en respectant le temps disponible et les zones à ménager. */
export function buildContent(c: BuildCtx): Pick<Session, 'type' | 'title' | 'minutes' | 'run' | 'walk' | 'exercises' | 'warm' | 'cool' | 'goal'> {
  const short = c.minutes < 30
  const warm = short ? 3 : 5, cool = short ? 2 : 5
  let type = c.type
  if ((type === 'course' || type === 'longue') && !c.canRun) type = 'marche'

  if (type === 'course' || type === 'longue') {
    const room = c.minutes - warm - cool
    let [r, w, n] = RUN_STAGES[clampStage(c.stage)]
    if (w === 0) r = Math.min(r, room)
    else { n = Math.max(1, Math.min(n, Math.floor(room / (r + w)))); r = Math.min(r, room) }
    const main = n * (r + w)
    const extra = type === 'longue' ? Math.min(10, Math.max(0, Math.floor(room - main))) : 0
    const label = w ? `${n} × ${fm(r)} course / ${fm(w)} marche` : `${fm(r)} de course continue`
    return { type, title: type === 'longue' ? 'Endurance' : w ? 'Course / marche' : 'Course', warm, cool: cool + extra, run: { run: r, walk: w, reps: n },
      minutes: Math.round(warm + cool + extra + main), goal: `${label}, en aisance : tu dois pouvoir parler.` }
  }
  if (type === 'marche') {
    const walk = Math.min(c.minutes, 60, 20 + c.stage * 2)
    return { type, title: 'Marche rapide', warm: 0, cool: 0, walk, minutes: walk, goal: `${walk} min d’un pas soutenu, respiration active sans être à bout de souffle.` }
  }
  if (type === 'recup') {
    const walk = Math.min(c.minutes, 25)
    return { type, title: 'Récupération active', warm: 0, cool: 0, walk, minutes: walk, goal: `${walk} min de marche tranquille, puis quelques étirements doux sans douleur.` }
  }
  const safe = (id: string) => !exById(id).stress.some(a => c.limits.includes(a))
  const order = [...WORKOUTS[c.variant].filter(safe)]
  if (order.length < 4) for (const e of EXERCISES) if (order.length < 4 && !order.includes(e.id) && safe(e.id)) order.push(e.id)
  const exercises: NonNullable<Session['exercises']> = []
  let sec = 0
  for (const id of order) {
    const ex = exById(id); const { tier, sets, reps } = dose(ex, c.strength)
    const cost = sets * ((ex.unit === 's' ? reps : reps * 3) * (ex.perSide ? 2 : 1) + ex.rest)
    if (exercises.length >= 2 && sec + cost > (c.minutes - warm - cool) * 60) continue
    exercises.push({ id, tier, sets, reps, rest: ex.rest }); sec += cost
  }
  return { type: 'renfo', title: `Renforcement ${c.variant}`, warm, cool, exercises, minutes: Math.round(warm + cool + sec / 60),
    goal: `${exercises.length} exercices sans matériel. Garde 2 répétitions en réserve à chaque série.` }
}
const fm = (m: number) => (m % 1 ? `${Math.floor(m)} min 30` : `${m} min`)

export interface WeekInfo {
  plan: Plan; index: number; start: DateStr; end: DateStr; deload: boolean
  run: number; strength: number; sessions: Session[]
  /** Décision prise en fin de semaine (semaines passées uniquement). */
  verdict?: { delta: number; reason: string; adherence: number }
}

const avg = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null)

/** Décide de l'évolution pour la semaine suivante à partir des données réelles de la semaine. */
export function judgeWeek(d: AppData, start: DateStr, end: DateStr, sessions: Session[], stage: number): NonNullable<WeekInfo['verdict']> {
  const due = sessions.filter(s => !s.suspended)
  const done = due.filter(s => s.status === 'done')
  const adherence = due.length ? done.length / due.length : 0
  const inW = (x: DateStr) => x >= start && x <= end
  const rpe = avg(d.logs.filter(l => l.sessionId && inW(l.date)).map(l => l.rpe))
  const fat = avg([...d.sleeps.filter(s => inW(s.date)).map(s => s.fatigue), ...Object.values(d.days).filter(x => inW(x.date) && x.fatigue).map(x => x.fatigue!)])
  const pain = d.pains.some(p => p.since <= end && (!p.resolvedOn || p.resolvedOn > start))
  const r = (delta: number, reason: string) => ({ delta, reason, adherence })
  if (pain) return r(-1, 'Douleur signalée : on redescend d’un palier par prudence.')
  if (!due.length) return r(0, 'Aucune séance prévue : niveau maintenu.')
  if (!done.length) return r(-1, 'Aucune séance réalisée : reprise un palier plus bas.')
  if (rpe !== null && rpe >= 8.5) return r(-1, 'Effort ressenti très élevé : on allège.')
  if (fat !== null && fat >= 4) return r(0, 'Fatigue élevée sur la semaine : niveau maintenu.')
  if (adherence < 0.6) return r(0, 'Moins de 60 % des séances réalisées : niveau maintenu.')
  if (rpe !== null && rpe > 7) return r(0, 'Séances jugées difficiles : on consolide avant d’augmenter.')
  if (rpe !== null && rpe <= 4 && adherence >= 0.9 && runTotal(stage + 2) <= runTotal(stage) + 3) return r(2, 'Semaine complète et facile : deux petits paliers de course.')
  return r(1, 'Bonne semaine : on monte d’un palier.')
}

/** Programme complet, recalculé depuis les données : aucune progression n'est stockée, donc rien ne peut se désynchroniser. */
export function buildProgram(d: AppData, now: DateStr): WeekInfo[] {
  const out: WeekInfo[] = []
  const done = new Set(d.logs.map(l => l.sessionId).filter(Boolean))
  const plans = [...d.plans].sort((a, b) => a.startDate.localeCompare(b.startDate))
  plans.forEach((plan, pi) => {
    const stop = plans[pi + 1]?.startDate
    let run = plan.startRun, str = plan.startStrength, strengthCount = 0
    for (let w = 0; w < WEEKS; w++) {
      const start = addDays(plan.startDate, w * 7)
      if (stop && start >= stop) break
      const end = addDays(start, 6)
      const deload = w % 4 === 3
      const stage = clampStage(deload ? run - 2 : run), lvl = Math.max(0, deload ? str - 2 : str)
      const sessions: Session[] = []
      const dates = Array.from({ length: 7 }, (_, i) => addDays(start, i))
      const cfgAt = (x: DateStr) => plan.configs.filter(c => c.from <= x).at(-1) ?? plan.configs[0]
      for (const date of dates) {
        if (stop && date >= stop) break
        const cfg = cfgAt(date)
        const slots = dates.filter(x => cfg.days.includes(dow(x)))
        const i = slots.indexOf(date)
        if (i < 0) continue
        const base: SessionType = cfg.days.length === 1 ? (w % 2 ? 'renfo' : 'course') : ((cfg.focus && MUSCLE[cfg.days.length]) || TEMPLATES[cfg.days.length])[i]
        const id = `${plan.id}:${date}`
        const mv = d.moves[id]
        const when = mv?.to ?? date
        const pains = activePains(d, when)
        const limits = [...new Set([...cfg.limits, ...pains.map(p => p.area)])]
        const canRun = cfg.canRun && !pains.some(p => LOWER.includes(p.area) || p.area === 'dos')
        const ctx: BuildCtx = { type: base, stage, strength: lvl, minutes: cfg.minutes, limits, canRun, variant: base === 'renfo' && strengthCount++ % 2 ? 'B' : 'A' }
        const suspended = isSuspended(d, when)
        const status = done.has(id) ? 'done' : mv?.skipped ? 'skipped' : when < now ? 'missed' : 'planned'
        sessions.push({ id, date: when, plannedFor: date, week: w, deload, status, suspended, ctx, ...buildContent(ctx),
          notes: pains.length ? [`Adaptée : douleur signalée (${pains.map(p => AREA_LABEL[p.area].toLowerCase()).join(', ')}).`] : [] })
      }
      const info: WeekInfo = { plan, index: w, start, end, deload, run: stage, strength: lvl, sessions }
      if (end < now) {
        info.verdict = judgeWeek(d, start, end, sessions, run)
        // Une semaine allégée ne fait pas monter : elle sert à récupérer.
        const delta = deload ? Math.min(0, info.verdict.delta) : info.verdict.delta
        if (deload && info.verdict.delta > 0) info.verdict = { ...info.verdict, delta: 0, reason: 'Semaine allégée terminée : récupération faite, la progression reprend.' }
        run = clampStage(run + delta); str = Math.max(0, Math.min(MAX_STRENGTH, str + Math.min(1, delta)))
      } else if (!deload) { run = clampStage(run + 1); str = Math.min(MAX_STRENGTH, str + 1) }
      out.push(info)
    }
  })
  return out
}

export const AREA_LABEL: Record<Area, string> = { genou: 'Genou', cheville: 'Cheville / pied', hanche: 'Hanche', dos: 'Dos', epaule: 'Épaule', poignet: 'Poignet', poitrine: 'Poitrine / malaise' }
export const LEVEL_LABEL: Record<Level, string> = { debutant: 'Débutant', intermediaire: 'Intermédiaire', avance: 'Avancé' }
export const TYPE_LABEL: Record<SessionType, string> = { course: 'Course', longue: 'Endurance', renfo: 'Renforcement', marche: 'Marche', recup: 'Récupération' }

export const allSessions = (weeks: WeekInfo[]) => weeks.flatMap(w => w.sessions)
export const sessionsOn = (weeks: WeekInfo[], date: DateStr) => allSessions(weeks).filter(s => s.date === date && s.status !== 'skipped')
export const currentWeek = (weeks: WeekInfo[], date: DateStr) => weeks.find(w => w.start <= date && date <= w.end) ?? null

/** Marche quotidienne conseillée hors séance : +2 min par semaine, plafonnée. */
export const walkGoal = (d: AppData, date: DateStr) => {
  const start = d.plans[0]?.startDate ?? date
  const base = d.profile?.level === 'debutant' ? 15 : 20
  return Math.min(40, base + 2 * Math.max(0, Math.floor(diffDays(date, start) / 7)))
}

/** Séances manquées de la semaine en cours → jours libres restants, sans accoler deux séances exigeantes ni supprimer le dernier jour de repos. */
export function proposeReorg(weeks: WeekInfo[], now: DateStr): { moves: { session: Session; to: DateStr }[]; drop: Session[] } {
  const w = currentWeek(weeks, now)
  const missed = w ? w.sessions.filter(s => s.status === 'missed' && !s.suspended) : []
  const moves: { session: Session; to: DateStr }[] = [], drop: Session[] = []
  if (!w) return { moves, drop }
  const hard = (t: SessionType) => t === 'course' || t === 'longue'
  const all = allSessions(weeks)
  const at = new Map<DateStr, SessionType>()
  for (const s of all) if (s.status === 'planned' || s.status === 'done') at.set(s.date, s.type)
  for (const s of missed) {
    let free = Array.from({ length: diffDays(w.end, now) + 1 }, (_, i) => addDays(now, i)).filter(x => !at.has(x))
    const busy = Array.from({ length: 7 }, (_, i) => addDays(w.start, i)).filter(x => at.has(x)).length
    free = free.filter(x => !(hard(s.type) && [addDays(x, -1), addDays(x, 1)].some(y => at.has(y) && hard(at.get(y)!))))
    if (free.length && busy < 6) { moves.push({ session: s, to: free[0] }); at.set(free[0], s.type) } else drop.push(s)
  }
  return { moves, drop }
}
