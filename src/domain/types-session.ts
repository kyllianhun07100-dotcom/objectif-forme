import type { DateStr, SessionType } from './types'
import type { BuildCtx } from './program'
export type * from './types'

export interface Prescription { id: string; tier: number; sets: number; reps: number; rest: number }
export interface Session {
  id: string
  date: DateStr
  plannedFor: DateStr
  week: number
  deload: boolean
  status: 'planned' | 'done' | 'missed' | 'skipped'
  suspended: boolean
  ctx: BuildCtx
  type: SessionType
  title: string
  goal: string
  minutes: number
  warm: number
  cool: number
  run?: { run: number; walk: number; reps: number }
  walk?: number
  exercises?: Prescription[]
  notes: string[]
}
