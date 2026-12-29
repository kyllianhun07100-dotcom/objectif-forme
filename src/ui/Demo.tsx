import { useEffect, useRef, useState } from 'react'
import { Pause, Play, Volume2, VolumeX } from 'lucide-react'
import { exById } from '../domain/exercises'
import { AVOID, duration, frameStart, MOTIONS, poseAt } from '../domain/motion'
import { Figure } from './Figure'
import { Choice, Modal } from './kit'

const speech = () => (typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null)
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/** Démonstration d'un exercice : lecture en boucle, étapes, ralenti et explication vocale. */
export function Demo({ id, tier, compact }: { id: string; tier: number; compact?: boolean }) {
  const m = MOTIONS[id][tier], ex = exById(id), total = duration(m)
  const [t, setT] = useState(() => still() ? m.frames[0].move : 0), [on, setOn] = useState(() => !still()), [slow, setSlow] = useState(false), [talk, setTalk] = useState(false)
  const last = useRef(0)
  useEffect(() => { setT(0) }, [id, tier])
  useEffect(() => {
    if (!on) return
    let raf = 0; last.current = performance.now()
    const f = (now: number) => { const dt = Math.min(.1, Math.max(0, now - last.current) / 1000); last.current = now; setT(x => (x + dt * (slow ? .5 : 1)) % total); raf = requestAnimationFrame(f) }
    raf = requestAnimationFrame(f); return () => cancelAnimationFrame(raf)
  }, [on, slow, total])
  useEffect(() => () => speech()?.cancel(), [id, tier])
  const say = () => {
    const s = speech(); if (!s) return
    s.cancel(); if (talk) return setTalk(false)
    const u = new SpeechSynthesisUtterance(`${ex.tiers[tier].name}. ${ex.tiers[tier].how} À éviter : ${AVOID[id]}`)
    u.lang = 'fr-FR'; u.rate = .95; const v = s.getVoices().find(x => x.lang.replace('_', '-').startsWith('fr')); if (v) u.voice = v
    u.onend = u.onerror = () => setTalk(false); setTalk(true); s.speak(u)
  }
  const i = poseAt(m, t).i, f = m.frames[i], steps = m.frames.map((x, k) => ({ x, k })).filter(({ x, k }) => m.frames.findIndex(y => y.c === x.c) === k)
  return <div className="text-left">
    <div className="relative overflow-hidden rounded-2xl bg-[#0f1214]" role="img" aria-label={`Démonstration : ${ex.tiers[tier].name}`}><div className={compact ? 'mx-auto max-w-[250px]' : ''}><Figure m={m} time={t} crop /></div>
      <p className={`px-3 pb-2.5 text-center font-semibold ${f.bad ? 'text-bad' : ''}`}>{f.c}</p>
      <div className="h-1 bg-line"><div className="h-full bg-accent" style={{ width: `${(t / total) * 100}%` }} /></div></div>
    <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
      <button type="button" className="btn px-4!" onClick={() => setOn(!on)}>{on ? <><Pause size={17} />Pause</> : <><Play size={17} />Lecture</>}</button>
      <button type="button" className="chip" aria-pressed={slow} onClick={() => setSlow(!slow)}>Ralenti</button>
      {speech() && <button type="button" className="btn px-4!" onClick={say}>{talk ? <><VolumeX size={17} />Arrêter</> : <><Volume2 size={17} />Écouter</>}</button>}
    </div>
    {!compact && <p className="mt-3 flex items-center justify-center gap-2 text-sm text-mute"><i className="size-2.5 rounded-full bg-[#ff7433]" />Muscles qui travaillent</p>}
    {!compact && <><ol className="mt-4 grid gap-1">{steps.map(({ x, k }, j) => <li key={k}><button type="button" onClick={() => { setOn(false); setT(frameStart(m, k) + x.move + Math.min(.01, x.hold / 2)) }} className={`flex min-h-11 w-full items-center gap-3 rounded-xl px-2 text-left hover:bg-up ${f.c === x.c ? 'bg-up' : ''}`}><span className={`num grid size-7 flex-none place-items-center rounded-full ${x.bad ? 'bg-bad text-on' : f.c === x.c ? 'bg-accent text-on' : 'bg-line'}`}>{j + 1}</span>{x.c}</button></li>)}</ol>
      <p className="mt-3 text-mute">{ex.tiers[tier].how}</p>{!steps.some(s => s.x.bad) && <p className="mt-2"><b className="text-bad">À éviter : </b>{AVOID[id]}</p>}</>}
  </div>
}

/** Fiche complète avec les trois variantes. */
export function DemoModal({ id, tier: first = 0, onClose }: { id: string; tier?: number; onClose: () => void }) {
  const [tier, setTier] = useState(first), ex = exById(id)
  return <Modal title={ex.label} onClose={onClose}><div className="mb-3"><Choice label="Variante" value={tier} onChange={setTier} options={['Facile', 'Moyen', 'Avancé'].map((l, v) => ({ v, l }))} /></div>
    <p className="mb-2 font-semibold">{ex.tiers[tier].name}<span className="block text-sm font-normal text-mute">{ex.muscles}</span></p><Demo id={id} tier={tier} /></Modal>
}
/** Image fixe de la position clé. */
export function Still({ id, tier = 0 }: { id: string; tier?: number }) {
  const m = MOTIONS[id][tier], k = id === 'fentes' && tier === 2 ? 2 : m.frames[1].bad ? 0 : 1
  return <Figure m={m} time={frameStart(m, k) + m.frames[k].move} />
}
export const DemoThumb = ({ id, tier, onClick, size = 76 }: { id: string; tier: number; onClick: () => void; size?: number }) => (
  <button type="button" onClick={onClick} aria-label={`Voir la démonstration : ${exById(id).tiers[tier].name}`} className="relative flex-none overflow-hidden rounded-xl bg-[#0f1214] hover:opacity-85" style={{ width: size }}><Still id={id} tier={tier} /><span className="absolute bottom-1 right-1 grid size-5 place-items-center rounded-full bg-accent text-on"><Play size={11} fill="currentColor" /></span></button>
)
