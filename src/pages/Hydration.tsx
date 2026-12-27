import { useState } from 'react'
import { CloudSun, Trash2 } from 'lucide-react'
import type { DrinkKind } from '../domain/types'
import { addDays, fL, fNum, fWd, monthStart, monthOf, nowTime, range } from '../domain/dates'
import { DRINK_LABEL, hydroDay, hydroGoal, hydroWarning } from '../domain/hydration'
import { hydroAvg } from '../domain/stats'
import { del, put, toast, uid, useStore } from '../data/store'
import { go, patchDay, useApp } from '../ui/app'
import { Card, CheckBtn, Choice, Empty, Field, Modal, Note, num, NumInput, Page, Row, Stat, Switch } from '../ui/kit'
import { C, Chart } from '../ui/charts'
import { fetchMaxTemp } from '../ui/weather'

export function Hydration() {
  const { d, today, weeks } = useApp()
  const [kind, setKind] = useState<DrinkKind>('eau'), [custom, setCustom] = useState(''), [edit, setEdit] = useState(false), [temp, setTemp] = useState(''), [busy, setBusy] = useState(false), [err, setErr] = useState<string | null>(null)
  const h = hydroDay(d, weeks, today, today), g = hydroGoal(d, weeks, today), warn = hydroWarning(d, h, today), day = d.days[today]
  const add = (ml: number) => { const id = uid(); put('drinks', id, { id, date: today, time: nowTime(), kind, ml }); patchDay(today, {}); toast(`+${ml} ml, ${DRINK_LABEL[kind].toLowerCase()}`, 'ok', () => del('drinks', id)) }
  const addCustom = () => { const n = num(custom); if (n === null || n < 10 || n > 2000) return setErr('Quantité entre 10 et 2000 ml.'); add(Math.round(n)); setCustom(''); setErr(null) }
  const saveTemp = (n: number | null) => { if (n === null || n > 55) return toast('Température invalide', 'err'); patchDay(today, { tempC: n }); setTemp(''); toast('Objectif ajusté à la température') }
  const week = range(addDays(today, -6), today).map(x => { const y = hydroDay(d, weeks, x, today); return { x: fWd(x), eau: y.water || null, autres: y.others || null } })
  const m = hydroAvg(d, weeks, monthStart(monthOf(today)), today, today), hist = range(addDays(today, -13), addDays(today, -1)).reverse().filter(x => d.drinks.some(y => y.date === x))
  const mine = d.drinks.filter(x => x.date === today).reverse()
  return <Page title="Hydratation" sub={g.source === 'medical' ? 'Limite fixée par ton médecin' : 'Un repère, pas une obligation : ta soif compte aussi.'}>
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <section className="card">
        <div className="flex items-center gap-6"><Bottle pct={h.pct} /><div className="grid flex-1 gap-4"><Stat label={g.source === 'medical' ? 'Boissons du jour' : 'Bu aujourd’hui'} value={fL(h.counted)} note={h.others > 0 && g.source !== 'medical' ? `et ${fL(h.others)} d’autres boissons` : undefined} /><Stat label={g.source === 'medical' ? 'Maximum' : 'Objectif'} value={fL(h.goal)} /><Stat label="Restant" value={fL(h.left)} /></div></div>
        {warn && <div className="mt-4"><Note tone="warn">{warn}</Note></div>}
        <div className="mt-5"><Choice label="Type de boisson" value={kind} onChange={setKind} options={(Object.keys(DRINK_LABEL) as DrinkKind[]).map(v => ({ v, l: DRINK_LABEL[v] }))} /></div>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">{[150, 250, 330, 500].map(x => <button key={x} className="btn btn-p px-0!" onClick={() => add(x)}>+{x} ml</button>)}</div>
        <form className="mt-3 flex gap-2" onSubmit={e => { e.preventDefault(); addCustom() }}><NumInput label="Autre quantité" value={custom} onChange={setCustom} unit="ml" placeholder="Autre quantité" invalid={!!err} /><button className="btn">Ajouter</button></form>{err && <p className="mt-1 text-sm text-bad" role="alert">{err}</p>}
        <div className="mt-4 flex items-center gap-2 border-t border-line pt-3"><CheckBtn color={C.water} on={!!day?.hydroDone} label="Valider mon hydratation du jour" onClick={() => patchDay(today, { hydroDone: !day?.hydroDone })} /><span>Valider mon hydratation du jour</span></div>
      </section>
      <div className="grid gap-4">
        <Card title="Mon objectif" action={g.source !== 'medical' && <button className="btn" onClick={() => setEdit(true)}>Modifier</button>}>
          <ul className="grid gap-1.5">{g.parts.map(p => <li key={p.label} className="flex justify-between gap-3"><span className="text-mute">{p.label}</span><b className="num flex-none text-lg">{p.ml > 0 && p !== g.parts[0] ? '+' : ''}{fNum(p.ml, 0)} ml</b></li>)}</ul>
          {(g.source === 'jour' || g.source === 'reglage') && <p className="mt-3">Tu as choisi <b>{fL(g.goal)}</b> {g.source === 'jour' ? 'pour aujourd’hui' : 'par défaut'} (calcul automatique : {fL(g.auto)}).</p>}
          {g.source !== 'medical' && <div className="mt-4 border-t border-line pt-4"><p className="mb-2 font-medium">{day?.tempC !== undefined ? `Température du jour : ${day.tempC} °C` : 'Il fait chaud ?'}</p><form className="flex flex-wrap gap-2" onSubmit={e => { e.preventDefault(); saveTemp(num(temp)) }}><div className="w-32"><NumInput label="Température" value={temp} onChange={setTemp} unit="°C" /></div><button className="btn">OK</button>
            {!__SINGLE__ && <button type="button" className="btn" disabled={busy} onClick={async () => { setBusy(true); try { saveTemp(await fetchMaxTemp()) } catch (e) { toast((e as Error).message, 'err') } setBusy(false) }}><CloudSun size={18} />{busy ? 'Recherche…' : 'Météo locale'}</button>}</form></div>}
          <p className="mt-4 text-sm text-mute">Estimation générale. En cas de maladie cardiaque, rénale ou de traitement diurétique, suis l’avis de ton médecin.</p>
        </Card>
        <Card title="Aujourd’hui">{mine.length ? <div className="max-h-64 divide-y divide-line overflow-y-auto">{mine.map(x => <Row key={x.id} title={`${x.ml} ml`} sub={`${DRINK_LABEL[x.kind]}, ${x.time}`} right={<button className="icon" aria-label={`Supprimer ${x.ml} ml de ${x.time}`} onClick={() => del('drinks', x.id, 'Boisson supprimée')}><Trash2 size={18} /></button>} />)}</div> : <Empty>Rien pour l’instant. Commence par un verre d’eau.</Empty>}</Card>
      </div>
      <Card title="7 derniers jours"><Chart label="Boissons des 7 derniers jours" data={week} stacked series={[{ key: 'eau', label: 'Eau', color: C.water }, { key: 'autres', label: 'Autres boissons', color: '#7b858a' }]} fmt={fL} ticks={n => fNum(n / 1000)} refs={[{ y: h.goal, label: 'Objectif' }]} /></Card>
      <Card title="Ce mois-ci"><div className="grid grid-cols-2 gap-4"><Stat label="Moyenne par jour" value={m.avgMl === null ? null : fL(m.avgMl)} note={`${m.days} jours complets suivis`} /><Stat label="Objectif atteint" value={m.days ? `${m.reached}/${m.days}` : null} unit="jours" /></div>
        <h3 className="mb-1 mt-5">Historique</h3>{hist.length ? <div className="divide-y divide-line">{hist.map(x => { const y = hydroDay(d, weeks, x, today); return <div key={x} className="flex justify-between py-2"><span>{fWd(x)}</span><span className="tabular-nums text-mute">{fL(y.counted)} sur {fL(y.goal)} · <b className={y.pct >= 1 ? 'text-accent' : 'text-ink'}>{Math.round(y.pct * 100)} %</b></span></div> })}</div> : <p className="text-mute">L’historique se remplit jour après jour.</p>}
        <button className="btn mt-4" onClick={() => go('profil')}>Régler les rappels</button></Card>
    </div>
    {edit && <GoalModal onClose={() => setEdit(false)} />}
  </Page>
}

