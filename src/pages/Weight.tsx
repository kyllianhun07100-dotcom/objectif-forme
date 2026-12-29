import { useState } from 'react'
import { Pencil, Trash2 } from 'lucide-react'
import type { Weight } from '../domain/types'
import { addDays, diffDays, fFull, fNum, fShort } from '../domain/dates'
import { BODY, bmi, bmiLabel, bodyChange, DERIVED, validateBody, weightTrend, type BodyKey } from '../domain/stats'
import { weightAlert } from '../domain/coach'
import { del, put, toast } from '../data/store'
import { useApp } from '../ui/app'
import { Bar, Card, Choice, Field, Note, num, NumInput, Page, Row, Stat } from '../ui/kit'
import { Chart } from '../ui/charts'

type Body = Record<BodyKey, string>
const str = (n?: number) => (n === undefined ? '' : String(n).replace('.', ','))
const bodyOf = (w?: Weight) => Object.fromEntries(BODY.map(b => [b.k, str(w?.[b.k])])) as Body
const sign = (n: number, dec = 2) => `${n > 0 ? '+' : ''}${fNum(n, dec)}`

export function WeightPage() {
  const { d, today } = useApp(), p = d.profile!
  const at = (x: string) => d.weights.find(w => w.date === x)
  const [date, setDate] = useState(today), [v, setV] = useState(''), [b, setB] = useState<Body>(() => bodyOf(at(today)))
  const [more, setMore] = useState(() => d.weights.some(w => BODY.some(x => w[x.k] !== undefined))), [err, setErr] = useState<string | null>(null), [ask, setAsk] = useState(false)
  const [span, setSpan] = useState(90), [metric, setMetric] = useState<'kg' | BodyKey>('kg')
  const tr = weightTrend(d), last = tr.at(-1), kg = last?.kg ?? p.startKg, diff = kg - p.startKg
  const pick = (x: string) => { setDate(x); setV(x === today ? '' : str(at(x)?.kg)); setB(bodyOf(at(x))); setErr(null); setAsk(false) }
  const edit = (x: string) => { pick(x); setV(str(at(x)?.kg)); setMore(true); scrollTo({ top: 0, behavior: 'smooth' }) }
  const save = () => {
    const n = num(v) ?? (v.trim() ? null : at(date)?.kg ?? null)
    if (n === null || n < 35 || n > 300) return setErr('Poids entre 35 et 300 kg.')
    if (date > today) return setErr('La date ne peut pas être dans le futur.')
    const w: Weight = { date, kg: Math.round(n * 100) / 100 }
    for (const x of BODY) if (b[x.k].trim()) { const y = num(b[x.k]); if (y === null) return setErr(`${x.label} : nombre invalide.`); w[x.k] = Math.round(y * 100) / 100 }
    const e = validateBody(w); if (e) return setErr(e)
    if (!ask && last && Math.abs(n - last.kg) > Math.max(6, Math.abs(diffDays(date, last.date)) * .3)) { setAsk(true); return setErr('Écart important avec ta dernière pesée. Si c’est correct, appuie à nouveau sur Enregistrer.') }
    put('weights', date, w); setV(''); setErr(null); setAsk(false); toast('Pesée enregistrée')
    if (date !== today) { setDate(today); setB(bodyOf(at(today))) }
  }
  const inSpan = (x: { date: string }) => span === 0 || x.date > addDays(today, -span)
  const pts = tr.filter(inSpan).map(x => ({ x: fShort(x.date), full: fFull(x.date), kg: x.kg, trend: x.trend })), ys = pts.flatMap(x => [x.kg, x.trend])
  const known = BODY.map(x => ({ ...x, c: bodyChange(d, w => w[x.k]) })).filter(x => x.c), calc = DERIVED.map(x => ({ ...x, c: bodyChange(d, x.get) })).filter(x => x.c)
  const m = BODY.find(x => x.k === metric), mp = m ? d.weights.filter(w => inSpan(w) && w[m.k] !== undefined).map(w => ({ x: fShort(w.date), full: fFull(w.date), v: w[m.k] })) : [], mv = mp.map(x => x.v!)
  const left = kg - p.goalKg, losing = p.goalKg < p.startKg, alert = weightAlert(d, today)
  return <Page title="Suivi du poids" sub="Pèse-toi dans les mêmes conditions, le matin à jeun. La tendance compte plus que le chiffre du jour.">
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
      <div className="grid gap-4"><Card title="Nouvelle pesée"><form className="grid gap-4" onSubmit={e => { e.preventDefault(); save() }}>
        <div className="grid grid-cols-2 gap-3"><Field label="Poids">{id => <NumInput id={id} value={v} onChange={x => { setV(x); setErr(null); setAsk(false) }} unit="kg" placeholder={fNum(at(date)?.kg ?? kg, 2)} invalid={!!err} />}</Field><Field label="Date">{id => <input id={id} type="date" className="inp px-2!" max={today} value={date} onChange={e => e.target.value && pick(e.target.value)} />}</Field></div>
        <button type="button" className="btn" aria-expanded={more} onClick={() => setMore(!more)}>{more ? 'Masquer les mesures détaillées' : 'Ajouter les mesures de ma balance'}</button>
        {more && <><div className="grid grid-cols-2 items-end gap-3">{BODY.map(x => <Field key={x.k} label={x.label}>{id => <NumInput id={id} value={b[x.k]} onChange={y => { setB({ ...b, [x.k]: y }); setErr(null) }} unit={x.unit} />}</Field>)}</div><p className="text-sm text-mute">Recopie ta balance de haut en bas ; laisse vide ce qu’elle n’affiche pas. L’IMC, la masse grasse, la masse maigre, le taux musculaire, l’eau et les protéines en kg sont calculés pour toi.</p></>}
        {err && <Note tone="warn">{err}</Note>}<button className="btn btn-p">Enregistrer</button></form></Card>
        <Card title="Repères"><div className="grid grid-cols-2 gap-5"><Stat label="Actuel" value={fNum(kg, 2)} unit="kg" /><Stat label="Évolution" value={sign(diff)} unit="kg" /><Stat label="Départ" value={fNum(p.startKg, 2)} unit="kg" /><Stat label="Objectif" value={fNum(p.goalKg)} unit="kg" /></div>{losing && <><div className="mt-4"><Bar pct={(p.startKg - kg) / (p.startKg - p.goalKg)} label="Vers l’objectif" /></div><p className="mt-3 text-sm text-mute">{left > 0 ? `À un rythme prudent de 0,25 à 0,75 kg par semaine, compte ${Math.ceil(left / .75)} à ${Math.ceil(left / .25)} semaines.` : 'Objectif atteint : place à la stabilisation.'}</p></>}
          <p className="mt-4 text-sm text-mute">IMC indicatif : <b className="text-ink">{fNum(bmi(kg, p.heightCm))}</b>, {bmiLabel(bmi(kg, p.heightCm))}. Il ne distingue pas muscle et graisse.</p></Card></div>
      <div className="grid gap-4">{alert && <Note tone="warn">{alert}</Note>}
        {known.length > 0 && <Card title="Composition corporelle"><div className="grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-3">{known.map(x => <Stat key={x.k} label={x.label} value={fNum(x.c!.last, 2)} unit={x.unit} note={x.c!.n > 1 ? `${sign(x.c!.diff)} depuis la 1re mesure` : 'première mesure'} />)}</div>{calc.length > 0 && <><h3 className="mb-4 mt-6 border-t border-line pt-4 font-semibold">Calculé à partir de tes mesures</h3><div className="grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-3">{calc.map(x => <Stat key={x.label} label={x.label} value={fNum(x.c!.last)} unit={x.unit} note={x.c!.n > 1 ? `${sign(x.c!.diff, 1)} depuis la 1re mesure` : undefined} />)}</div></>}<p className="mt-4 text-sm text-mute">Une balance estime ces valeurs : elles bougent avec l’eau bue et le sport. Compare des semaines, pas des jours.</p></Card>}
        <Card title="Évolution" action={<Choice label="Période" value={span} onChange={setSpan} options={[{ v: 30, l: '30 j' }, { v: 90, l: '90 j' }, { v: 0, l: 'Tout' }]} />}>
          {known.length > 0 && <div className="mb-3"><select aria-label="Mesure affichée" className="inp" value={metric} onChange={e => setMetric(e.target.value as 'kg' | BodyKey)}><option value="kg">Poids</option>{known.map(x => <option key={x.k} value={x.k}>{x.label}</option>)}</select></div>}
          {m ? mp.length ? <Chart height={290} label={m.label} data={mp} series={[{ key: 'v', label: m.label, color: '#1fa65a', kind: 'line' }]} fmt={n => `${fNum(n, 2)} ${m.unit}`} ticks={n => fNum(n)} domain={[Math.floor(Math.min(...mv) - 1), Math.ceil(Math.max(...mv) + 1)]} /> : <p className="text-mute">Aucune mesure sur cette période.</p>
            : pts.length ? <Chart height={290} label="Évolution du poids" data={pts} series={[{ key: 'kg', label: 'Pesées', color: '#a0a9ab', kind: 'line', faint: true }, { key: 'trend', label: 'Tendance sur 7 jours', color: '#1fa65a', kind: 'line' }]} fmt={n => `${fNum(n, 2)} kg`} ticks={n => fNum(n)} domain={[Math.floor(Math.min(...ys, p.goalKg) - 1), Math.ceil(Math.max(...ys) + 1)]} refs={[{ y: p.goalKg, label: 'Objectif' }]} /> : <p className="text-mute">Aucune pesée sur cette période.</p>}</Card>
        <Card title="Pesées"><div className="max-h-80 divide-y divide-line overflow-y-auto">{[...d.weights].reverse().map(x => <Row key={x.date} title={`${fNum(x.kg, 2)} kg`} sub={[fFull(x.date), x.fat !== undefined && `graisse ${fNum(x.fat, 2)} %`, x.muscle !== undefined && `muscle ${fNum(x.muscle, 2)} kg`].filter(Boolean).join(', ')} right={<span className="flex"><button className="icon" aria-label={`Modifier la pesée du ${fFull(x.date)}`} onClick={() => edit(x.date)}><Pencil size={18} /></button><button className="icon" aria-label={`Supprimer la pesée du ${fFull(x.date)}`} onClick={() => del('weights', x.date, 'Pesée supprimée')}><Trash2 size={18} /></button></span>} />)}</div></Card></div>
    </div></Page>
}
