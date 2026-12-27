import { useState } from 'react'
import { Trash2 } from 'lucide-react'
import type { Area, ExerciseLog, Log, SessionType, Sleep } from '../domain/types'
import { dow, fDur, today } from '../domain/dates'
import { AREA_LABEL, TYPE_LABEL, type Session } from '../domain/program'
import { sleepPlan, sleptMin, validateSleep } from '../domain/sleep'
import { exById } from '../domain/exercises'
import { del, put, putMany, toast, uid } from '../data/store'
import { patchDay, useApp } from './app'
import { Choice, Field, Modal, Note, num, NumInput, Scale } from './kit'

export function SleepForm({ date: initial, onClose }: { date: string; onClose: () => void }) {
  const { d, weeks, today: now } = useApp()
  const [date, setDate] = useState(initial)
  const old = d.sleeps.find(s => s.date === date)
  const plan = sleepPlan(d, weeks, date)
  const make = (o?: Sleep) => o ?? { date, bed: '', asleep: '', wake: d.settings.wake[dow(date)], awakenings: 0, quality: 0, fatigue: 0, targetMin: plan.needMin }
  const [s, set] = useState<Sleep>(() => make(old))
  const [err, setErr] = useState<string | null>(null)
  const ch = (p: Partial<Sleep>) => { set({ ...s, ...p }); setErr(null) }
  const ok = !validateSleep(s)
  const save = () => {
    const e = validateSleep(s) ?? (s.quality ? null : 'Note la qualité ressentie.') ?? (s.fatigue ? null : 'Note ta fatigue au réveil.')
    if (e) return setErr(e)
    put('sleeps', date, { ...s, date, targetMin: old?.targetMin ?? plan.needMin }); toast('Nuit enregistrée'); onClose()
  }
  return <Modal title={old ? 'Modifier la nuit' : 'Renseigner ma nuit'} onClose={onClose}>
    <div className="grid gap-5">
      <Field label="Jour du réveil">{id => <input id={id} type="date" className="inp" max={now} value={date} onChange={e => { const v = e.target.value; if (!v || v > now) return; setDate(v); const o = d.sleeps.find(x => x.date === v); set(o ?? { ...make(undefined), date: v, wake: d.settings.wake[dow(v)] }) }} />}</Field>
      <div className="grid grid-cols-1 gap-3 min-[380px]:grid-cols-3">
        <Field label="Coucher">{id => <input id={id} type="time" className="inp px-2!" value={s.bed} onChange={e => ch({ bed: e.target.value, asleep: s.asleep || e.target.value })} />}</Field>
        <Field label="Endormi vers">{id => <input id={id} type="time" className="inp px-2!" value={s.asleep} onChange={e => ch({ asleep: e.target.value })} />}</Field>
        <Field label="Réveil">{id => <input id={id} type="time" className="inp px-2!" value={s.wake} onChange={e => ch({ wake: e.target.value })} />}</Field>
      </div>
      {ok && <p className="text-mute">Durée estimée d’après tes horaires : <b className="text-ink">{fDur(sleptMin(s))}</b></p>}
      <Field label="Réveils nocturnes">{() => <Choice label="Réveils nocturnes" value={s.awakenings} options={[0, 1, 2, 3, 4, 5].map(v => ({ v, l: v === 5 ? '5+' : String(v) }))} onChange={v => ch({ awakenings: v })} />}</Field>
      <Field label="Qualité ressentie">{() => <Scale label="Qualité ressentie" value={s.quality} onChange={v => ch({ quality: v })} low="très mauvaise" high="excellente" />}</Field>
      <Field label="Fatigue au réveil">{() => <Scale label="Fatigue au réveil" value={s.fatigue} onChange={v => ch({ fatigue: v })} low="en forme" high="épuisé" />}</Field>
      {err && <Note tone="warn">{err}</Note>}
      <div className="flex gap-2">{old && <button className="btn" aria-label="Supprimer cette nuit" onClick={() => { del('sleeps', date, 'Nuit supprimée'); onClose() }}><Trash2 size={18} /></button>}<button className="btn btn-p flex-1" onClick={save}>Enregistrer</button></div>
    </div>
  </Modal>
}

