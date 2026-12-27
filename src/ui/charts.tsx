import { useState, type ReactNode } from 'react'
import { Bar, BarChart, CartesianGrid, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Table2 } from 'lucide-react'

export interface Series { key: string; label: string; color: string; kind?: 'bar' | 'line'; faint?: boolean }
type Datum = Record<string, string | number | null | undefined>
const AX = { stroke: '#a0a9ab', fontSize: 13, tickLine: false, axisLine: false } as const

/** Graphique unique de l'application : barres et/ou courbe sur un seul axe, infobulle, légende, et vue tableau. */
export function Chart({ data, series, fmt, refs = [], height = 220, stacked, domain, label, ticks }: {
  data: Datum[]; series: Series[]; fmt: (n: number) => string; refs?: { y: number; label: string }[]; height?: number; stacked?: boolean
  domain?: [number | 'auto' | ((n: number) => number), number | 'auto' | ((n: number) => number)]; label: string; ticks?: (n: number) => string
}) {
  const [table, setTable] = useState(false)
  const bars = series.filter(s => s.kind !== 'line'), Comp = bars.length === series.length ? BarChart : ComposedChart
  return <figure className="m-0">
    <figcaption className="mb-2 flex min-h-11 flex-wrap items-center justify-between gap-x-4 text-sm text-mute">
      <span className="flex flex-wrap gap-x-4 gap-y-1">{series.length > 1 && series.map(s => <span key={s.key} className="flex items-center gap-1.5"><i className={s.kind === 'line' ? 'h-0.5 w-4' : 'size-2.5 rounded-sm'} style={{ background: s.color, opacity: s.faint ? .5 : 1 }} />{s.label}</span>)}
        {refs.map(r => <span key={r.label} className="flex items-center gap-1.5"><i className="w-4 border-t-2 border-dashed border-mute" />{r.label} : {fmt(r.y)}</span>)}</span>
      <button className="icon -mr-2 ml-auto" aria-pressed={table} aria-label={table ? 'Voir le graphique' : 'Voir en tableau'} title={table ? 'Voir le graphique' : 'Voir en tableau'} onClick={() => setTable(!table)}><Table2 size={18} /></button>
    </figcaption>
    {table ? <div className="max-h-72 overflow-auto" tabIndex={0}><table className="w-full text-sm"><caption className="sr-only">{label}</caption><thead><tr className="text-left text-mute"><th className="py-1.5 font-medium">Période</th>{series.map(s => <th key={s.key} className="py-1.5 text-right font-medium">{s.label}</th>)}</tr></thead>
      <tbody>{data.map((d, i) => <tr key={i} className="border-t border-line"><td className="py-1.5">{d.full ?? d.x}</td>{series.map(s => <td key={s.key} className="py-1.5 text-right tabular-nums">{d[s.key] == null ? '–' : fmt(Number(d[s.key]))}</td>)}</tr>)}</tbody></table></div>
      : <div role="img" aria-label={label} style={{ height }}><ResponsiveContainer width="100%" height="100%"><Comp data={data} margin={{ top: 8, right: 4, bottom: 0, left: 0 }} barCategoryGap="28%">
        <CartesianGrid vertical={false} stroke="#2b3035" /><XAxis dataKey="x" {...AX} minTickGap={14} /><YAxis {...AX} width={46} tickFormatter={ticks ?? fmt} domain={domain ?? [0, 'auto']} tickCount={4} allowDecimals />
        <Tooltip cursor={{ fill: '#ffffff0d', stroke: '#596167' }} isAnimationActive={false} content={p => <Tip {...(p as unknown as TipProps)} series={series} fmt={fmt} />} />
        {series.map((s, i) => s.kind === 'line'
          ? <Line key={s.key} dataKey={s.key} stroke={s.color} strokeWidth={2} strokeOpacity={s.faint ? .5 : 1} dot={{ r: s.faint ? 3 : data.length < 32 ? 4 : 0, fill: s.color, stroke: '#15181b', strokeWidth: 2, fillOpacity: s.faint ? .6 : 1 }} activeDot={{ r: 6 }} connectNulls isAnimationActive={false} />
          : <Bar key={s.key} dataKey={s.key} fill={s.color} maxBarSize={26} stackId={stacked ? 'a' : undefined} stroke="#15181b" strokeWidth={stacked ? 2 : 0} radius={!stacked || i === bars.length - 1 ? [4, 4, 0, 0] : 0} isAnimationActive={false} />)}
        {refs.map(r => <ReferenceLine key={r.label} y={r.y} stroke="#a0a9ab" strokeDasharray="5 5" ifOverflow="extendDomain" />)}
      </Comp></ResponsiveContainer></div>}
  </figure>
}
interface TipProps { active?: boolean; payload?: { payload: Datum }[] }
function Tip({ active, payload, series, fmt }: TipProps & { series: Series[]; fmt: (n: number) => string }): ReactNode {
  const d = payload?.[0]?.payload
  if (!active || !d) return null
  return <div className="rounded-xl border border-line bg-up px-3 py-2 text-sm shadow-xl"><div className="mb-1 text-mute">{d.full ?? d.x}</div>
    {series.map(s => <div key={s.key} className="flex items-center gap-2"><i className="size-2.5 rounded-sm" style={{ background: s.color }} />{s.label}<b className="ml-auto pl-3 tabular-nums">{d[s.key] == null ? '–' : fmt(Number(d[s.key]))}</b></div>)}</div>
}
export const C = { walk: '#1fa65a', water: '#3987e5', run: '#d95926', sleep: '#9085e9' }
