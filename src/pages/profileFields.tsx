import type { Area, Goal, Level, Profile } from '../domain/types'
import { DOW_LONG, DOW_ORDER, DOW_SHORT, today } from '../domain/dates'
import { AREA_LABEL, LEVEL_LABEL } from '../domain/program'
import { bmi, minHealthyKg } from '../domain/stats'
import { Choice, Field, Note, num, NumInput, Switch } from '../ui/kit'

export interface Draft { name: string; age: string; sex: Profile['sex']; height: string; kg: string; goalKg: string; level: Level; days: number[]; minutes: number; limits: Area[]; limitNotes: string; canRun: boolean; medicalHold: boolean; fluidOn: boolean; fluid: string; goals: Goal[] }
export const emptyDraft: Draft = { name: '', age: '', sex: '', height: '', kg: '', goalKg: '', level: 'debutant', days: [1, 3, 5], minutes: 40, limits: [], limitNotes: '', canRun: true, medicalHold: false, fluidOn: false, fluid: '', goals: [] }
const s = (n: number) => String(n).replace('.', ',')
export const fromProfile = (p: Profile): Draft => ({ ...p, age: String(Number(today().slice(0, 4)) - p.birthYear), height: s(p.heightCm), kg: s(p.startKg), goalKg: s(p.goalKg), fluidOn: !!p.fluidLimitMl, fluid: p.fluidLimitMl ? s(p.fluidLimitMl / 1000) : '' })

export type Errors = Partial<Record<keyof Draft, string>>
export function validate(d: Draft): Errors {
  const e: Errors = {}, a = num(d.age), h = num(d.height), k = num(d.kg), g = num(d.goalKg), f = num(d.fluid)
  if (a === null || a < 16 || a > 95 || a % 1) e.age = 'Âge entre 16 et 95 ans.'
  if (h === null || h < 120 || h > 230) e.height = 'Taille entre 120 et 230 cm.'
  if (k === null || k < 35 || k > 300) e.kg = 'Poids entre 35 et 300 kg.'
  if (g === null || g < 35 || g > 300) e.goalKg = 'Poids entre 35 et 300 kg.'
  else if (h && g < minHealthyKg(h) && g < (k ?? 0)) e.goalKg = `Trop bas pour ta taille : vise au moins ${minHealthyKg(h)} kg, ou parles-en à un médecin.`
  else if (a !== null && a < 18 && k && g < k) e.goalKg = 'Avant 18 ans, une perte de poids se décide avec un médecin. Indique ton poids actuel.'
  if (!d.days.length) e.days = 'Choisis au moins un jour.'
  if (!d.goals.length) e.goals = 'Choisis au moins un objectif.'
  if (d.fluidOn && (f === null || f < 0.5 || f > 4)) e.fluid = 'Indique la limite prescrite, entre 0,5 et 4 L.'
  return e
}
export const toProfile = (d: Draft, base: Pick<Profile, 'createdOn' | 'startKg'> | null): Profile => ({
  name: d.name.trim(), birthYear: Number(today().slice(0, 4)) - num(d.age)!, sex: d.sex, heightCm: num(d.height)!, startKg: base?.startKg ?? num(d.kg)!, goalKg: num(d.goalKg)!, level: d.level, days: d.days, minutes: d.minutes,
  limits: d.limits, limitNotes: d.limitNotes.trim(), canRun: d.canRun, medicalHold: d.medicalHold, fluidLimitMl: d.fluidOn ? Math.round(num(d.fluid)! * 1000) : null, goals: d.goals, createdOn: base?.createdOn ?? today(),
})

interface P { d: Draft; set: (p: Partial<Draft>) => void; e: Errors }
const flip = <T,>(a: T[], v: T) => (a.includes(v) ? a.filter(x => x !== v) : [...a, v])

export const Identity = ({ d, set, e, weight }: P & { weight: boolean }) => { const h = num(d.height), k = num(d.kg); return <div className="grid gap-5">
  <Field label="Prénom" hint="Facultatif">{id => <input id={id} className="inp" maxLength={40} autoComplete="given-name" value={d.name} onChange={x => set({ name: x.target.value })} />}</Field>
  <div className="grid grid-cols-2 gap-4"><Field label="Âge" error={e.age}>{id => <NumInput id={id} value={d.age} onChange={age => set({ age })} unit="ans" invalid={!!e.age} />}</Field><Field label="Taille" error={e.height}>{id => <NumInput id={id} value={d.height} onChange={height => set({ height })} unit="cm" invalid={!!e.height} />}</Field>
    {weight && <Field label="Poids actuel" error={e.kg}>{id => <NumInput id={id} value={d.kg} onChange={kg => set({ kg })} unit="kg" invalid={!!e.kg} />}</Field>}<Field label="Poids objectif" error={e.goalKg}>{id => <NumInput id={id} value={d.goalKg} onChange={goalKg => set({ goalKg })} unit="kg" invalid={!!e.goalKg} />}</Field></div>
  {weight && h && k && !e.height && !e.kg ? <p className="text-sm text-mute">IMC indicatif : {bmi(k, h).toLocaleString('fr-FR', { maximumFractionDigits: 1 })}. Il ne distingue pas muscle et graisse.</p> : null}
  <Field label="Sexe" hint="Facultatif">{() => <Choice label="Sexe" value={d.sex} onChange={v => set({ sex: d.sex === v ? '' : v })} options={[{ v: 'f', l: 'Femme' }, { v: 'h', l: 'Homme' }, { v: 'autre', l: 'Autre' }]} />}</Field>
</div> }