export interface LogDraft { log?: Log; session?: Session; type?: SessionType; date?: string; habit?: boolean; runMin?: number; walkMin?: number; minutes?: number; exercises?: ExerciseLog[] }
const s1 = (n: number | null | undefined) => (n ? String(Math.round(n * 10) / 10).replace('.', ',') : '')

/** Saisie ou validation d'une activité : préremplie depuis la séance ou le chronomètre, toujours corrigeable. */
export function LogForm({ draft, onClose, onSaved }: { draft: LogDraft; onClose: () => void; onSaved?: () => void }) {
  const { log, session } = draft
  const now = today()
  const [type, setType] = useState<SessionType>(log?.type ?? session?.type ?? draft.type ?? 'marche')
  const [date, setDate] = useState(log?.date ?? draft.date ?? (session && session.date < now ? session.date : now))
  const r = session?.run
  const [run, setRun] = useState(s1(log?.runMin ?? draft.runMin ?? (r ? r.run * r.reps : 0)))
  const [walk, setWalk] = useState(s1(log?.walkMin ?? draft.walkMin ?? (session?.walk ?? (r ? r.walk * r.reps + session.warm + session.cool : 0))))
  const [mins, setMins] = useState(s1(log?.minutes ?? draft.minutes ?? session?.minutes))
  const [km, setKm] = useState(s1(log?.km))
  const [rpe, setRpe] = useState<number | null>(log?.rpe ?? (draft.habit ? 3 : null))
  const [notes, setNotes] = useState(log?.notes ?? '')
  const [ex, setEx] = useState<ExerciseLog[]>(log?.exercises ?? draft.exercises ?? session?.exercises?.map(e => ({ id: e.id, tier: e.tier, sets: Array(e.sets).fill(e.reps) })) ?? [])
  const [err, setErr] = useState<string | null>(null)
  const isRun = type === 'course' || type === 'longue', isWalk = type === 'marche' || type === 'recup', fixed = !!session || !!log
  const save = () => {
    const rm = isRun ? num(run) ?? 0 : 0, wm = type === 'renfo' ? 0 : num(walk) ?? 0, m = type === 'renfo' ? num(mins) ?? 0 : rm + wm, k = num(km)
    if (date > now) return setErr('La date ne peut pas être dans le futur.')
    if (m <= 0) return setErr('Indique la durée de l’activité.')
    if (m > 600) return setErr('Durée trop longue : vérifie la saisie.')
    if (k !== null && k > 0 && type !== 'renfo' && k / (m / 60) > 22) return setErr('Cette distance ne correspond pas à la durée : vérifie les kilomètres.')
    if (!rpe) return setErr('Note l’effort ressenti : c’est ce qui règle la suite du programme.')
    const id = log?.id ?? uid()
    const rec: Log = { id, date, type, title: log?.title ?? session?.title ?? (draft.habit ? 'Marche quotidienne' : TYPE_LABEL[type]), minutes: Math.round(m * 10) / 10, runMin: rm, walkMin: wm, km: type === 'renfo' ? null : k || null, rpe, exercises: type === 'renfo' ? ex : [], notes: notes.trim(),
      ...(log?.sessionId || session ? { sessionId: log?.sessionId ?? session!.id } : {}), ...(log?.habit || draft.habit ? { habit: true } : {}), ...(log?.adapted || session?.notes.some(n => /allégée|récupération/.test(n)) ? { adapted: true } : {}) }
    put('logs', id, rec)
    if (date === now) patchDay(now, {})
    toast(log ? 'Activité modifiée' : 'Activité enregistrée'); onSaved?.(); onClose()
  }
  return <Modal title={log ? 'Modifier l’activité' : session ? `Valider : ${session.title}` : draft.habit ? 'Valider ma marche' : 'Ajouter une activité'} onClose={onClose}>
    <div className="grid gap-5">
      {!fixed && !draft.habit && <Choice label="Type d’activité" value={type} onChange={setType} options={(['marche', 'course', 'renfo'] as const).map(v => ({ v, l: TYPE_LABEL[v] }))} />}
      <Field label="Date">{id => <input id={id} type="date" className="inp" max={now} value={date} onChange={e => e.target.value && setDate(e.target.value)} />}</Field>
      {type === 'renfo' ? <Field label="Durée">{id => <NumInput id={id} value={mins} onChange={setMins} unit="min" />}</Field> : <div className="grid grid-cols-2 gap-3">
        {isRun && <Field label="Course">{id => <NumInput id={id} value={run} onChange={setRun} unit="min" />}</Field>}
        <Field label="Marche">{id => <NumInput id={id} value={walk} onChange={setWalk} unit="min" />}</Field>
        <Field label="Distance" hint={isWalk || isRun ? 'Facultatif' : undefined}>{id => <NumInput id={id} value={km} onChange={setKm} unit="km" />}</Field>
      </div>}
      {type === 'renfo' && ex.length > 0 && <div className="grid gap-3"><h3>Séries réalisées</h3>{ex.map((e, i) => { const x = exById(e.id); return <div key={e.id}><div className="mb-1 text-sm text-mute">{x.tiers[e.tier].name} ({x.unit === 's' ? 'secondes' : 'répétitions'})</div><div className="grid grid-cols-4 gap-2">{e.sets.map((v, j) => <NumInput key={j} label={`${x.label}, série ${j + 1}`} value={v ? String(v) : ''} placeholder="0" onChange={t => setEx(ex.map((y, k) => k === i ? { ...y, sets: y.sets.map((z, l) => l === j ? Math.min(999, Math.round(num(t) ?? 0)) : z) } : y))} />)}</div></div> })}</div>}
      {!draft.habit && <Field label="Effort ressenti">{() => <Scale label="Effort ressenti" max={10} value={rpe} onChange={setRpe} low="très facile" high="maximal" />}</Field>}
      <Field label="Notes" hint="Facultatif">{id => <textarea id={id} className="inp" rows={2} maxLength={500} value={notes} onChange={e => setNotes(e.target.value)} />}</Field>
      {err && <Note tone="warn">{err}</Note>}
      <div className="flex gap-2">{log && <button className="btn" aria-label="Supprimer cette activité" onClick={() => { del('logs', log.id, 'Activité supprimée'); onClose() }}><Trash2 size={18} /></button>}<button className="btn btn-p flex-1" onClick={save}>{log ? 'Enregistrer' : 'Valider'}</button></div>
    </div>
  </Modal>
}

