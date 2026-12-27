import { useState } from 'react'
import { DEFAULT_SETTINGS } from '../domain/types'
import { today } from '../domain/dates'
import { createPlan } from '../domain/program'
import { putMany, toast, useStore } from '../data/store'
import { cloudEnabled } from '../data/remote'
import { Card } from '../ui/kit'
import { emptyDraft, Health, Identity, Rhythm, toProfile, validate, WakeTimes, type Draft } from './profileFields'
import { Account } from './Account'
import { ImportButton } from '../ui/ImportButton'

const STEPS: { t: string; s: string; keys: (keyof Draft)[] }[] = [
  { t: 'Parle-moi de toi', s: 'Ces informations calculent tes repères. Tu pourras tout modifier ensuite.', keys: ['age', 'height', 'kg', 'goalKg'] },
  { t: 'Ton rythme', s: 'Le programme part de ton niveau réel, pas de ton objectif.', keys: ['days', 'goals'] },
  { t: 'Ta santé d’abord', s: 'Sert uniquement à écarter ce qui pourrait te blesser.', keys: ['fluid'] },
  { t: 'Tes réveils', s: 'L’heure de coucher conseillée en découle, jour par jour.', keys: [] },
]
export function Onboarding() {
  const [step, setStep] = useState(0), [d, setD] = useState(emptyDraft), [wake, setWake] = useState(DEFAULT_SETTINGS.wake), [tried, setTried] = useState(false), [login, setLogin] = useState(false)
  const all = validate(d), cur = STEPS[step], errs = tried ? Object.fromEntries(cur.keys.filter(k => all[k]).map(k => [k, all[k]])) : {}
  const set = (p: Partial<Draft>) => setD(x => ({ ...x, ...p }))
  const next = () => {
    if (cur.keys.some(k => all[k])) return setTried(true)
    setTried(false)
    if (step < 3) { setStep(step + 1); scrollTo(0, 0); return }
    const p = toProfile(d, null), now = today(), plan = createPlan(p, now)
    putMany([{ col: 'profile', id: 'me', data: p }, { col: 'settings', id: 'me', data: { ...useStore.getState().data.settings, wake } }, { col: 'plans', id: plan.id, data: plan }, { col: 'weights', id: now, data: { date: now, kg: p.startKg } }])
    toast('Ton programme de 12 semaines est prêt')
  }
  if (login) return <main className="mx-auto max-w-md px-4 py-10"><Account /><button className="btn btn-g mt-4" onClick={() => setLogin(false)}>Revenir au questionnaire</button></main>
  return <main className="mx-auto max-w-xl px-4 pb-16" style={{ paddingTop: 'max(28px, env(safe-area-inset-top))' }}>
    <div className="mb-8 flex items-center justify-between"><span className="font-num text-2xl font-bold">Objectif <span className="text-accent">Forme</span></span>{cloudEnabled && step === 0 && <button className="btn" onClick={() => setLogin(true)}>J’ai un compte</button>}</div>
    <div className="mb-6 flex gap-1.5" role="progressbar" aria-valuenow={step + 1} aria-valuemin={1} aria-valuemax={4} aria-label="Étapes du questionnaire">{STEPS.map((x, i) => <i key={x.t} className={`h-1.5 flex-1 rounded-full ${i <= step ? 'bg-accent' : 'bg-line'}`} />)}</div>
    <div key={step} className="rise"><h1>{cur.t}</h1><p className="mb-6 mt-2 text-mute">{cur.s}</p>
      <Card>{step === 0 ? <Identity d={d} set={set} e={errs} weight /> : step === 1 ? <Rhythm d={d} set={set} e={errs} /> : step === 2 ? <Health d={d} set={set} e={errs} /> : <WakeTimes wake={wake} onChange={setWake} />}</Card>
    </div>
    <div className="mt-6 flex gap-3">{step > 0 && <button className="btn" onClick={() => { setStep(step - 1); setTried(false) }}>Retour</button>}<button className="btn btn-p flex-1 text-lg" onClick={next}>{step < 3 ? 'Continuer' : 'Créer mon programme'}</button></div>
    {step === 0 && <div className="mt-3"><ImportButton label="Restaurer une sauvegarde" /></div>}
    <p className="mt-6 text-sm text-mute">Les conseils sont des repères généraux et ne remplacent pas un avis médical. Demande l’avis d’un médecin avant une reprise après une longue pause.</p>
  </main>
}
