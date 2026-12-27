import { useState } from 'react'
import { addDays, dow, DOW_LONG, fDur, fNum, fShort, fWd, range } from '../domain/dates'
import { latencyMin, sleepPlan, sleepRange, sleepStats, sleptMin, age, relMin } from '../domain/sleep'
import { adaptSession, readiness } from '../domain/coach'
import { sessionsOn } from '../domain/program'
import { put, toast } from '../data/store'
import { patchDay, useApp } from '../ui/app'
import { Card, CheckBtn, Choice, Empty, Field, Modal, Note, Page, Row, Stat } from '../ui/kit'
import { SleepForm } from '../ui/forms'
import { C, Chart } from '../ui/charts'
import { WakeTimes } from './profileFields'

export function SleepPage() {
  const { d, today, weeks } = useApp()
  const [form, setForm] = useState<string | null>(null), [cfg, setCfg] = useState(false), [span, setSpan] = useState(7)
  const plan = sleepPlan(d, weeks, addDays(today, 1)), last = d.sleeps.find(s => s.date === today), day = d.days[today]
  const from = addDays(today, -(span - 1)), st = sleepStats(d, from, today), prev = sleepStats(d, addDays(from, -span), addDays(from, -1))
  const chart = range(from, today).map(x => { const s = d.sleeps.find(y => y.date === x); return { x: span === 7 ? fWd(x) : fShort(x), h: s ? sleptMin(s) / 60 : null, q: s?.quality ?? null } })
  const r = readiness(d, today), ses = sessionsOn(weeks, today).find(s => s.status === 'planned'), cut = ses && adaptSession(ses, r) !== ses
  const ax = relMin(plan.bed, plan.wake), pre = d.settings.prepMin, tot = pre + plan.latency + plan.needMin
  return <Page title="Sommeil" sub="Durées estimées d’après tes saisies : aucune mesure médicale." action={<button className="btn btn-p" onClick={() => setForm(today)}>{last ? 'Modifier ma nuit' : 'Renseigner ma nuit'}</button>}>
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <Card title="Ce soir" action={<span className="text-sm text-mute">Réveil {DOW_LONG[dow(plan.date)].toLowerCase()} à {plan.wake}</span>}>
        <div className="num text-7xl">{plan.bed}</div><p className="mt-1 text-mute">Heure idéale pour te coucher</p>
        <div className="mt-5 flex h-9 overflow-hidden rounded-lg text-sm font-semibold" role="img" aria-label={`Préparation à ${plan.prep}, coucher à ${plan.bed}, réveil à ${plan.wake}`}><i style={{ flex: Math.max(pre, tot * .09), background: '#4a4570' }} /><i className="mx-0.5" style={{ flex: Math.max(plan.latency, tot * .06), background: '#6b62ab' }} /><span className="grid place-items-center text-on" style={{ flex: plan.needMin, background: C.sleep }}>{fDur(plan.needMin)}</span></div>
        <div className="mt-2 grid grid-cols-3 text-sm"><span><b className="num text-lg">{plan.prep}</b><br /><span className="text-mute">préparation</span></span><span className="text-center"><b className="num text-lg">{plan.bed}</b><br /><span className="text-mute">au lit</span></span><span className="text-right"><b className="num text-lg">{plan.wake}</b><br /><span className="text-mute">réveil</span></span></div>
        {plan.gradual && <div className="mt-4"><Note tone="warn">{plan.gradual.text}</Note></div>}
        <details className="mt-4"><summary className="min-h-9 text-mute">Pourquoi cette heure ?</summary><ul className="mt-1 list-disc pl-5 text-[.95rem] text-mute">{plan.reasons.map(x => <li key={x}>{x}</li>)}<li>{plan.latency} min prévues pour t’endormir{ax < 0 ? '' : ', coucher après minuit car ton réveil est tardif'}.</li></ul></details>
      </Card>
      <Card title="Ma dernière nuit">{last ? <><div className="grid grid-cols-3 gap-3"><Stat label="Durée estimée" value={fDur(sleptMin(last))} /><Stat label="Prévue" value={fDur(last.targetMin)} /><Stat label="Écart" value={`${sleptMin(last) > last.targetMin ? '+' : ''}${fDur(sleptMin(last) - last.targetMin)}`} /></div>
        <p className="mt-4 text-mute">Couché à {last.bed}, endormi en {latencyMin(last)} min environ, levé à {last.wake}. {last.awakenings ? `${last.awakenings >= 5 ? '5 ou plus' : last.awakenings} réveil(s).` : 'Aucun réveil.'} Qualité {last.quality}/5, fatigue {last.fatigue}/5.</p>
        <div className="mt-3 flex items-center gap-2"><CheckBtn color={C.sleep} on={!!day?.sleepDone} label="Valider mon sommeil" onClick={() => patchDay(today, { sleepDone: !day?.sleepDone })} /><span>Valider mon sommeil</span></div></> : <Empty action={<button className="btn" onClick={() => setForm(today)}>Renseigner ma nuit</button>}>Trois horaires et deux notes suffisent pour adapter ta journée.</Empty>}
        {cut && <div className="mt-3"><Note tone="warn">{r.reasons.join(', ')} : la séance du jour est {r.state === 'repos' ? 'remplacée par de la récupération' : 'allégée'}.</Note></div>}</Card>

      <Card className="lg:col-span-2" title="Évolution" action={<Choice label="Période" value={span} onChange={setSpan} options={[{ v: 7, l: '7 jours' }, { v: 30, l: '30 jours' }]} />}>
        <div className="mb-5 grid grid-cols-2 gap-4 sm:grid-cols-4"><Stat label="Moyenne" value={st.avgMin === null ? null : fDur(st.avgMin)} note={prev.avgMin !== null && st.avgMin !== null ? `${fDur(prev.avgMin)} la période d’avant` : undefined} /><Stat label="Nuits à l’objectif" value={st.nights ? `${st.reached}/${st.nights}` : null} /><Stat label="Régularité" value={st.regularityMin === null ? null : `± ${Math.round(st.regularityMin)}`} unit="min" note={st.regularityMin === null ? '3 nuits nécessaires' : st.regularityMin <= 45 ? 'horaires réguliers' : 'horaires variables'} /><Stat label="Qualité" value={st.quality === null ? null : fNum(st.quality)} unit="/ 5" /></div>
        {st.nights ? <div className="grid gap-4 md:grid-cols-2"><Chart label="Durée de sommeil" data={chart} series={[{ key: 'h', label: 'Durée', color: C.sleep }]} fmt={n => fDur(n * 60)} ticks={n => `${n} h`} refs={[{ y: plan.needMin / 60, label: 'Durée conseillée' }]} /><Chart label="Qualité ressentie" data={chart} series={[{ key: 'q', label: 'Qualité ressentie', color: C.sleep, kind: 'line' }]} fmt={n => fNum(n)} domain={[0, 5]} /></div> : <Empty>Les graphiques apparaissent dès la première nuit saisie.</Empty>}
      </Card>

      <Card title="Mes nuits à venir" action={<button className="btn" onClick={() => setCfg(true)}>Mes réveils</button>}><div className="divide-y divide-line">{range(addDays(today, 1), addDays(today, 7)).map(x => { const p = sleepPlan(d, weeks, x); return <div key={x} className="flex items-center justify-between py-2.5"><span>{DOW_LONG[dow(addDays(x, -1))]} soir</span><span className="num text-lg">{p.bed}<span className="mx-2 text-mute">→</span>{p.wake}<span className="ml-3 inline-block w-14 text-right font-sans text-sm font-normal text-mute">{fDur(p.needMin)}</span></span></div> })}</div></Card>
      <Card title="Historique">{d.sleeps.length ? <div className="max-h-96 divide-y divide-line overflow-y-auto pr-1">{[...d.sleeps].reverse().slice(0, 60).map(s => <Row key={s.date} title={fDur(sleptMin(s))} sub={`${fWd(s.date)} ${fShort(s.date).split(' ')[1]}, ${s.bed} à ${s.wake}, qualité ${s.quality}/5`} onClick={() => setForm(s.date)} />)}</div> : <Empty>Tu peux aussi saisir les nuits précédentes en changeant la date.</Empty>}</Card>
    </div>
    {form && <SleepForm date={form} onClose={() => setForm(null)} />}{cfg && <Config onClose={() => setCfg(false)} />}
  </Page>
}
function Config({ onClose }: { onClose: () => void }) {
  const { d, today } = useApp(), rg = sleepRange(age(d, today))
  const [wake, setWake] = useState(d.settings.wake), [prep, setPrep] = useState(d.settings.prepMin), [need, setNeed] = useState(d.settings.needOverrideMin ?? 0)
  const opts: { v: number; l: string }[] = []; for (let m = rg.min; m <= rg.max; m += 30) opts.push({ v: m, l: fDur(m) })
  return <Modal title="Mes réveils et mes besoins" onClose={onClose}><div className="grid gap-6"><WakeTimes wake={wake} onChange={setWake} /><Field label="Préparation au coucher" hint="Lumière douce, écrans coupés, chambre fraîche.">{() => <Choice label="Préparation" value={prep} onChange={setPrep} options={[15, 20, 25, 30].map(v => ({ v, l: `${v} min` }))} />}</Field><Field label="Durée de sommeil visée">{() => <Choice label="Durée visée" value={need} onChange={setNeed} options={[{ v: 0, l: 'Automatique' }, ...opts]} />}</Field>
    <button className="btn btn-p" onClick={() => { put('settings', 'me', { ...d.settings, wake, prepMin: prep, needOverrideMin: need || null }); toast('Horaires enregistrés'); onClose() }}>Enregistrer</button></div></Modal>
}
