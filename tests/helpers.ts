import type { AppData, Log, Profile, Sleep } from '../src/domain/types'
import { DEFAULT_SETTINGS } from '../src/domain/types'
import { createPlan } from '../src/domain/program'

export const profile = (p: Partial<Profile> = {}): Profile => ({
  name: 'Test', birthYear: 1990, sex: '', heightCm: 178, startKg: 90, goalKg: 80, level: 'debutant', days: [1, 3, 5], minutes: 40,
  limits: [], limitNotes: '', canRun: true, medicalHold: false, fluidLimitMl: null, goals: ['poids', 'cardio'], createdOn: '2026-01-05', ...p,
})
export const data = (p: Partial<AppData> = {}, prof = profile()): AppData => ({
  profile: prof, settings: structuredClone(DEFAULT_SETTINGS), weights: [], drinks: [], sleeps: [], days: {}, logs: [], plans: [createPlan(prof, '2026-01-05')], moves: {}, pains: [], decisions: {}, ...p,
})
export const log = (p: Partial<Log>): Log => ({ id: Math.random().toString(36), date: '2026-01-05', type: 'course', title: 'x', minutes: 30, runMin: 10, walkMin: 15, km: null, rpe: 6, exercises: [], notes: '', ...p })
export const night = (date: string, p: Partial<Sleep> = {}): Sleep => ({ date, bed: '23:00', asleep: '23:15', wake: '07:15', awakenings: 0, quality: 4, fatigue: 2, targetMin: 480, ...p })