export function PainForm({ onClose }: { onClose: () => void }) {
  const { d, today: now } = useApp()
  const [area, setArea] = useState<Area | null>(null), [level, setLevel] = useState<number | null>(null), [note, setNote] = useState('')
  const chest = area === 'poitrine'
  return <Modal title="Signaler une douleur" onClose={onClose}><div className="grid gap-5">
    <Field label="Zone">{() => <Choice label="Zone" value={area} onChange={setArea} options={(Object.keys(AREA_LABEL) as Area[]).map(v => ({ v, l: AREA_LABEL[v] }))} />}</Field>
    {chest ? <Note tone="warn">Douleur dans la poitrine, malaise ou essoufflement anormal : arrête tout effort et appelle le <b>15</b> ou le <b>112</b>. Le programme sera suspendu.</Note>
      : <Field label="Intensité" hint="À partir de 7, toutes les séances sont suspendues.">{() => <Scale label="Intensité" max={10} value={level} onChange={setLevel} low="gêne" high="insupportable" />}</Field>}
    <Field label="Précisions" hint="Facultatif">{id => <input id={id} className="inp" maxLength={200} value={note} onChange={e => setNote(e.target.value)} />}</Field>
    <button className="btn btn-p" disabled={!area || (!chest && !level)} onClick={() => {
      const same = d.pains.filter(p => p.area === area && !p.resolvedOn), id = uid()
      putMany([...same.map(p => ({ col: 'pains' as const, id: p.id, data: { ...p, resolvedOn: now } })), { col: 'pains', id, data: { id, area, level: chest ? 10 : level, since: now, note: note.trim() } }])
      toast('Programme adapté'); onClose()
    }}>Adapter mon programme</button>
  </div></Modal>
}

export const defaultHabitDraft = (min: number): LogDraft => ({ type: 'marche', habit: true, walkMin: min })