function GoalModal({ onClose }: { onClose: () => void }) {
  const { d, today, weeks } = useApp(), g = hydroGoal(d, weeks, today)
  const [v, setV] = useState(String(g.goal / 1000).replace('.', ',')), [scope, setScope] = useState<'jour' | 'reglage'>('jour'), [others, setOthers] = useState(d.settings.countOthers), [err, setErr] = useState<string | null>(null)
  const st = useStore.getState().data.settings
  const save = () => { const n = num(v); if (n === null || n < 1 || n > 4) return setErr('Choisis entre 1 et 4 L. Au-delà, demande un avis médical.'); const ml = Math.round(n * 1000)
    put('settings', 'me', { ...st, countOthers: others, ...(scope === 'reglage' ? { hydroGoalMl: ml } : {}) }); patchDay(today, { hydroManual: scope === 'jour' && ml !== g.auto ? ml : undefined }); toast('Objectif modifié'); onClose() }
  return <Modal title="Modifier mon objectif" onClose={onClose}><div className="grid gap-5"><Field label="Objectif" error={err} hint={`Calcul automatique : ${fL(g.auto)}`}>{id => <NumInput id={id} value={v} onChange={setV} unit="L" />}</Field><Choice label="Portée" value={scope} onChange={setScope} options={[{ v: 'jour', l: 'Aujourd’hui' }, { v: 'reglage', l: 'Tous les jours' }]} />
    <Switch on={others} onChange={setOthers} label="Compter les autres boissons" sub="Thé, café, lait, jus… L’alcool n’est jamais compté." /><button className="btn btn-p" onClick={save}>Enregistrer</button><button className="btn" onClick={() => { put('settings', 'me', { ...st, countOthers: others, hydroGoalMl: null }); patchDay(today, { hydroManual: undefined }); toast('Calcul automatique rétabli'); onClose() }}>Revenir au calcul automatique</button></div></Modal>
}

