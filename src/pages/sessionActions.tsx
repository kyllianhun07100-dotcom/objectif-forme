import { useState } from 'react'
import { addDays } from '../domain/dates'
import type { Session } from '../domain/program'
import { allSessions } from '../domain/program'
import { del, put, toast } from '../data/store'
import { useApp } from '../ui/app'
import { LogForm } from '../ui/forms'
import { Field } from '../ui/kit'

export function MoveButtons({ s, onDone }: { s: Session; onDone: () => void }) {
  const { today, weeks, d } = useApp(), [to, setTo] = useState(''), [log, setLog] = useState(false)
  if (s.status === 'done') { const l = d.logs.find(x => x.sessionId === s.id); return <button className="btn mt-4" onClick={() => { if (l) del('logs', l.id, 'Séance dévalidée'); onDone() }}>Annuler la validation</button> }
  if (s.status === 'skipped') return <button className="btn mt-4" onClick={() => { del('moves', s.id); toast('Séance rétablie'); onDone() }}>Rétablir la séance</button>
  const busy = !!to && allSessions(weeks).some(x => x.id !== s.id && x.date === to && x.status !== 'skipped')
  return <div className="mt-5 grid gap-3">
    {!s.suspended && s.date <= today && <button className="btn btn-p" onClick={() => setLog(true)}>Valider cette séance</button>}
    <Field label="Déplacer au" hint={busy ? 'Une séance est déjà prévue ce jour-là.' : undefined}>{id => <div className="flex gap-2"><input id={id} type="date" className="inp" min={today} max={addDays(today, 28)} value={to} onChange={e => setTo(e.target.value)} /><button className="btn" disabled={!to || to < today || busy} onClick={() => { put('moves', s.id, { id: s.id, to }); toast('Séance déplacée'); onDone() }}>Déplacer</button></div>}</Field>
    <button className="btn btn-g justify-self-start" onClick={() => { put('moves', s.id, { id: s.id, skipped: true }); toast('Séance annulée', 'info', () => del('moves', s.id)); onDone() }}>Annuler cette séance</button>
    {log && <LogForm draft={{ session: s }} onClose={() => setLog(false)} onSaved={onDone} />}
  </div>
}
