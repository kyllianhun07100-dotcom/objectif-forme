import { useEffect, useRef, useState } from 'react'
import { Pause, Play, SkipForward, Dumbbell, Footprints, Timer, Leaf, X, Minus, Plus } from 'lucide-react'
import type { ExerciseLog, SessionType } from '../domain/types'
import { exById } from '../domain/exercises'
import { TYPE_LABEL, type Session } from '../domain/program'
import { Modal, useNow } from './kit'
import { LogForm, type LogDraft } from './forms'
import { C } from './charts'
import { Demo, DemoModal, DemoThumb } from './Demo'

export const TYPE_COLOR: Record<SessionType, string> = { course: C.run, longue: C.run, renfo: '#c6f24e', marche: C.walk, recup: C.walk }
export function TypeIcon({ type, size = 44 }: { type: SessionType; size?: number }) {
  const I = type === 'renfo' ? Dumbbell : type === 'marche' ? Footprints : type === 'recup' ? Leaf : Timer
  return <span className="grid flex-none place-items-center rounded-2xl" style={{ width: size, height: size, background: `${TYPE_COLOR[type]}26`, color: TYPE_COLOR[type] }} title={TYPE_LABEL[type]}><I size={size * .48} aria-hidden /></span>
}

export function SessionDetail({ s }: { s: Session }) {
  const [demo, setDemo] = useState<{ id: string; tier: number } | null>(null)
  if (s.exercises) return <><ol className="grid gap-1">{s.exercises.map(e => { const x = exById(e.id), t = x.tiers[e.tier], open = () => setDemo({ id: e.id, tier: e.tier })
    return <li key={e.id} className="flex items-center gap-3 py-1.5"><DemoThumb id={e.id} tier={e.tier} onClick={open} /><button type="button" className="min-w-0 flex-1 text-left" onClick={open}><span className="font-medium">{t.name}</span><span className="block text-sm text-mute">{x.muscles}</span><span className="block text-sm text-mute">Repos {e.rest} s</span></button><span className="num flex-none text-right text-xl">{e.sets} × {e.reps}{x.unit === 's' ? ' s' : ''}{x.perSide && <span className="block text-sm text-mute">par côté</span>}</span></li> })}</ol>{demo && <DemoModal {...demo} onClose={() => setDemo(null)} />}</>
  const steps = s.run ? [s.warm && ['Échauffement en marchant', `${s.warm} min`], [`${s.run.walk ? 'Course douce / marche' : 'Course continue'}`, s.run.walk ? `${s.run.reps} × (${s.run.run} + ${s.run.walk} min)` : `${s.run.run} min`], s.cool && ['Retour au calme en marchant', `${s.cool} min`]].filter(Boolean) as string[][] : [[s.type === 'recup' ? 'Marche tranquille' : 'Marche rapide', `${s.walk} min`], ...(s.type === 'recup' ? [['Étirements doux', 'si agréable']] : [])]
  return <ul className="divide-y divide-line">{steps.map(([a, b]) => <li key={a} className="flex justify-between gap-3 py-2.5"><span>{a}</span><b className="num text-right text-lg">{b}</b></li>)}</ul>
}

interface Phase { label: string; sec: number; kind: 'run' | 'walk' | 'work' | 'rest'; hint?: string; ex?: number; set?: number }
function phases(s: Session): Phase[] {
  if (s.run) { const { run, walk, reps } = s.run
    return [{ label: 'Échauffement', sec: s.warm * 60, kind: 'walk' as const, hint: 'Marche en accélérant petit à petit' },
      ...Array.from({ length: reps }).flatMap((_, i) => [{ label: 'Cours', sec: run * 60, kind: 'run' as const, hint: walk ? `Bloc ${i + 1} sur ${reps}` : 'Allure où tu peux parler' }, ...(walk ? [{ label: 'Marche', sec: walk * 60, kind: 'walk' as const, hint: `Récupère, bloc ${i + 1} sur ${reps}` }] : [])]),
      { label: 'Retour au calme', sec: s.cool * 60, kind: 'walk' as const, hint: 'Marche et respire lentement' }].filter(p => p.sec > 0) }
  if (s.walk) return [{ label: s.type === 'recup' ? 'Marche tranquille' : 'Marche rapide', sec: s.walk * 60, kind: 'walk' }]
  const out: Phase[] = [{ label: 'Échauffement', sec: s.warm * 60, kind: 'rest', hint: 'Cercles de bras, rotations de hanches, montées de genoux légères' }]
  s.exercises!.forEach((e, i) => { for (let j = 0; j < e.sets; j++) out.push({ label: exById(e.id).tiers[e.tier].name, sec: 0, kind: 'work', ex: i, set: j }, { label: 'Repos', sec: e.rest, kind: 'rest' }) })
  out.pop(); out.push({ label: 'Retour au calme', sec: s.cool * 60, kind: 'rest', hint: 'Respiration lente et étirements doux' })
  return out
}

