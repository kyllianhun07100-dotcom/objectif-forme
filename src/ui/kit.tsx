import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { AlertTriangle, Check, ChevronRight, Info, X } from 'lucide-react'
import { dropToast, useStore } from '../data/store'

export const Page = ({ title, sub, action, children }: { title: string; sub?: ReactNode; action?: ReactNode; children: ReactNode }) => (
  <div className="rise">
    <header className="mb-6 flex flex-wrap items-end justify-between gap-3"><div><h1>{title}</h1>{sub && <p className="mt-1 text-mute">{sub}</p>}</div>{action}</header>
    {children}
  </div>
)
export const Card = ({ title, action, children, className = '' }: { title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) => (
  <section className={`card ${className}`}>
    {title && <div className="mb-4 flex min-h-8 items-center justify-between gap-2"><h2>{title}</h2>{action}</div>}
    {children}
  </section>
)
export const Stat = ({ label, value, unit, note }: { label: string; value: ReactNode; unit?: string; note?: ReactNode }) => (
  <div className="min-w-0">
    <div className="text-sm text-mute">{label}</div>
    <div className="num mt-1 text-[1.9rem]">{value ?? '–'}{unit && value != null && <span className="ml-1 text-lg text-mute">{unit}</span>}</div>
    {note && <div className="mt-1 text-sm text-mute">{note}</div>}
  </div>
)
export const Empty = ({ children, action }: { children: ReactNode; action?: ReactNode }) => (
  <div className="flex flex-col items-start gap-3 py-2 text-mute"><p>{children}</p>{action}</div>
)
export const Note = ({ tone = 'info', children }: { tone?: 'info' | 'warn' | 'good'; children: ReactNode }) => {
  const I = tone === 'warn' ? AlertTriangle : tone === 'good' ? Check : Info
  return <div role={tone === 'warn' ? 'alert' : undefined} className="flex gap-3 rounded-2xl bg-up px-4 py-3 text-[.95rem]">
    <I size={19} className={`mt-0.5 flex-none ${tone === 'warn' ? 'text-warn' : tone === 'good' ? 'text-accent' : 'text-mute'}`} aria-hidden /><div className="min-w-0">{children}</div></div>
}
export const Row = ({ icon, title, sub, right, onClick }: { icon?: ReactNode; title: ReactNode; sub?: ReactNode; right?: ReactNode; onClick?: () => void }) => {
  const c = <>{icon}<div className="min-w-0 flex-1 text-left"><div className="font-medium">{title}</div>{sub && <div className="text-sm text-mute">{sub}</div>}</div>{right}</>
  return onClick ? <button className="-mx-2 flex w-[calc(100%+1rem)] items-center gap-3 rounded-xl px-2 py-2.5 hover:bg-up" onClick={onClick}>{c}{!right && <ChevronRight size={18} className="text-mute" />}</button>
    : <div className="flex items-center gap-3 py-2.5">{c}</div>
}

/** Case de validation manuelle. */
export const CheckBtn = ({ on, label, onClick, color = 'var(--color-accent)' }: { on: boolean; label: string; onClick: () => void; color?: string }) => (
  <button role="checkbox" aria-checked={on} aria-label={label} onClick={onClick} className="grid size-11 flex-none place-items-center rounded-full hover:bg-up">
    <span className="grid size-7 place-items-center rounded-full border-2 transition-colors" style={{ borderColor: on ? color : '#596167', background: on ? color : 'transparent' }}>{on && <Check size={17} strokeWidth={3} color="#0d0f11" />}</span>
  </button>
)

export function Field({ label, hint, error, children }: { label: string; hint?: ReactNode; error?: string | null; children: (id: string) => ReactNode }) {
  const id = useId()
  return <div><label htmlFor={id} className="mb-1.5 block font-medium">{label}</label>{children(id)}{hint && !error && <p className="mt-1 text-sm text-mute">{hint}</p>}{error && <p className="mt-1 text-sm text-bad" role="alert">{error}</p>}</div>
}
/** Champ numérique acceptant la virgule décimale. */
export function NumInput({ id, value, onChange, unit, placeholder, invalid, label }: { id?: string; value: string; onChange: (v: string) => void; unit?: string; placeholder?: string; invalid?: boolean; label?: string }) {
  return <div className="relative"><input id={id} aria-label={label} className="inp" style={unit ? { paddingRight: 24 + unit.length * 9 } : undefined} inputMode="decimal" autoComplete="off" value={value} placeholder={placeholder} aria-invalid={invalid}
    onChange={e => onChange(e.target.value.replace(/[^\d.,]/g, ''))} />{unit && <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-mute">{unit}</span>}</div>
}
export const num = (s: string): number | null => { const n = Number(s.replace(',', '.')); return s.trim() && Number.isFinite(n) ? n : null }

export function Choice<T extends string | number>({ value, options, onChange, label, multi }: { value: T | T[] | null; options: { v: T; l: string }[]; onChange: (v: T) => void; label: string; multi?: boolean }) {
  const on = (v: T) => (Array.isArray(value) ? value.includes(v) : value === v)
  return <div role={multi ? 'group' : 'radiogroup'} aria-label={label} className="flex flex-wrap gap-2">
    {options.map(o => <button type="button" key={o.v} className="chip" {...(multi ? { 'aria-pressed': on(o.v) } : { role: 'radio', 'aria-checked': on(o.v) })} onClick={() => onChange(o.v)}>{o.l}</button>)}
  </div>
}
export function Scale({ value, onChange, max = 5, low, high, label }: { value: number | null; onChange: (v: number) => void; max?: number; low: string; high: string; label: string }) {
  return <div><div role="radiogroup" aria-label={label} className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${max > 5 ? 5 : max}, minmax(0,1fr))` }}>
    {Array.from({ length: max }, (_, i) => i + 1).map(n => <button type="button" key={n} role="radio" aria-checked={value === n} className="chip px-0!" onClick={() => onChange(n)}>{n}</button>)}
  </div><div className="mt-1 flex justify-between text-sm text-mute"><span>1 = {low}</span><span>{max} = {high}</span></div></div>
}
export const Switch = ({ on, onChange, label, sub }: { on: boolean; onChange: (v: boolean) => void; label: string; sub?: string }) => (
  <button type="button" role="switch" aria-checked={on} onClick={() => onChange(!on)} className="flex w-full items-center justify-between gap-4 py-2 text-left">
    <span><span className="font-medium">{label}</span>{sub && <span className="block text-sm text-mute">{sub}</span>}</span>
    <span className={`relative h-7 w-12 flex-none rounded-full transition-colors ${on ? 'bg-accent' : 'bg-[#454c52]'}`}><span className={`absolute left-1 top-1 size-5 rounded-full transition-transform ${on ? 'translate-x-5 bg-on' : 'bg-ink'}`} /></span>
  </button>
)

export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { const el = ref.current!; if (!el.open) el.showModal(); document.body.style.overflow = 'hidden'; return () => { document.body.style.overflow = '' } }, [])
  return <dialog ref={ref} aria-label={title} onCancel={e => { e.preventDefault(); onClose() }}
    className={`rise fixed bottom-0 top-auto m-0 max-h-[92dvh] w-full max-w-none overflow-y-auto overscroll-contain rounded-t-3xl bg-card p-5 text-ink sm:inset-0 sm:m-auto sm:h-fit sm:rounded-3xl sm:p-6 ${wide ? 'sm:max-w-2xl' : 'sm:max-w-md'}`}
    style={{ paddingBottom: 'max(20px, env(safe-area-inset-bottom))' }}>
    <div className="mb-4 flex items-center justify-between gap-2"><h2>{title}</h2><button className="icon -mr-2" aria-label="Fermer" onClick={onClose}><X size={20} /></button></div>
    {children}
  </dialog>
}
export function Confirm({ title, text, action, onOk, onClose }: { title: string; text: string; action: string; onOk: () => void; onClose: () => void }) {
  return <Modal title={title} onClose={onClose}><p className="mb-5 text-mute">{text}</p><div className="flex justify-end gap-2"><button className="btn" onClick={onClose}>Annuler</button><button className="btn bg-bad! text-on!" onClick={() => { onOk(); onClose() }}>{action}</button></div></Modal>
}
export function Toasts() {
  const ts = useStore(s => s.toasts)
  return <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-24 z-50 flex flex-col items-center gap-2 px-4 md:bottom-8">
    {ts.map(t => <div key={t.id} className="rise pointer-events-auto flex max-w-md items-center gap-3 rounded-2xl bg-ink px-4 py-2.5 font-medium text-on shadow-xl">
      {t.tone === 'err' ? <AlertTriangle size={18} /> : t.tone === 'ok' ? <Check size={18} /> : <Info size={18} />}<span>{t.text}</span>
      {t.undo && <button className="min-h-9 px-2 font-bold underline" onClick={() => { t.undo!(); dropToast(t.id) }}>Annuler</button>}</div>)}
  </div>
}

/** Anneaux concentriques du jour. */
export function Rings({ items, size = 216, children }: { items: { pct: number; color: string; label: string }[]; size?: number; children?: ReactNode }) {
  const w = 15, gap = 4
  return <div className="relative flex-none" style={{ width: size, height: size }}>
    <svg viewBox={`0 0 ${size} ${size}`} role="img" aria-label={items.map(i => `${i.label} ${Math.round(i.pct * 100)} %`).join(', ')}>
      {items.map((it, i) => { const r = size / 2 - w / 2 - i * (w + gap), c = 2 * Math.PI * r, p = Math.min(1, it.pct)
        return <g key={it.label} transform={`rotate(-90 ${size / 2} ${size / 2})`} fill="none" strokeWidth={w}>
          <circle cx={size / 2} cy={size / 2} r={r} stroke={it.color} opacity=".2" />
          {p > 0 && <circle cx={size / 2} cy={size / 2} r={r} stroke={it.color} strokeLinecap="round" strokeDasharray={`${p * c} ${c}`} style={{ transition: 'stroke-dasharray .6s ease' }} />}</g> })}
    </svg>
    <div className="absolute inset-0 grid place-items-center text-center">{children}</div>
  </div>
}
export const Bar = ({ pct, color = 'var(--color-accent)', label }: { pct: number; color?: string; label: string }) => (
  <div role="progressbar" aria-label={label} aria-valuenow={Math.round(Math.min(1, pct) * 100)} aria-valuemin={0} aria-valuemax={100} className="h-2 overflow-hidden rounded-full bg-line"><div className="h-full rounded-full transition-[width] duration-500" style={{ width: `${Math.min(100, pct * 100)}%`, background: color }} /></div>
)
export function useNow(active: boolean, ms = 250) { const [n, s] = useState(Date.now); useEffect(() => { if (!active) return; s(Date.now()); const i = setInterval(() => s(Date.now()), ms); return () => clearInterval(i) }, [active, ms]); return n }
