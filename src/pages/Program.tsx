import { useState } from 'react'
import { fLong, fNum, fShort, fWd } from '../domain/dates'
import { allSessions, currentWeek, proposeReorg, RUN_STAGES, type Session, type WeekInfo } from '../domain/program'
import { putMany, toast } from '../data/store'
import { go, useApp } from '../ui/app'
import { Card, Modal, Note, Page } from '../ui/kit'
import { SessionDetail, TypeIcon } from '../ui/session'
import { MoveButtons } from './sessionActions'

export const STATUS = { done: 'Faite', missed: 'Manquée', planned: 'À venir', skipped: 'Annulée' } as const
export const applyReorg = (r: ReturnType<typeof proposeReorg>) => {
  putMany([...r.moves.map(m => ({ col: 'moves' as const, id: m.session.id, data: { id: m.session.id, to: m.to } })), ...r.drop.map(s => ({ col: 'moves' as const, id: s.id, data: { id: s.id, skipped: true } }))]); toast('Semaine réorganisée')
}
export function ReorgCard() {
  const { today, weeks } = useApp(), r = proposeReorg(weeks, today)
  if (!r.moves.length && !r.drop.length) return null
  return <Card title="Des séances ont été manquées" className="mb-4"><ul className="mb-4 grid gap-1">{r.moves.map(m => <li key={m.session.id}>{m.session.title} du {fShort(m.session.date)} : déplacée au <b>{fLong(m.to).toLowerCase()}</b></li>)}{r.drop.map(s => <li key={s.id} className="text-mute">{s.title} du {fShort(s.date)} : abandonnée, pour garder du repos</li>)}</ul><button className="btn btn-p" onClick={() => applyReorg(r)}>Réorganiser ma semaine</button></Card>
}

export function Program() {
  const { today, weeks } = useApp(), cur = currentWeek(weeks, today)
  const [open, setOpen] = useState<Session | null>(null)
  const plan = weeks.at(-1)?.plan, list = weeks.filter(w => w.plan.id === plan?.id), past = weeks.filter(w => w.plan.id !== plan?.id)
  const s = open && allSessions(weeks).find(x => x.id === open.id)
  return <Page title="Programme" sub="12 semaines qui montent par petits paliers, avec une semaine allégée sur quatre." action={<button className="btn" onClick={() => go('profil')}>Ajuster jours et durée</button>}>
    <ReorgCard />
    <Ladder list={list} cur={cur} />
    <div className="mt-4 grid gap-3">{list.filter(w => w.end >= today).map(w => <Week key={w.start} w={w} cur={w === cur} onOpen={setOpen} />)}</div>
    {list.some(w => w.end < today) && <details className="mt-6"><summary className="min-h-11 text-mute">Semaines terminées ({list.filter(w => w.end < today).length})</summary><div className="mt-2 grid gap-3">{list.filter(w => w.end < today).reverse().map(w => <Week key={w.start} w={w} cur={false} onOpen={setOpen} />)}</div></details>}
    {past.length > 0 && <details className="mt-6"><summary className="min-h-11 text-mute">Cycles précédents ({past.length} semaines)</summary><div className="mt-2 grid gap-3">{past.map(w => <Week key={w.start} w={w} cur={false} onOpen={setOpen} />)}</div></details>}
    {s && <Modal title={s.title} onClose={() => setOpen(null)}><p className="mb-1 text-mute">{fLong(s.date)}, {s.minutes} min. {STATUS[s.status]}.</p><p className="mb-3">{s.goal}</p>{s.notes.map(n => <p key={n} className="mb-2 text-sm text-warn">{n}</p>)}{s.suspended ? <Note tone="warn">Suspendue : douleur forte signalée.</Note> : <SessionDetail s={s} />}<MoveButtons s={s} onDone={() => setOpen(null)} /></Modal>}
  </Page>
}
/** Temps de course par séance, semaine après semaine. */
function Ladder({ list, cur }: { list: WeekInfo[]; cur: WeekInfo | null }) {
  const tot = (w: WeekInfo) => { const r = w.sessions.filter(s => s.run).map(s => s.run!.run * s.run!.reps); return r.length ? Math.max(...r) : 0 }
  const max = Math.max(...list.map(tot), 1)
  if (max <= 1) return null
  return <Card title="Temps de course par séance"><div className="flex h-40 items-end gap-1.5" role="img" aria-label={list.map(w => `Semaine ${w.index + 1} : ${tot(w)} minutes`).join(', ')}>{list.map(w => <div key={w.start} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1"><span className="num text-sm">{fNum(tot(w), 0)}</span><div className="w-full max-w-10 rounded-t" style={{ height: `${(tot(w) / max) * 72}%`, background: '#d95926', opacity: w === cur ? 1 : w.deload ? .4 : .65 }} /><span className={`text-sm ${w === cur ? 'font-bold' : 'text-mute'}`}>{w.index + 1}</span></div>)}</div><p className="mt-3 text-sm text-mute">En minutes, par semaine. Les semaines à venir supposent que les précédentes se passent bien : elles se recalculent chaque semaine selon tes résultats.</p></Card>
}
function Week({ w, cur, onOpen }: { w: WeekInfo; cur: boolean; onOpen: (s: Session) => void }) {
  const [r, k, n] = RUN_STAGES[w.run], done = w.sessions.filter(s => s.status === 'done').length
  return <details open={cur} className="card py-3!"><summary className="flex min-h-11 list-none flex-wrap items-center justify-between gap-x-4 [&::-webkit-details-marker]:hidden"><span className="font-num text-xl font-semibold">Semaine {w.index + 1}{cur && <span className="ml-2 rounded-full bg-accent px-2.5 py-0.5 text-sm text-on">en cours</span>}{w.deload && <span className="ml-2 rounded-full bg-up px-2.5 py-0.5 text-sm text-mute">allégée</span>}</span><span className="text-sm text-mute">{fShort(w.start)} – {fShort(w.end)} · {done}/{w.sessions.length}</span></summary>
    <p className="mt-1 text-sm text-mute">{w.sessions.some(s => s.run) ? `Palier de course : ${k ? `${n} × ${fNum(r)} min, marche ${fNum(k)} min` : `${r} min continues`}. ` : ''}{w.verdict && w.verdict.reason}</p>
    <div className="mt-2 divide-y divide-line">{w.sessions.map(s => <button key={s.id} className="flex w-full items-center gap-3 py-2.5 text-left hover:opacity-85" onClick={() => onOpen(s)}><TypeIcon type={s.type} size={40} /><span className="min-w-0 flex-1"><span className={`font-medium ${s.status === 'skipped' ? 'line-through' : ''}`}>{s.title}</span><span className="block text-sm text-mute">{fWd(s.date)}, {s.minutes} min</span></span><span className={`text-sm ${s.status === 'done' ? 'font-semibold text-accent' : 'text-mute'}`}>{s.suspended && s.status !== 'done' ? 'Suspendue' : STATUS[s.status]}</span></button>)}</div>
  </details>
}