export const Rhythm = ({ d, set, e }: P) => <div className="grid gap-6">
  <Field label="Niveau sportif">{() => <Choice label="Niveau sportif" value={d.level} onChange={level => set({ level })} options={(['debutant', 'intermediaire', 'avance'] as const).map(v => ({ v, l: LEVEL_LABEL[v] }))} />}</Field>
  <p className="-mt-3 text-sm text-mute">{{ debutant: 'Tu reprends ou commences : départ avec 1 min de course en alternance.', intermediaire: 'Tu cours déjà 4 min d’affilée sans difficulté.', avance: 'Tu cours déjà 30 min sans t’arrêter.' }[d.level]}</p>
  <Field label={`Jours disponibles (${d.days.length} par semaine)`} error={e.days} hint={d.days.length > 5 ? 'Le programme garde des journées de récupération active.' : undefined}>{() => <Choice multi label="Jours disponibles" value={d.days} onChange={v => set({ days: flip(d.days, v) })} options={DOW_ORDER.map(v => ({ v, l: DOW_SHORT[v] }))} />}</Field>
  <Field label="Temps par séance">{() => <Choice label="Temps par séance" value={d.minutes} onChange={minutes => set({ minutes })} options={[...new Set([20, 30, 40, 50, 60, 75, 90, d.minutes])].sort((a, b) => a - b).map(v => ({ v, l: `${v} min` }))} />}</Field>
  <Field label="Objectifs prioritaires" error={e.goals}>{() => <Choice multi label="Objectifs" value={d.goals} onChange={v => set({ goals: flip(d.goals, v) })} options={[{ v: 'poids', l: 'Perdre du poids' }, { v: 'cardio', l: 'Cardio et course' }, { v: 'muscle', l: 'Renforcement' }, { v: 'sommeil', l: 'Mieux dormir' }, { v: 'hydratation', l: 'Mieux m’hydrater' }, { v: 'routine', l: 'Tenir une routine' }]} />}</Field>
</div>

export const Health = ({ d, set, e }: P) => <div className="grid gap-5">
  <Field label="Zones fragiles ou blessures" hint="Les exercices qui les sollicitent seront retirés.">{() => <Choice multi label="Zones fragiles" value={d.limits} onChange={v => set({ limits: flip(d.limits, v) })} options={(Object.keys(AREA_LABEL) as Area[]).filter(a => a !== 'poitrine').map(v => ({ v, l: AREA_LABEL[v] }))} />}</Field>
  <Field label="Précisions" hint="Facultatif">{id => <textarea id={id} className="inp" rows={2} maxLength={300} value={d.limitNotes} onChange={x => set({ limitNotes: x.target.value })} />}</Field>
  <Switch on={d.canRun} onChange={canRun => set({ canRun })} label="Je peux courir sans douleur" sub="Sinon, la course est remplacée par de la marche rapide." />
  <Switch on={d.medicalHold} onChange={medicalHold => set({ medicalHold })} label="J’ai un antécédent à faire vérifier" sub="Problème cardiaque, douleur à l’effort, malaises, grossesse, traitement… sans feu vert médical à ce jour." />
  {d.medicalHold && <Note tone="warn">Le programme se limite à la marche et au renforcement doux. Désactive ce réglage après l’accord de ton médecin.</Note>}
  <Switch on={d.fluidOn} onChange={fluidOn => set({ fluidOn })} label="Mon médecin limite mes boissons" sub="Insuffisance cardiaque ou rénale, par exemple." />
  {d.fluidOn && <Field label="Limite prescrite par jour" error={e.fluid}>{id => <NumInput id={id} value={d.fluid} onChange={fluid => set({ fluid })} unit="L" invalid={!!e.fluid} />}</Field>}
</div>

export const WakeTimes = ({ wake, onChange }: { wake: string[]; onChange: (w: string[]) => void }) => <div className="grid gap-2">
  {DOW_ORDER.map(k => <label key={k} className="flex items-center justify-between gap-3"><span>{DOW_LONG[k]}</span><input type="time" className="inp w-32!" value={wake[k]} onChange={e => e.target.value && onChange(wake.map((w, i) => (i === k ? e.target.value : w)))} /></label>)}
</div>
