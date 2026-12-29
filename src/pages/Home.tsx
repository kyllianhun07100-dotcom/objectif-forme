import { useState } from 'react'
import { Droplets, Moon, Play, Scale as ScaleIcon, Utensils, Footprints, Plus, Check } from 'lucide-react'
import { addDays, fDur, fL, fLong, fNum, fWd, monday, range } from '../domain/dates'
import { currentWeek, sessionsOn, walkGoal, WEEKS, type Session } from '../domain/program'
import { hydroDay, weightAt } from '../domain/hydration'
import { sleepPlan, sleptMin } from '../domain/sleep'
import { adaptSession, coachTips, readiness } from '../domain/coach'
import { HABITS, totals } from '../domain/stats'
import { nextCycle } from '../domain/report'
import { del, put, toast, uid } from '../data/store'
import { nowTime } from '../domain/dates'
import { go, patchDay, useApp } from '../ui/app'
import { Bar, Card, CheckBtn, Field, Note, num, NumInput, Page, Rings, Row, Scale, Stat } from '../ui/kit'
import { LogForm, SleepForm, type LogDraft } from '../ui/forms'
import { Player, SessionDetail, TypeIcon } from '../ui/session'
import { C } from '../ui/charts'
import { menuOf, SLOTS } from '../domain/food'
import { Plate } from '../ui/Plate'

export const addWater = (ml: number, today: string) => { const id = uid(); put('drinks', id, { id, date: today, time: nowTime(), kind: 'eau', ml }); patchDay(today, {}); toast(`+${ml} ml d’eau`, 'ok', () => { del('drinks', id) }) }

