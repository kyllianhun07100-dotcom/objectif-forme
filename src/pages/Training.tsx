import { useState } from 'react'
import { HeartPulse, Play, Plus } from 'lucide-react'
import type { Log } from '../domain/types'
import { fLong, fNum, fShort } from '../domain/dates'
import { activePains, AREA_LABEL, sessionsOn, type Session } from '../domain/program'
import { adaptSession, readiness } from '../domain/coach'
import { EXERCISES } from '../domain/exercises'
import { put, toast } from '../data/store'
import { useApp } from '../ui/app'
import { Card, Empty, Note, Page, Row } from '../ui/kit'
import { LogForm, PainForm, type LogDraft } from '../ui/forms'
import { Player, SessionDetail, TypeIcon } from '../ui/session'
import { ReorgCard } from './Program'
import { DemoModal, Still } from '../ui/Demo'

export function Training() {
  const { d, today, weeks } = useApp()
  const [draft, setDraft] = useState<LogDraft | null>(null), [play, setPlay] = useState<Session | null>(null), [pain, setPain] = useState(false), [n, setN] = useState(15), [demo, setDemo] = useState<string | null>(null)
  const r = readiness(d, today), list = sessionsOn(weeks, today).map(s => adaptSession(s, r)), pains = activePains(d, today), logs = [...d.logs].reverse()
  return <Page title="Entraînements" sub={fLong(today)} action={<button className="btn btn-p" onClick={() => setDraft({})}><Plus size={18} />Activité libre</button>}>
    <ReorgCard />
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <div className="grid gap-4">
        {list.length === 0 && <Card title="Jour de repos"><p className="text-mute">Aucune séance prévue. Tu peux ajouter une activité libre si tu bouges quand même.</p></Card>}
        {list.map(s => <Card key={s.id} title={s.title} action={<span className="text-sm text-mute">{s.minutes} min</span>}>
          {s.suspended ? <Note tone="warn">Suspendue à cause de la douleur signalée.</Note> : <><div className="mb-3 flex items-center gap-3"><TypeIcon type={s.type} /><p className="text-mute">{s.goal}</p></div>{r.state !== 'ok' && s.status === 'planned' && <div className="mb-3"><Note tone="warn">{r.reasons.join(', ')} : version {r.state === 'repos' ? 'récupération' : 'allégée'}.</Note></div>}<SessionDetail s={s} />
            {s.status === 'done' ? <p className="mt-4 font-medium text-accent">Séance validée.</p> : <div className="mt-4 flex flex-wrap gap-2"><button className="btn btn-p flex-1" onClick={() => setPlay(s)}><Play size={18} />Démarrer</button><button className="btn flex-1" onClick={() => setDraft({ session: s })}>Déjà faite</button></div>}</>}
        </Card>)}
        <Card title={<span className="flex items-center gap-2"><HeartPulse size={20} />Douleurs</span>} action={<button className="btn" onClick={() => setPain(true)}>Signaler</button>}>
          {pains.length ? pains.map(p => <Row key={p.id} title={`${AREA_LABEL[p.area]}, ${p.level}/10`} sub={`Depuis le ${fShort(p.since)}${p.note ? `. ${p.note}` : ''}`} right={<button className="btn" onClick={() => { put('pains', p.id, { ...p, resolvedOn: today }); toast('Reprise en douceur', 'ok', () => put('pains', p.id, p)) }}>Résolue</button>} />) : <p className="text-mute">Aucune douleur en cours. Signale la moindre gêne : les exercices concernés sont retirés aussitôt.</p>}
        </Card>
      </div>
      <Card title="Historique">{logs.length ? <div className="divide-y divide-line">{logs.slice(0, n).map(l => <Row key={l.id} icon={<TypeIcon type={l.type} size={40} />} title={l.title} sub={`${fShort(l.date)}, ${summary(l)}`} onClick={() => setDraft({ log: l })} />)}</div> : <Empty>Tes séances validées apparaîtront ici, et tu pourras les corriger.</Empty>}{logs.length > n && <button className="btn mt-3 w-full" onClick={() => setN(n + 30)}>Voir plus</button>}</Card>
    </div>
    <Card title="Démonstrations des exercices" className="mt-4"><p className="-mt-2 mb-4 text-mute">Touche un exercice pour voir le mouvement animé, en trois niveaux.</p><div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">{EXERCISES.map(e => <button key={e.id} className="overflow-hidden rounded-2xl bg-up text-left hover:bg-[#2a2f35]" onClick={() => setDemo(e.id)}><span className="block bg-[#0f1214]"><Still id={e.id} /></span><span className="block px-3 py-2.5"><span className="block font-medium">{e.label}</span><span className="block text-sm text-mute">{e.muscles}</span></span></button>)}</div></Card>
    {demo && <DemoModal id={demo} onClose={() => setDemo(null)} />}
    {draft && <LogForm draft={draft} onClose={() => setDraft(null)} />}{play && <Player session={play} onClose={() => setPlay(null)} />}{pain && <PainForm onClose={() => setPain(false)} />}
  </Page>
}
export const summary = (l: Log) => [`${fNum(l.minutes, 0)} min`, l.runMin ? `${fNum(l.runMin, 0)} min de course` : '', l.km ? `${fNum(l.km, 2)} km` : '', `effort ${l.rpe}/10`].filter(Boolean).join(', ')
