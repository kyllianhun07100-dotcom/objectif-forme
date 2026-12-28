import { useState } from 'react'
import { Check, Minus } from 'lucide-react'
import { DOW_LONG, DOW_ORDER, fDur, fFull, fL, fMonth, fNum, fShort } from '../domain/dates'
import { applyConfig, buildReport, monthsAvailable } from '../domain/report'
import { putMany, toast } from '../data/store'
import { useApp } from '../ui/app'
import { Card, Note, Page, Stat } from '../ui/kit'

export function Reports() {
  const { d, today, weeks } = useApp(), p = d.profile!, months = monthsAvailable(d, today)
  const [ym, setYm] = useState(() => (today.endsWith('-01') || today.endsWith('-02') ? months[1] ?? months[0] : months[0]))
  const r = buildReport(d, weeks, ym, today), pr = r.proposal, applied = d.decisions[ym], same = pr.minutes === p.minutes && pr.days.length === p.days.length
  const delta = (a: number, b: number | undefined, u = '') => (b === undefined || !r.complete ? undefined : `${a - b >= 0 ? '+' : '−'}${fNum(Math.abs(a - b), u === ' min' ? 0 : 1)}${u} vs mois précédent`)
  const apply = () => { const np = { ...p, days: pr.days, minutes: pr.minutes }, plan = applyConfig(d, weeks, np, today)
    putMany([{ col: 'profile', id: 'me', data: np }, { col: 'plans', id: plan.id, data: plan }, { col: 'decisions', id: ym, data: { id: ym, appliedOn: today, summary: `${pr.days.length} jours par semaine, ${pr.minutes} min` } }]); toast('Programme du mois appliqué') }
  return <Page title="Bilans mensuels" sub={r.complete ? `Bilan de ${fMonth(ym).toLowerCase()}` : `${fMonth(ym)} en cours, au ${fFull(today)}. Le bilan complet arrive en fin de mois.`} action={<select aria-label="Mois" className="inp w-auto!" value={ym} onChange={e => setYm(e.target.value)}>{months.map(m => <option key={m} value={m}>{fMonth(m)}</option>)}</select>}>
    <section className="card mb-4 grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 lg:grid-cols-5">
      <Stat label="Poids" value={r.weightEnd === null ? null : fNum(r.weightEnd)} unit="kg" note={r.weightEnd !== null && r.weightStart !== null ? `${r.weightEnd - r.weightStart > 0 ? '+' : ''}${fNum(r.weightEnd - r.weightStart)} kg sur le mois` : 'aucune pesée'} />
      <Stat label="Entraînements" value={r.t.sessions} note={r.adherence === null ? undefined : `${r.done} sur ${r.planned} prévus`} />
      <Stat label="Distance" value={r.t.kmLogs ? fNum(r.t.km) : null} unit="km" note={delta(r.t.km, r.prev?.km)} />
      <Stat label="Temps de course" value={fDur(r.t.runMin)} note={delta(r.t.runMin, r.prev?.runMin, ' min')} />
      <Stat label="Temps de marche" value={fDur(r.t.walkMin)} note={delta(r.t.walkMin, r.prev?.walkMin, ' min')} />
      <Stat label="Endurance" value={r.t.longestRun ? fNum(r.t.longestRun) : null} unit="min" note="course la plus longue" />
      <Stat label="Renforcement" value={r.t.volume || null} unit="pts" note={delta(r.t.volume, r.prev?.volume)} />
      {r.body.fatKg && <Stat label="Graisse" value={fNum(r.body.fatKg.last)} unit="kg" note={r.body.fatKg.n > 1 ? `${r.body.fatKg.diff > 0 ? '+' : ''}${fNum(r.body.fatKg.diff)} kg sur le mois` : 'une seule mesure'} />}
      {r.body.muscle && <Stat label="Muscle" value={fNum(r.body.muscle.last)} unit="kg" note={r.body.muscle.n > 1 ? `${r.body.muscle.diff > 0 ? '+' : ''}${fNum(r.body.muscle.diff)} kg sur le mois` : 'une seule mesure'} />}
      <Stat label="Hydratation" value={r.hydro.avgMl === null ? null : fL(r.hydro.avgMl)} note={`${r.hydro.days} jours suivis`} />
      <Stat label="Sommeil" value={r.sleep.avgMin === null ? null : fDur(r.sleep.avgMin)} note={`${r.sleep.nights} nuits suivies`} />
      <Stat label="Régularité" value={r.sleep.regularityMin === null ? null : `± ${Math.round(r.sleep.regularityMin)}`} unit="min" note="horaires de sommeil" />
    </section>
    <div className="grid items-start gap-4 lg:grid-cols-3">
      <Card title="Objectifs">{r.objectives.length ? <ul className="grid gap-3">{r.objectives.map(o => <li key={o.label} className="flex gap-3">{o.ok ? <Check className="flex-none text-accent" aria-label="Atteint" /> : <Minus className="flex-none text-mute" aria-label="Non atteint" />}<span>{o.label}<span className="block text-sm text-mute">{o.detail}</span></span></li>)}</ul> : <p className="text-mute">Pas encore assez de données ce mois-ci.</p>}</Card>
      <Card title="Points positifs">{r.good.length ? <ul className="grid list-disc gap-2 pl-5 marker:text-accent">{r.good.map(x => <li key={x}>{x}</li>)}</ul> : <p className="text-mute">Ils apparaîtront avec tes premières séances et tes premiers suivis.</p>}</Card>
      <Card title="À améliorer">{r.improve.length ? <ul className="grid list-disc gap-2 pl-5 marker:text-warn">{r.improve.map(x => <li key={x}>{x}</li>)}</ul> : <p className="text-mute">Rien à signaler : garde ce rythme.</p>}</Card>
      <Card className="lg:col-span-3" title="Programme proposé pour la suite"><p className="num text-2xl">{pr.days.length} jours par semaine, {pr.minutes} min par séance</p><p className="mt-1 text-mute">{DOW_ORDER.filter(k => pr.days.includes(k)).map(k => DOW_LONG[k]).join(', ')}</p><ul className="my-4 list-disc pl-5">{pr.reasons.map(x => <li key={x}>{x}</li>)}</ul>
        {applied ? <Note tone="good">Appliqué le {fShort(applied.appliedOn)} : {applied.summary}.</Note> : !r.complete ? <p className="text-sm text-mute">Tu pourras l’appliquer à la fin du mois.</p> : ym !== months[1] ? <p className="text-sm text-mute">Mois ancien : applique plutôt la proposition du dernier bilan.</p> : <button className="btn btn-p" onClick={apply}>{same ? 'Confirmer ce programme' : 'Appliquer ce programme'}</button>}</Card>
    </div></Page>
}
