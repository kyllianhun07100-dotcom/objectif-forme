import { useEffect, useState } from 'react'
import { CalendarPlus, Download } from 'lucide-react'
import type { Reminders } from '../domain/types'
import { DOW_LONG, DOW_ORDER, today as now } from '../domain/dates'
import { configOf } from '../domain/program'
import { applyConfig } from '../domain/report'
import { buildIcs } from '../domain/reminders'
import { put, putMany, toast, useStore, wipeLocal } from '../data/store'
import { cloudEnabled } from '../data/remote'
import { useApp } from '../ui/app'
import { Card, Choice, Confirm, Field, Note, num, NumInput, Page, Switch } from '../ui/kit'
import { canNotify, notify, permission } from '../ui/notify'
import { saveFile } from '../ui/files'
import { ImportButton } from '../ui/ImportButton'
import { Account } from './Account'
import { fromProfile, Health, Identity, Rhythm, toProfile, validate, type Draft } from './profileFields'

interface InstallEvent extends Event { prompt(): Promise<void> }
let installEvt: InstallEvent | null = null
if (typeof window !== 'undefined') window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e as InstallEvent })

export function ProfilePage() {
  const { d, today, weeks } = useApp(), p = d.profile!
  const [f, setF] = useState<Draft>(() => fromProfile(p)), [tried, setTried] = useState(false), [wipe, setWipe] = useState(false), [perm, setPerm] = useState(permission), [canInstall, setCI] = useState(!!installEvt)
  const e = validate(f), errs = tried ? e : {}
  useEffect(() => { const x = () => setTimeout(() => setCI(!!installEvt)); addEventListener('beforeinstallprompt', x); return () => removeEventListener('beforeinstallprompt', x) }, [])
  const set = (x: Partial<Draft>) => setF(y => ({ ...y, ...x }))
  const dirty = JSON.stringify(f) !== JSON.stringify(fromProfile(p))
  const save = () => {
    if (Object.keys(e).length) { setTried(true); return toast('Certains champs sont à corriger', 'err') }
    const np = toProfile(f, p), a = configOf(np, today), b = configOf(p, today), items: Parameters<typeof putMany>[0] = [{ col: 'profile', id: 'me', data: np }]
    const changed = JSON.stringify(a) !== JSON.stringify(b)
    if (changed) { const plan = applyConfig(d, weeks, np, today); items.push({ col: 'plans', id: plan.id, data: plan }) }
    putMany(items); setTried(false); setF(fromProfile(np)); toast(changed ? 'Profil enregistré, programme ajusté dès aujourd’hui' : 'Profil enregistré')
  }
  const rem = d.settings.reminders, setRem = (x: Partial<Reminders>) => put('settings', 'me', { ...d.settings, reminders: { ...rem, ...x } })
  const time = (v: string, on: (t: string) => void, label: string) => <input type="time" aria-label={label} className="inp w-30!" value={v} onChange={x => x.target.value && on(x.target.value)} />
  const exp = (fn: () => Promise<void>, ok: string) => fn().then(() => toast(ok)).catch(x => toast((x as Error).message, 'err'))
  const ios = /iPhone|iPad/.test(navigator.userAgent)
  return <Page title="Profil et paramètres" action={dirty && <button className="btn btn-p" onClick={save}>Enregistrer les modifications</button>}>
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <Card title="Moi"><Identity d={f} set={set} e={errs} weight={false} /></Card><Card title="Mon rythme"><Rhythm d={f} set={set} e={errs} /><p className="mt-4 text-sm text-mute">Un changement de jours ou de durée ajuste les séances à venir sans toucher à ton historique.</p></Card>
      <Card title="Ma santé"><Health d={f} set={set} e={errs} /></Card>
      {dirty && <div className="lg:col-span-2"><button className="btn btn-p w-full" onClick={save}>Enregistrer les modifications</button></div>}
      <Card title="Rappels"><div className="grid gap-3">
        {canNotify() ? perm !== 'granted' && <Note>{perm === 'denied' ? 'Les notifications sont bloquées : autorise-les dans les réglages de ton navigateur.' : <><p>Autorise les notifications pour recevoir tes rappels.</p><button className="btn btn-p mt-2" onClick={() => void Notification.requestPermission().then(x => { setPerm(x); if (x === 'granted') void notify('Rappels activés', 'Tu recevras tes rappels ici.', 'profil', 'test') })}>Autoriser</button></>}</Note> : <Note>{__SINGLE__ ? 'Ici, les rappels s’affichent dans la page quand elle est ouverte.' : 'Ce navigateur ne gère pas les notifications. Sur iPhone, installe d’abord l’application sur l’écran d’accueil.'} L’agenda ci-dessous sonne dans tous les cas.</Note>}
        <Switch on={rem.session.on} onChange={on => setRem({ session: { ...rem.session, on } })} label="Séance du jour" />{rem.session.on && time(rem.session.time, t => setRem({ session: { ...rem.session, time: t } }), 'Heure du rappel de séance')}
        <Switch on={rem.hydration.on} onChange={on => setRem({ hydration: { ...rem.hydration, on } })} label="Boire de l’eau" sub="Jamais pendant ton sommeil, et plus rien une fois l’objectif atteint." />{rem.hydration.on && <><div className="flex flex-wrap items-center gap-2">De {time(rem.hydration.start, t => setRem({ hydration: { ...rem.hydration, start: t } }), 'Début')} à {time(rem.hydration.end, t => setRem({ hydration: { ...rem.hydration, end: t } }), 'Fin')}</div><Choice label="Fréquence" value={rem.hydration.every} onChange={every => setRem({ hydration: { ...rem.hydration, every } })} options={[60, 90, 120, 180].map(v => ({ v, l: { 60: '1 h', 90: '1 h 30', 120: '2 h', 180: '3 h' }[v]! }))} /></>}
        <Switch on={rem.bedtime.on} onChange={on => setRem({ bedtime: { on } })} label="Préparation au coucher" sub="À l’heure calculée chaque soir." /><Switch on={rem.wake.on} onChange={on => setRem({ wake: { on } })} label="Réveil" sub="Ne remplace pas ton réveille-matin." />
        <Switch on={rem.weekly.on} onChange={on => setRem({ weekly: { ...rem.weekly, on } })} label="Bilan hebdomadaire" />{rem.weekly.on && <div className="flex gap-2"><select aria-label="Jour du bilan" className="inp w-auto!" value={rem.weekly.dow} onChange={x => setRem({ weekly: { ...rem.weekly, dow: Number(x.target.value) } })}>{DOW_ORDER.map(k => <option key={k} value={k}>{DOW_LONG[k]}</option>)}</select>{time(rem.weekly.time, t => setRem({ weekly: { ...rem.weekly, time: t } }), 'Heure du bilan hebdomadaire')}</div>}
        <Switch on={rem.monthly.on} onChange={on => setRem({ monthly: { ...rem.monthly, on } })} label="Bilan mensuel" sub="Le 1er du mois." />{rem.monthly.on && time(rem.monthly.time, t => setRem({ monthly: { ...rem.monthly, time: t } }), 'Heure du bilan mensuel')}
        <div className="border-t border-line pt-4"><p className="font-medium">Être prévenu même application fermée</p><p className="mb-3 text-sm text-mute">Ajoute tes séances et rappels à l’agenda de ton téléphone : ses alarmes sonnent toujours. À réimporter si tu changes tes horaires.</p><button className="btn" onClick={() => void exp(() => saveFile('objectif-forme.ics', 'text/calendar', buildIcs(d, weeks, today)), 'Agenda prêt : ouvre le fichier pour l’ajouter')}><CalendarPlus size={18} />Exporter vers l’agenda</button></div></div></Card>
      <div className="grid gap-4"><Account />
        <Card title="Objectif de pas"><Steps /></Card>
        <Card title="Mes données"><p className="mb-3 text-mute">{Object.values(useStore.getState().recs).filter(x => !x.del).length} enregistrements. Tes données ne sont partagées avec personne.</p><div className="flex flex-wrap gap-2"><button className="btn" onClick={() => void exp(() => saveFile(`objectif-forme-${now()}.json`, 'application/json', JSON.stringify({ app: 'objectif-forme', version: 1, records: Object.values(useStore.getState().recs) })), 'Sauvegarde exportée')}><Download size={18} />Exporter</button><ImportButton label="Importer" />{!cloudEnabled && !__SINGLE__ && <button className="btn btn-g text-bad!" onClick={() => setWipe(true)}>Tout effacer</button>}</div></Card>
        {!__SINGLE__ && !matchMedia('(display-mode: standalone)').matches && <Card title="Installer l’application">{canInstall ? <button className="btn btn-p" onClick={() => { void installEvt?.prompt(); installEvt = null; setCI(false) }}>Installer</button> : <p className="text-mute">{ios ? 'Dans Safari : bouton Partager, puis « Sur l’écran d’accueil ».' : 'Dans le menu du navigateur, choisis « Installer l’application » ou « Ajouter à l’écran d’accueil ».'}</p>}</Card>}
      </div>
    </div>
    <p className="mt-6 text-sm text-mute">Objectif Forme donne des repères généraux de bien-être. Ce n’est pas un dispositif médical : en cas de doute, de douleur ou de maladie, consulte un professionnel de santé.</p>
    {wipe && <Confirm title="Tout effacer ?" text="Profil, séances, sommeil, eau et poids seront supprimés de cet appareil. Exporte d’abord une sauvegarde si tu veux les garder." action="Tout effacer" onOk={wipeLocal} onClose={() => setWipe(false)} />}
  </Page>
}
function Steps() {
  const { d } = useApp(), [v, setV] = useState(d.settings.stepGoal ? String(d.settings.stepGoal) : '')
  return <form className="flex items-end gap-2" onSubmit={e => { e.preventDefault(); const n = num(v); if (v && (n === null || n < 1000 || n > 40000)) return toast('Objectif entre 1 000 et 40 000 pas', 'err'); put('settings', 'me', { ...d.settings, stepGoal: n ? Math.round(n) : null }); toast('Objectif de pas enregistré') }}><div className="flex-1"><Field label="Pas par jour" hint="Laisse vide pour ne pas suivre les pas.">{id => <NumInput id={id} value={v} onChange={setV} />}</Field></div><button className="btn mb-6">Enregistrer</button></form>
}
