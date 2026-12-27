import { useState } from 'react'
import { addDays, fDur, fL, fNum, fShort, monday } from '../domain/dates'
import { bmi, exerciseProgress, hydroAvg, totals, weeksBetween } from '../domain/stats'
import { sleepStats } from '../domain/sleep'
import { weightAt } from '../domain/hydration'
import { exById } from '../domain/exercises'
import { go, useApp } from '../ui/app'
import { Card, Choice, Empty, Page, Stat } from '../ui/kit'
import { C, Chart } from '../ui/charts'

const pace = (p: number) => `${Math.floor(p)}:${String(Math.round((p % 1) * 60) % 60).padStart(2, '0')}`
export function Stats() {
  const { d, today, weeks } = useApp(), p = d.profile!
  const [span, setSpan] = useState(12)
  const first = [d.logs[0]?.date, d.drinks[0]?.date, d.sleeps[0]?.date, d.weights[0]?.date, p.createdOn].filter(Boolean).sort()[0]!
  const wanted = span ? addDays(monday(today), -7 * (span - 1)) : first, from = wanted > first ? wanted : first
  const t = totals(d, from, today), h = hydroAvg(d, weeks, from, today, today), s = sleepStats(d, from, today), kg = weightAt(d, today)
  const w = weeksBetween(from, today).map(x => { const a = totals(d, x.start, x.end), b = hydroAvg(d, weeks, x.start, x.end, today), c = sleepStats(d, x.start, x.end); return { x: fShort(x.start), full: `Semaine du ${fShort(x.start)}`, run: a.runMin || null, walk: a.walkMin || null, km: a.km || null, long: a.longestRun || null, vol: a.volume || null, rpe: a.rpe, water: b.avgPct === null ? null : b.avgPct * 100, sleep: c.avgMin === null ? null : c.avgMin / 60, q: c.quality, n: a.sessions || null } })
  const ex = exerciseProgress(d, from, today)
  const none = <Empty action={<button className="btn" onClick={() => go('entrainements')}>Ajouter une activité</button>}>Pas encore de données sur cette période.</Empty>
  return <Page title="Statistiques" sub="Calculées uniquement à partir de ce que tu as saisi." action={<Choice label="Période" value={span} onChange={setSpan} options={[{ v: 4, l: '4 sem.' }, { v: 12, l: '12 sem.' }, { v: 0, l: 'Tout' }]} />}>
    <section className="card mb-4 grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 lg:grid-cols-6">
      <Stat label="Séances" value={t.sessions} /><Stat label="Distance" value={t.kmLogs ? fNum(t.km) : null} unit="km" note={t.kmLogs ? undefined : 'saisis tes km'} /><Stat label="Course" value={fDur(t.runMin)} /><Stat label="Marche" value={fDur(t.walkMin)} /><Stat label="Renforcement" value={fDur(t.strengthMin)} /><Stat label="Effort moyen" value={t.rpe === null ? null : fNum(t.rpe)} unit="/ 10" />
      <Stat label="Poids actuel" value={fNum(kg)} unit="kg" /><Stat label="Départ" value={fNum(p.startKg)} unit="kg" /><Stat label="Objectif" value={fNum(p.goalKg)} unit="kg" /><Stat label="IMC indicatif" value={fNum(bmi(kg, p.heightCm))} /><Stat label="Eau par jour" value={h.avgMl === null ? null : fL(h.avgMl)} /><Stat label="Sommeil" value={s.avgMin === null ? null : fDur(s.avgMin)} />
    </section>
    <div className="grid gap-4 lg:grid-cols-2">
      <Card title="Temps d’activité par semaine">{t.runMin + t.walkMin ? <Chart label="Temps d’activité par semaine" data={w} stacked series={[{ key: 'walk', label: 'Marche', color: C.walk }, { key: 'run', label: 'Course', color: C.run }]} fmt={n => `${fNum(n, 0)} min`} ticks={n => fNum(n, 0)} /> : none}</Card>
      <Card title="Cardio : plus longue course">{t.longestRun ? <><Chart label="Temps de course de la meilleure séance par semaine" data={w} series={[{ key: 'long', label: 'Course sur une séance', color: C.run, kind: 'line' }]} fmt={n => `${fNum(n)} min`} ticks={n => fNum(n, 0)} />{t.paceMinKm && <p className="mt-2 text-sm text-mute">Allure moyenne des courses continues avec distance : {pace(t.paceMinKm)} min/km.</p>}</> : none}</Card>
      <Card title="Distance par semaine">{t.kmLogs ? <Chart label="Kilomètres par semaine" data={w} series={[{ key: 'km', label: 'Distance', color: C.run }]} fmt={n => `${fNum(n)} km`} ticks={n => fNum(n)} /> : <Empty>Ajoute la distance en validant une sortie pour suivre tes kilomètres.</Empty>}</Card>
      <Card title="Renforcement : volume par semaine">{t.volume ? <><Chart label="Volume de renforcement" data={w} series={[{ key: 'vol', label: 'Volume', color: C.walk }]} fmt={n => `${fNum(n, 0)} pts`} ticks={n => fNum(n, 0)} /><p className="mt-2 text-sm text-mute">Un point par répétition ou par tranche de 3 s de gainage, bonifié pour les variantes plus dures.</p></> : none}</Card>
      <Card title="Hydratation">{h.days ? <Chart label="Part de l’objectif d’eau atteinte" data={w} series={[{ key: 'water', label: 'Part de l’objectif', color: C.water }]} fmt={n => `${fNum(n, 0)} %`} refs={[{ y: 100, label: 'Objectif' }]} /> : <Empty>Les moyennes s’affichent après une journée complète.</Empty>}</Card>
      <Card title="Sommeil">{s.nights ? <><Chart label="Durée moyenne de sommeil" data={w} series={[{ key: 'sleep', label: 'Durée moyenne', color: C.sleep, kind: 'line' }]} fmt={n => fDur(n * 60)} ticks={n => `${fNum(n)} h`} domain={[0, 10]} /><p className="mt-2 text-sm text-mute">Qualité moyenne {fNum(s.quality!)}/5, {s.reached} nuits sur {s.nights} à l’objectif.</p></> : <Empty>Renseigne une nuit pour commencer.</Empty>}</Card>
      <Card title="Progression par exercice" className="lg:col-span-2">{ex.length ? <div className="grid gap-x-10 md:grid-cols-2">{ex.map(e => { const x = exById(e.id), u = x.unit === 's' ? ' s' : ''; return <div key={e.id} className="flex items-center justify-between gap-3 border-b border-line py-2.5"><div><div className="font-medium">{x.label}</div><div className="text-sm text-mute">{e.first.tier === e.best.tier ? x.tiers[e.best.tier].name : `${x.tiers[e.first.tier].name} → ${x.tiers[e.best.tier].name}`}</div></div><div className="num flex-none text-xl">{e.first.best}{u}<span className="mx-1.5 text-mute">→</span>{e.best.best}{u}</div></div> })}</div> : <Empty>Ta première et ta meilleure série de chaque exercice s’afficheront ici.</Empty>}</Card>
    </div></Page>
}
