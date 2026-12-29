/** Date civile locale « AAAA-MM-JJ » : jamais convertie, donc insensible aux changements de fuseau. */
export type DateStr = string
/** Heure civile « HH:mm ». */
export type TimeStr = string

export type Level = 'debutant' | 'intermediaire' | 'avance'
export type Goal = 'poids' | 'cardio' | 'muscle' | 'sommeil' | 'hydratation' | 'routine'
export type Area = 'genou' | 'cheville' | 'hanche' | 'dos' | 'epaule' | 'poignet' | 'poitrine'

export interface Profile {
  name: string
  birthYear: number
  sex: '' | 'f' | 'h' | 'autre'
  heightCm: number
  startKg: number
  goalKg: number
  level: Level
  /** Jours de sport, 0 = dimanche … 6 = samedi. */
  days: number[]
  minutes: number
  limits: Area[]
  limitNotes: string
  /** Peut courir sans douleur ni contre-indication. */
  canRun: boolean
  /** Signal d'alerte médical sans feu vert d'un professionnel : pas de course ni d'intensité. */
  medicalHold: boolean
  /** Restriction hydrique prescrite, en ml/jour. */
  fluidLimitMl: number | null
  goals: Goal[]
  createdOn: DateStr
}

export interface Reminders {
  session: { on: boolean; time: TimeStr }
  hydration: { on: boolean; start: TimeStr; end: TimeStr; every: number }
  bedtime: { on: boolean }
  wake: { on: boolean }
  weekly: { on: boolean; time: TimeStr; dow: number }
  monthly: { on: boolean; time: TimeStr }
}

export type Slot = 'matin' | 'midi' | 'gouter' | 'soir'
/** Goûts et allergies ; kcal = objectif choisi à la main. */
export interface FoodPrefs { avoid: string[]; liked: string[]; disliked: string[]; kcal: number | null }

export interface Settings {
  food?: FoodPrefs
  /** Heure de réveil par jour, index 0 = dimanche. */
  wake: TimeStr[]
  prepMin: number
  needOverrideMin: number | null
  hydroGoalMl: number | null
  countOthers: boolean
  stepGoal: number | null
  reminders: Reminders
}

/** Mesures facultatives d'une balance à impédancemétrie : recopiées par l'utilisateur, jamais estimées par l'application. */
export interface BodyComp { fat?: number; muscle?: number; water?: number; visceral?: number; bone?: number; bmr?: number; skeletal?: number; protein?: number; subcut?: number; bodyAge?: number }
export interface Weight extends BodyComp { date: DateStr; kg: number }

export type DrinkKind = 'eau' | 'the-cafe' | 'lait' | 'jus-soda' | 'alcool' | 'autre'
export interface Drink { id: string; date: DateStr; time: TimeStr; kind: DrinkKind; ml: number }

export interface Sleep {
  /** Date du réveil. */
  date: DateStr
  bed: TimeStr
  asleep: TimeStr
  wake: TimeStr
  awakenings: number
  quality: number
  fatigue: number
  /** Durée conseillée au moment de la saisie. */
  targetMin: number
}

export interface Day {
  date: DateStr
  fatigue?: number
  steps?: number
  tempC?: number
  /** Objectif d'eau en vigueur ce jour-là (figé pour l'historique). */
  hydroGoal?: number
  /** Objectif d'eau choisi à la main pour ce seul jour. */
  hydroManual?: number
  hydroDone?: boolean
  sleepDone?: boolean
  habits?: string[]
  /** Recettes choisies à la main, par repas. */
  menu?: Partial<Record<Slot, string>>
  /** Repas validés, avec les valeurs du moment. */
  meals?: Partial<Record<Slot, { id: string; name: string; kcal: number; p: number }>>
}

export type SessionType = 'course' | 'longue' | 'renfo' | 'marche' | 'recup'
export interface ExerciseLog { id: string; tier: number; sets: number[] }
export interface Log {
  id: string
  date: DateStr
  type: SessionType
  /** Séance du programme validée par ce journal. */
  sessionId?: string
  /** Marche quotidienne validée depuis l'accueil. */
  habit?: boolean
  title: string
  minutes: number
  runMin: number
  walkMin: number
  km: number | null
  /** Effort ressenti 1–10. */
  rpe: number
  exercises: ExerciseLog[]
  adapted?: boolean
  notes: string
}

export interface PlanConfig { from: DateStr; days: number[]; minutes: number; limits: Area[]; canRun: boolean; focus?: 'muscle' }
export interface Plan {
  id: string
  startDate: DateStr
  startRun: number
  startStrength: number
  configs: PlanConfig[]
}
export interface Move { id: string; to?: DateStr; skipped?: boolean }
export interface Pain { id: string; area: Area; level: number; since: DateStr; resolvedOn?: DateStr; note: string }
export interface ReportDecision { id: string; appliedOn: DateStr; summary: string }

export interface AppData {
  profile: Profile | null
  settings: Settings
  weights: Weight[]
  drinks: Drink[]
  sleeps: Sleep[]
  days: Record<DateStr, Day>
  logs: Log[]
  plans: Plan[]
  moves: Record<string, Move>
  pains: Pain[]
  decisions: Record<string, ReportDecision>
}

export const DEFAULT_SETTINGS: Settings = {
  wake: ['08:00', '06:30', '06:30', '07:00', '06:30', '06:30', '08:30'],
  prepMin: 20,
  needOverrideMin: null,
  hydroGoalMl: null,
  countOthers: false,
  stepGoal: null,
  reminders: {
    session: { on: true, time: '18:00' },
    hydration: { on: true, start: '08:00', end: '21:00', every: 120 },
    bedtime: { on: true },
    wake: { on: false },
    weekly: { on: true, time: '19:00', dow: 0 },
    monthly: { on: true, time: '19:00' },
  },
}