function Bottle({ pct }: { pct: number }) {
  const p = Math.max(0, Math.min(1, pct)), y = 232 - p * 184
  return <svg viewBox="0 0 120 240" className="h-60 w-30 flex-none" role="img" aria-label={`Hydratation : ${Math.round(pct * 100)} %`}>
    <defs><clipPath id="btl"><path d="M44 14h32v20c0 10 28 18 28 44v138a18 18 0 0 1-18 18H34a18 18 0 0 1-18-18V78c0-26 28-34 28-44z" /></clipPath></defs>
    <g clipPath="url(#btl)"><rect width="120" height="240" fill="#1e2226" />{p > 0 && <g style={{ transform: `translateY(${y}px)`, transition: 'transform .8s ease' }}><g className="wave"><path d="M0 0q30-9 60 0t60 0 60 0 60 0v240H0z" fill="#3987e5" /></g></g>}</g>
    <path d="M44 14h32v20c0 10 28 18 28 44v138a18 18 0 0 1-18 18H34a18 18 0 0 1-18-18V78c0-26 28-34 28-44z" fill="none" stroke="#596167" strokeWidth="2.5" /><rect x="40" y="3" width="40" height="13" rx="4" fill="#596167" />
    <text x="60" y="152" textAnchor="middle" className="num" fill="#fff" fontSize="36" stroke="#15181b" strokeWidth="4" paintOrder="stroke">{Math.round(pct * 100)} %</text></svg>
}