export function Home() {
  const { d, today, weeks } = useApp()
  const [draft, setDraft] = useState<LogDraft | null>(null), [play, setPlay] = useState<Session | null>(null), [sleepOpen, setSleep] = useState(false), [full, setFull] = useState(false), [steps, setSteps] = useState<string | null>(null)
  const p = d.profile!, day = d.days[today], r = readiness(d, today), raw = sessionsOn(weeks, today)
  const planned = raw.map(s => (full ? s : adaptSession(s, r)))
  const s = planned.find(x => x.status === 'planned') ?? planned[0], adapted = !!s && !full && s !== raw.find(x => x.id === s.id)
  const h = hydroDay(d, weeks, today, today), night = d.sleeps.find(x => x.date === today), tonight = sleepPlan(d, weeks, addDays(today, 1)), week = currentWeek(weeks, today)
  const walkLog = d.logs.find(l => l.date === today && l.habit), wg = walkGoal(d, today), walkNeeded = !s || s.type === 'renfo'
  const last = weeks.at(-1), ended = last && last.end < today, upcoming = weeks.flatMap(w => w.sessions).find(x => x.date > today && x.status === 'planned')
  const kg = weightAt(d, today), target = p.goalKg, prog = p.startKg === target ? 1 : Math.max(0, Math.min(1, (p.startKg - kg) / (p.startKg - target)))
  const mon = monday(today), wt = totals(d, mon, today), wdone = weeks.flatMap(w => w.sessions).filter(x => x.date >= mon && x.date <= addDays(mon, 6) && x.status !== 'skipped')

  const menu = menuOf(d, today)
  const goals: { label: string; sub: string; on: boolean; color: string; toggle: () => void }[] = []
  if (s && !s.suspended) goals.push({ label: s.type === 'renfo' ? 'Renforcement musculaire' : s.run ? 'Course' : 'Marche (séance)', sub: `${s.title}, ${s.minutes} min`, on: s.status === 'done', color: s.type === 'renfo' ? '#c6f24e' : s.run ? C.run : C.walk,
    toggle: () => { if (s.status === 'done') { const l = d.logs.find(x => x.sessionId === s.id); if (l) del('logs', l.id, 'Séance dévalidée') } else setDraft({ session: s }) } })
  if (walkNeeded) goals.push({ label: 'Marche', sub: walkLog ? `${fNum(walkLog.walkMin)} min faites` : `${wg} min à ton rythme`, on: !!walkLog, color: C.walk, toggle: () => (walkLog ? del('logs', walkLog.id, 'Marche dévalidée') : setDraft({ type: 'marche', habit: true, walkMin: wg })) })
  goals.push({ label: 'Hydratation', sub: `${fL(h.counted)} sur ${fL(h.goal)}`, on: !!day?.hydroDone, color: C.water, toggle: () => { patchDay(today, { hydroDone: !day?.hydroDone }); if (!day?.hydroDone && h.pct < 1) toast(`Validé à ${Math.round(h.pct * 100)} % de l’objectif`, 'info') } })
  goals.push({ label: 'Sommeil', sub: night ? `${fDur(sleptMin(night))} estimées` : 'Nuit à renseigner', on: !!night && !!day?.sleepDone, color: C.sleep, toggle: () => (night ? patchDay(today, { sleepDone: !day?.sleepDone }) : setSleep(true)) })
  const done = goals.filter(g => g.on).length, pct = done / goals.length
  const moveMin = d.logs.filter(l => l.date === today).reduce((a, l) => a + l.minutes, 0), moveGoal = (s && !s.suspended ? s.minutes : 0) + (walkNeeded ? wg : 0)
  const saveSteps = () => { const n = num(steps ?? ''); if (n === null || n > 100000) return toast('Nombre de pas invalide', 'err'); patchDay(today, { steps: Math.round(n) }); setSteps(null); toast('Pas enregistrés') }

  return <Page title={p.name ? `Bonjour ${p.name}` : 'Bonjour'} sub={<>{fLong(today)}{week && ` · semaine ${week.index + 1} sur ${WEEKS}${week.deload ? ', allégée' : ''}`}</>}>
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
      <section className="card flex flex-col items-center gap-6 sm:flex-row sm:gap-8">
        <Rings items={[{ pct: moveGoal ? moveMin / moveGoal : 0, color: C.run, label: 'Mouvement' }, { pct: h.pct, color: C.water, label: 'Eau' }, { pct: night ? sleptMin(night) / night.targetMin : 0, color: C.sleep, label: 'Sommeil' }]}>
          <div><div className="num text-4xl">{done}/{goals.length}</div><div className="text-sm text-mute">validés</div></div></Rings>
        <dl className="grid w-full flex-1 gap-3">{[['Mouvement', `${fNum(moveMin, 0)} / ${moveGoal} min`, C.run], ['Eau', `${fL(h.counted)} / ${fL(h.goal)}`, C.water], ['Sommeil', night ? `${fDur(sleptMin(night))} / ${fDur(night.targetMin)}` : 'non renseigné', C.sleep]].map(([a, b, c]) => <div key={a}><dt className="flex items-center gap-2 text-sm text-mute"><i className="size-2.5 rounded-full" style={{ background: c }} />{a}</dt><dd className="num mt-1 text-2xl">{b}</dd></div>)}</dl>
      </section>

      <Card title="Objectifs du jour" action={<span className="text-sm text-mute">{Math.round(pct * 100)} %</span>}>
        <Bar pct={pct} label="Progression du jour" />
        <div className="mt-2">{goals.map(g => <div key={g.label} className="flex items-center gap-2 py-0.5"><CheckBtn on={g.on} label={`Valider : ${g.label}`} onClick={g.toggle} color={g.color} /><div className="min-w-0"><div className="font-medium">{g.label}</div><div className="text-sm text-mute">{g.sub}</div></div></div>)}</div>
      </Card>

      <Card className="lg:row-span-2" title={s ? 'Séance du jour' : 'Jour de repos'} action={s && <span className="text-sm text-mute">{s.minutes} min</span>}>
        {!s ? <><p className="text-mute">Pas de séance aujourd’hui : c’est là que ton corps progresse. Une marche tranquille suffit.</p>{upcoming && <p className="mt-3">Prochaine séance : <b>{upcoming.title}</b>, {fLong(upcoming.date).toLowerCase()}.</p>}
          {ended && <button className="btn btn-p mt-4" onClick={() => { const n = nextCycle(weeks, p, today); put('plans', n.id, n); toast('Nouveau cycle de 12 semaines créé') }}>Lancer un nouveau cycle</button>}</>
          : s.suspended ? <Note tone="warn">Séance suspendue à cause de la douleur signalée. Repos aujourd’hui.</Note> : <>
            <div className="mb-3 flex items-center gap-3"><TypeIcon type={s.type} /><div><h3 className="text-lg">{s.title}</h3><p className="text-sm text-mute">{s.goal}</p></div></div>
            {(adapted || full) && r.state !== 'ok' && <div className="mb-3"><Note tone="warn">{full ? 'Version complète choisie. Écoute-toi et arrête au moindre signal.' : <>{r.reasons.join(', ')} : séance {r.state === 'repos' ? 'remplacée par de la récupération' : 'allégée'}.</>}{s.status === 'planned' && <button className="block min-h-9 font-semibold underline" onClick={() => setFull(!full)}>{full ? 'Revenir à la version conseillée' : 'Faire la version complète'}</button>}</Note></div>}
            {s.notes.filter(n => n.startsWith('Adaptée')).map(n => <p key={n} className="mb-2 text-sm text-warn">{n}</p>)}
            <SessionDetail s={s} />
            {s.status === 'done' ? <p className="mt-4 font-medium text-accent">Séance validée. Bravo, récupère bien.</p> : <div className="mt-4 flex flex-wrap gap-2"><button className="btn btn-p flex-1" onClick={() => setPlay(s)}><Play size={18} />Démarrer</button><button className="btn flex-1" onClick={() => setDraft({ session: s })}>Déjà faite</button></div>}
          </>}
      </Card>

      <Card title="Conseils du coach">
        <div className="grid gap-2">{coachTips(d, weeks, today).map(t => <Note key={t.text} tone={t.tone}>{t.text}</Note>)}
          <p className="mt-1 font-medium">Fatigue ressentie maintenant</p><Scale label="Fatigue ressentie" value={day?.fatigue ?? null} onChange={v => { patchDay(today, { fatigue: v }); setFull(false) }} low="en forme" high="épuisé" />
          {!r.known && <p className="text-sm text-mute">Renseigne ta fatigue ou ta nuit pour que la séance s’adapte.</p>}</div>
      </Card>

      <Card title="Eau" action={<button className="btn btn-g" onClick={() => go('hydratation')}>Détail</button>}>
        <div className="flex items-end justify-between"><Stat label="Reste à boire" value={fL(h.left)} /><Droplets className="text-water" /></div><div className="my-4"><Bar pct={h.pct} color={C.water} label="Hydratation" /></div>
        <div className="grid grid-cols-3 gap-2">{[150, 250, 500].map(m => <button key={m} className="btn px-0!" onClick={() => addWater(m, today)}>+{m} ml</button>)}</div>
      </Card>

      <Card title="Cette nuit" action={<button className="btn btn-g" onClick={() => go('sommeil')}>Détail</button>}>
        <div className="grid grid-cols-3 gap-3"><Stat label="Coucher" value={(tonight.gradual?.bed ?? tonight.bed)} /><Stat label="Réveil" value={tonight.wake} /><Stat label="Durée visée" value={fDur(tonight.needMin)} /></div>
        <button className="btn mt-4 w-full" onClick={() => setSleep(true)}><Moon size={18} />{night ? 'Modifier ma dernière nuit' : 'Renseigner ma dernière nuit'}</button>
      </Card>

      <Card title="Poids" action={<button className="btn btn-g" onClick={() => go('poids')}>Me peser</button>}>
        <div className="flex items-end justify-between"><Stat label="Dernière pesée" value={fNum(kg, 2)} unit="kg" /><ScaleIcon className="text-mute" /></div><div className="my-3"><Bar pct={prog} label="Vers le poids objectif" /></div><div className="flex justify-between text-sm text-mute"><span>Départ {fNum(p.startKg)} kg</span><span>Objectif {fNum(target)} kg</span></div>
      </Card>

      <Card title="Ma semaine">
        <div className="grid grid-cols-7 gap-1 text-center text-sm">{range(mon, addDays(mon, 6)).map(x => { const ss = wdone.filter(y => y.date === x), ok = ss.some(y => y.status === 'done') || d.logs.some(l => l.date === x), miss = ss.some(y => y.status === 'missed'); return <div key={x} className="grid justify-items-center gap-1.5"><span className={x === today ? 'font-bold' : 'text-mute'}>{fWd(x).split(' ')[0].replace('.', '')}</span><i title={ok ? 'Activité faite' : miss ? 'Séance manquée' : ss.length ? 'Séance prévue' : 'Repos'} className="size-7 rounded-full border-2" style={{ background: ok ? '#c6f24e' : 'transparent', borderColor: ok ? '#c6f24e' : ss.length ? '#a0a9ab' : '#2b3035', borderStyle: miss && !ok ? 'dashed' : 'solid' }} /></div> })}</div>
        <div className="mt-5 grid grid-cols-3 gap-3"><Stat label="Séances" value={`${wdone.filter(x => x.status === 'done').length}/${wdone.length}`} /><Stat label="Course" value={fNum(wt.runMin, 0)} unit="min" /><Stat label="Marche" value={fNum(wt.walkMin, 0)} unit="min" /></div>
        <p className="mt-3 text-sm text-mute">{d.logs.filter(l => !l.habit).length} séances depuis le début.</p>
      </Card>

      <Card title={<span className="flex items-center gap-2"><Utensils size={19} />Repas du jour</span>} action={<button className="btn btn-g" onClick={() => go('repas')}>Recettes</button>}>
        <div className="mb-3 divide-y divide-line">{SLOTS.filter(x => menu[x.v]).map(x => <Row key={x.v} title={day?.meals?.[x.v]?.name ?? menu[x.v]!.name} sub={x.l} icon={<span className="w-14 flex-none"><Plate r={menu[x.v]!} /></span>} right={day?.meals?.[x.v] ? <Check size={18} className="text-accent" aria-label="Mangé" /> : undefined} onClick={() => go('repas')} />)}</div>
        <h3 className="mt-4">Habitudes du jour</h3>
        {HABITS.map(x => { const on = !!day?.habits?.includes(x.id); return <div key={x.id} className="flex items-center gap-2"><CheckBtn on={on} label={x.label} onClick={() => patchDay(today, { habits: on ? day!.habits!.filter(y => y !== x.id) : [...(day?.habits ?? []), x.id] })} /><span>{x.label}</span></div> })}
      </Card>

      <Card title={<span className="flex items-center gap-2"><Footprints size={19} />Pas</span>}>
        {steps === null ? <Row title={day?.steps !== undefined ? <span className="num text-3xl">{day.steps.toLocaleString('fr-FR')}</span> : 'Non renseignés'} sub={d.settings.stepGoal ? `Objectif : ${d.settings.stepGoal.toLocaleString('fr-FR')}` : 'Recopie le total de ton téléphone ou de ta montre.'} right={<button className="btn" onClick={() => setSteps(day?.steps ? String(day.steps) : '')}><Plus size={18} />Saisir</button>} />
          : <form className="flex items-end gap-2" onSubmit={e => { e.preventDefault(); saveSteps() }}><div className="flex-1"><Field label="Pas du jour">{id => <NumInput id={id} value={steps} onChange={setSteps} />}</Field></div><button className="btn btn-p">OK</button></form>}
        {!!d.settings.stepGoal && day?.steps !== undefined && <Bar pct={day.steps / d.settings.stepGoal} color={C.walk} label="Pas" />}
      </Card>
    </div>
    {draft && <LogForm draft={draft} onClose={() => setDraft(null)} />}{sleepOpen && <SleepForm date={today} onClose={() => setSleep(false)} />}{play && <Player session={play} onClose={() => setPlay(null)} />}
  </Page>
}
