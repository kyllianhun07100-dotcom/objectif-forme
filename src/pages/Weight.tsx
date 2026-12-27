import { useState } from 'react'
import { Trash2 } from 'lucide-react'
import { addDays, diffDays, fFull, fNum, fShort } from '../domain/dates'
import { bmi, bmiLabel, weightTrend } from '../domain/stats'
import { weightAlert } from '../domain/coach'
import { del, put, toast } from '../data/store'
import { useApp } from '../ui/app'
import { Bar, Card, Choice, Field, Note, num, NumInput, Page, Row, Stat } from '../ui/kit'
import { Chart } from '../ui/charts'

export function WeightPage() {
  const { d, today } = useApp(), p = d.profile!
  const [v, setV] = useState(''), [date, setDate] = useState(today), [err, setErr] = useState<string | null>(null), [span, setSpan] = useState(90)
  const tr = weightTrend(d), last = tr.at(-1), kg = last?.kg ?? p.startKg, diff = kg - p.startKg
  const save = () => { const n = num(v); if (n === null || n < 35 || n > 300) return setErr('Poids entre 35 et 300 kg.'); if (date > today) return setErr('La date ne peut pas être dans le futur.')
    if (last && Math.abs(n - last.kg) > Math.max(6, diffDays(today, last.date) * .3)) { if (err !== 'verif') { setErr('verif'); return } }
    put('weights', date, { date, kg: Math.round(n * 10) / 10 }); setV(''); setErr(null); toast('Pesée enregistrée') }
  const pts = tr.filter(x => span === 0 || x.date > addDays(today, -span)).map(x => ({ x: fShort(x.date), full: fFull(x.date), kg: x.kg, trend: x.trend })), ys = pts.flatMap(x => [x.kg, x.trend])
  const left = kg - p.goalKg, losing = p.goalKg < p.startKg, alert = weightAlert(d, today)
  return <Page title="Suivi du poids" sub="Une à deux pesées par semaine suffisent, le matin. La tendance compte plus que le chiffre du jour.">
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
      <div className="grid gap-4"><Card title="Nouvelle pesée"><form className="grid gap-4" onSubmit={e => { e.preventDefault(); save() }}><div className="grid grid-cols-2 gap-3"><Field label="Poids">{id => <NumInput id={id} value={v} onChange={x => { setV(x); setErr(null) }} unit="kg" placeholder={fNum(kg)} invalid={!!err} />}</Field><Field label="Date">{id => <input id={id} type="date" className="inp px-2!" max={today} value={date} onChange={e => e.target.value && setDate(e.target.value)} />}</Field></div>{err && <Note tone="warn">{err === 'verif' ? 'Écart important avec ta dernière pesée. Si c’est correct, appuie à nouveau sur Enregistrer.' : err}</Note>}<button className="btn btn-p">Enregistrer</button></form></Card>
        <Card title="Repères"><div className="grid grid-cols-2 gap-5"><Stat label="Actuel" value={fNum(kg)} unit="kg" /><Stat label="Évolution" value={`${diff > 0 ? '+' : ''}${fNum(diff)}`} unit="kg" /><Stat label="Départ" value={fNum(p.startKg)} unit="kg" /><Stat label="Objectif" value={fNum(p.goalKg)} unit="kg" /></div>{losing && <><div className="mt-4"><Bar pct={(p.startKg - kg) / (p.startKg - p.goalKg)} label="Vers l’objectif" /></div><p className="mt-3 text-sm text-mute">{left > 0 ? `À un rythme prudent de 0,25 à 0,75 kg par semaine, compte ${Math.ceil(left / .75)} à ${Math.ceil(left / .25)} semaines.` : 'Objectif atteint : place à la stabilisation.'}</p></>}
          <p className="mt-4 text-sm text-mute">IMC indicatif : <b className="text-ink">{fNum(bmi(kg, p.heightCm))}</b>, {bmiLabel(bmi(kg, p.heightCm))}. Il ne distingue pas muscle et graisse.</p></Card></div>
      <div className="grid gap-4">{alert && <Note tone="warn">{alert}</Note>}<Card title="Évolution" action={<Choice label="Période" value={span} onChange={setSpan} options={[{ v: 30, l: '30 j' }, { v: 90, l: '90 j' }, { v: 0, l: 'Tout' }]} />}>{pts.length ? <Chart height={290} label="Évolution du poids" data={pts} series={[{ key: 'kg', label: 'Pesées', color: '#a0a9ab', kind: 'line', faint: true }, { key: 'trend', label: 'Tendance sur 7 jours', color: '#1fa65a', kind: 'line' }]} fmt={n => `${fNum(n)} kg`} ticks={n => fNum(n)} domain={[Math.floor(Math.min(...ys, p.goalKg) - 1), Math.ceil(Math.max(...ys) + 1)]} refs={[{ y: p.goalKg, label: 'Objectif' }]} /> : <p className="text-mute">Aucune pesée sur cette période.</p>}</Card>
        <Card title="Pesées"><div className="max-h-80 divide-y divide-line overflow-y-auto">{[...tr].reverse().map(x => <Row key={x.date} title={`${fNum(x.kg)} kg`} sub={fFull(x.date)} right={<button className="icon" aria-label={`Supprimer la pesée du ${fFull(x.date)}`} onClick={() => del('weights', x.date, 'Pesée supprimée')}><Trash2 size={18} /></button>} />)}</div></Card></div>
    </div></Page>
}
