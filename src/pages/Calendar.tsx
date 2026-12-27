import { useState } from 'react'
import { ChevronLeft, ChevronRight, Droplets, Moon, Plus } from 'lucide-react'
import { DOW_ORDER, DOW_SHORT, addDays, fDur, fL, fLong, fMonth, monday, monthEnd, monthOf, monthStart, nextMonth, prevMonth, range } from '../domain/dates'
import { allSessions } from '../domain/program'
import { hydroDay } from '../domain/hydration'
import { sleptMin } from '../domain/sleep'
import { useApp } from '../ui/app'
import { Card, Modal, Page, Row } from '../ui/kit'
import { LogForm, SleepForm, type LogDraft } from '../ui/forms'
import { TYPE_COLOR, TypeIcon } from '../ui/session'
import { C } from '../ui/charts'
import { MoveButtons } from './sessionActions'
import { STATUS } from './Program'
import { summary } from './Training'

export function Calendar() {
  const { d, today, weeks } = useApp()
  const [ym, setYm] = useState(monthOf(today)), [sel, setSel] = useState(today), [draft, setDraft] = useState<LogDraft | null>(null), [night, setNight] = useState(false), [open, setOpen] = useState<string | null>(null)
  const from = monday(monthStart(ym)), end = monthEnd(ym), days = range(from, addDays(monday(end), 6)), all = allSessions(weeks), by = (x: string) => all.filter(s => s.date === x && s.status !== 'skipped')
  const h = hydroDay(d, weeks, sel, today), sl = d.sleeps.find(s => s.date === sel), logs = d.logs.filter(l => l.date === sel), ses = by(sel).filter(s => s.status !== 'done'), cur = all.find(s => s.id === open)
  return <Page title="Calendrier"><div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
    <section className="card px-3! sm:px-5!"><div className="mb-3 flex items-center justify-between"><button className="icon" aria-label="Mois précédent" onClick={() => setYm(prevMonth(ym))}><ChevronLeft /></button><h2>{fMonth(ym)}</h2><button className="icon" aria-label="Mois suivant" onClick={() => setYm(nextMonth(ym))}><ChevronRight /></button></div>
      <div className="grid grid-cols-7 gap-1 text-center text-sm text-mute">{DOW_ORDER.map(k => <span key={k}>{DOW_SHORT[k]}</span>)}</div>
      <div className="mt-1 grid grid-cols-7 gap-1">{days.map(x => { const out = monthOf(x) !== ym, ss = by(x), lg = d.logs.filter(l => l.date === x), s = d.sleeps.some(y => y.date === x), w = hydroDay(d, weeks, x, today).pct >= 1
        return <button key={x} aria-label={fLong(x)} aria-pressed={x === sel} onClick={() => setSel(x)} className={`flex min-h-16 flex-col items-center gap-1 rounded-xl border-2 py-1.5 hover:bg-up ${x === sel ? 'border-accent' : 'border-transparent'} ${out ? 'opacity-35' : ''} ${x === today ? 'bg-up' : ''}`}><span className={x === today ? 'font-bold text-accent' : ''}>{Number(x.slice(8))}</span><span className="flex h-3 items-center gap-1">{ss.filter(y => y.status !== 'done').map(y => <i key={y.id} className="size-2.5 rounded-full border-2" style={{ borderColor: TYPE_COLOR[y.type], opacity: y.status === 'missed' ? .4 : 1 }} />)}{lg.slice(0, 2).map(l => <i key={l.id} className="size-2.5 rounded-full" style={{ background: TYPE_COLOR[l.type] }} />)}</span><span className="flex h-3 gap-1">{w && <i className="h-1 w-3 rounded-full" style={{ background: C.water }} />}{s && <i className="h-1 w-3 rounded-full" style={{ background: C.sleep }} />}</span></button> })}</div>
      <p className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-sm text-mute"><span><i className="mr-1.5 inline-block size-2.5 rounded-full border-2 border-mute" />prévue</span><span><i className="mr-1.5 inline-block size-2.5 rounded-full bg-mute" />faite</span><span><i className="mr-1.5 inline-block h-1 w-3 rounded-full align-middle" style={{ background: C.water }} />eau à l’objectif</span><span><i className="mr-1.5 inline-block h-1 w-3 rounded-full align-middle" style={{ background: C.sleep }} />nuit saisie</span></p></section>
    <Card title={fLong(sel)}>{ses.map(s => <Row key={s.id} icon={<TypeIcon type={s.type} size={40} />} title={s.title} sub={`${s.minutes} min, ${STATUS[s.status].toLowerCase()}`} onClick={() => setOpen(s.id)} />)}{logs.map(l => <Row key={l.id} icon={<TypeIcon type={l.type} size={40} />} title={l.title} sub={summary(l)} onClick={() => setDraft({ log: l })} />)}{!ses.length && !logs.length && <p className="py-2 text-mute">Aucune activité.</p>}
      {sel <= today && <><Row icon={<Droplets className="mx-2 text-water" />} title={h.total ? `${fL(h.counted)} sur ${fL(h.goal)}` : 'Aucune boisson saisie'} /><Row icon={<Moon className="mx-2 text-sleep" />} title={sl ? fDur(sleptMin(sl)) : 'Nuit non renseignée'} sub={sl ? `Qualité ${sl.quality}/5` : undefined} onClick={() => setNight(true)} /><button className="btn mt-3 w-full" onClick={() => setDraft({ date: sel })}><Plus size={18} />Ajouter une activité</button></>}</Card>
  </div>{draft && <LogForm draft={draft} onClose={() => setDraft(null)} />}{night && <SleepForm date={sel} onClose={() => setNight(false)} />}{cur && <Modal title={cur.title} onClose={() => setOpen(null)}><p>{cur.goal}</p><MoveButtons s={cur} onDone={() => setOpen(null)} /></Modal>}</Page>
}