let ac: AudioContext | null = null
function beep(n = 1) {
  try { ac ??= new AudioContext(); for (let i = 0; i < n; i++) { const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + i * .22; o.frequency.value = 880; g.gain.setValueAtTime(.25, t); g.gain.exponentialRampToValueAtTime(.001, t + .18); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + .2) } } catch { /* son indisponible */ }
  navigator.vibrate?.(Array(n).fill([180, 80]).flat())
}
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`

/** Séance guidée. Le temps est calculé sur l'horloge réelle : il reste juste si l'écran se verrouille. */
export function Player({ session: s, onClose }: { session: Session; onClose: () => void }) {
  const [list] = useState(() => phases(s))
  const [st, set] = useState({ i: 0, started: Date.now() as number | null, acc: 0 })
  const [real, setReal] = useState({ run: 0, walk: 0 })
  const [t0] = useState(Date.now)
  const [sets, setSets] = useState<ExerciseLog[]>(() => s.exercises?.map(e => ({ id: e.id, tier: e.tier, sets: Array(e.sets).fill(0) })) ?? [])
  const [draft, setDraft] = useState<LogDraft | null>(null), [quit, setQuit] = useState(false), [see, setSee] = useState(false)
  const now = useNow(st.started !== null)
  const ph = list[st.i], el = (st.acc + (st.started ? Math.max(0, now - st.started) : 0)) / 1000
  const x = ph.ex !== undefined ? exById(s.exercises![ph.ex].id) : null, presc = ph.ex !== undefined ? s.exercises![ph.ex] : null
  const [reps, setReps] = useState(0)
  useEffect(() => { if (presc) setReps(presc.reps) }, [st.i]) // eslint-disable-line

  const lock = useRef<{ release(): Promise<void> } | null>(null)
  useEffect(() => {
    const ask = async () => { try { if (document.visibilityState === 'visible') lock.current = await navigator.wakeLock.request('screen') } catch { /* non pris en charge */ } }
    void ask(); document.addEventListener('visibilitychange', ask)
    return () => { document.removeEventListener('visibilitychange', ask); void lock.current?.release().catch(() => {}) }
  }, [])

  const finish = (r = real, ss = sets) => { set(v => ({ ...v, started: null }))
    setDraft(s.type === 'renfo' ? { session: s, exercises: ss, minutes: Math.max(1, Math.round((Date.now() - t0) / 60000)) } : { session: s, runMin: r.run / 60, walkMin: r.walk / 60 }) }
  /** Passe à la suite en reportant le temps excédentaire (écran verrouillé, onglet en arrière-plan). */
  const next = (auto: boolean) => {
    let i = st.i, left = el; const r = { ...real }, take = (p: Phase, sec: number) => { if (p.kind === 'run') r.run += sec; else if (p.kind === 'walk') r.walk += sec }
    let ss = sets
    if (ph.kind === 'work') { ss = sets.map((e, k) => k === ph.ex ? { ...e, sets: e.sets.map((v, j) => j === ph.set ? reps : v) } : e); setSets(ss); left = 0; i++ }
    else if (!auto) { take(ph, Math.min(el, ph.sec)); left = 0; i++ }
    else while (i < list.length && list[i].sec > 0 && left >= list[i].sec) { take(list[i], list[i].sec); left -= list[i].sec; i++ }
    setReal(r)
    if (i >= list.length) { beep(3); finish(r, ss); return }
    beep(list[i].kind === 'run' || list[i].kind === 'work' ? 2 : 1)
    set({ i, started: st.started || !auto ? Date.now() - left * 1000 : null, acc: 0 })
  }
  useEffect(() => { if (st.started && ph.sec > 0 && el >= ph.sec) next(true) }, [now]) // eslint-disable-line
  const toggle = () => set(v => v.started ? { ...v, acc: v.acc + Date.now() - v.started, started: null } : { ...v, started: Date.now() })
  const color = ph.kind === 'run' ? C.run : ph.kind === 'work' ? '#c6f24e' : C.walk
  const upNext = list[st.i + 1]
  if (draft) return <LogForm draft={draft} onClose={onClose} />
  const left = Math.max(0, ph.sec - el), pct = ph.sec ? Math.min(1, el / ph.sec) : 0, R = 130, L = 2 * Math.PI * R
  return <div role="dialog" aria-modal="true" aria-label={`Séance guidée : ${s.title}`} className="fixed inset-0 z-40 flex flex-col overflow-y-auto bg-bg" style={{ padding: 'max(16px, env(safe-area-inset-top)) 20px max(24px, env(safe-area-inset-bottom))' }}>
    <div className="flex items-center justify-between"><div><h2>{s.title}</h2><p className="text-sm text-mute">Étape {st.i + 1} sur {list.length}</p></div><button className="icon" aria-label="Quitter la séance" onClick={() => setQuit(true)}><X /></button></div>
    <div className="mt-3 flex gap-0.5" aria-hidden>{list.map((p, i) => <i key={i} className="h-1.5 flex-1 rounded-full" style={{ flexGrow: p.sec || 40, background: i < st.i ? '#c6f24e' : i === st.i ? color : '#2b3035' }} />)}</div>
    <div className="m-auto flex w-full max-w-md flex-col items-center py-6 text-center">
      {ph.kind === 'work' && x && presc ? <>
        <p className="text-mute">Série {ph.set! + 1} sur {presc.sets}{x.perSide ? ', de chaque côté' : ''}</p>
        <div className="mt-2 text-4xl font-num font-bold">{ph.label}</div>
        <div className="mt-3 w-full"><Demo compact id={x.id} tier={presc.tier} /></div>
        <p className="mt-4 text-mute">{x.unit === 's' ? 'Secondes tenues' : 'Répétitions réalisées'}</p>
        <div className="mt-2 flex items-center gap-5"><button className="icon bg-up size-14!" aria-label="Moins" onClick={() => setReps(Math.max(0, reps - 1))}><Minus /></button><span className="num w-32 text-8xl" aria-live="polite">{reps}</span><button className="icon bg-up size-14!" aria-label="Plus" onClick={() => setReps(reps + 1)}><Plus /></button></div>
        {x.unit === 's' && <p className="num mt-4 text-2xl text-mute">Chrono {mmss(el)}</p>}
        <button className="btn btn-p mt-5 w-full text-lg" onClick={() => next(false)}>Série terminée</button>
      </> : <>
        <div className="relative w-full max-w-[300px]"><svg viewBox="0 0 290 290"><g transform="rotate(-90 145 145)" fill="none" strokeWidth="14"><circle cx="145" cy="145" r={R} stroke="#2b3035" /><circle cx="145" cy="145" r={R} stroke={color} strokeLinecap="round" strokeDasharray={`${(1 - pct) * L} ${L}`} /></g></svg>
          <div className="absolute inset-0 grid place-content-center"><div className="font-num text-3xl font-bold">{ph.label}</div><div className="num text-7xl" role="timer">{mmss(Math.ceil(left))}</div></div></div>
        {ph.hint && <p className="mt-4 text-lg">{ph.hint}</p>}{upNext && <p className="mt-1 text-mute">Ensuite : {upNext.label}{upNext.sec ? `, ${mmss(upNext.sec)}` : ''}</p>}
        {ph.kind === 'rest' && upNext?.ex !== undefined && <div className="mt-4 flex items-center gap-3 rounded-2xl bg-card p-2 pr-4 text-left"><DemoThumb id={s.exercises![upNext.ex].id} tier={s.exercises![upNext.ex].tier} onClick={() => setSee(true)} size={90} /><span className="font-medium">Voir le mouvement</span></div>}
        <div className="mt-6 flex gap-3"><button className="btn btn-p min-w-36 text-lg" onClick={toggle}>{st.started ? <><Pause size={20} />Pause</> : <><Play size={20} />Reprendre</>}</button><button className="btn" onClick={() => next(false)}><SkipForward size={20} />Passer</button></div>
      </>}
    </div>
    {see && upNext?.ex !== undefined && <DemoModal id={s.exercises![upNext.ex].id} tier={s.exercises![upNext.ex].tier} onClose={() => setSee(false)} />}
    {quit && <Modal title="Arrêter la séance ?" onClose={() => setQuit(false)}><p className="mb-5 text-mute">Tu peux enregistrer ce que tu as déjà fait, ou quitter sans rien garder.</p><div className="grid gap-2"><button className="btn btn-p" onClick={() => { const r = { ...real }; if (ph.kind === 'run') r.run += el; else if (ph.kind === 'walk') r.walk += el; finish(r) }}>Enregistrer ce qui est fait</button><button className="btn" onClick={onClose}>Quitter sans enregistrer</button></div></Modal>}
  </div>
}
