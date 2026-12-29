import { FOODS, type Food, type Recipe } from '../domain/recipes'

const rnd = (seed: string) => { let a = [...seed].reduce((x, c) => (Math.imul(x, 31) + c.charCodeAt(0)) >>> 0, 11); return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }
const dark = 'rgba(40,20,10,.28)'
function Bit({ s, c }: { s: Food['shape']; c: string }) {
  if (s === 'meat') return <g><rect x="-11" y="-4.5" width="22" height="10" rx="4" fill={dark} transform="translate(1 1.5)" /><rect x="-11" y="-5" width="22" height="10" rx="4" fill={c} /><path d="M-6-3L-3 3M0-3L3 3M6-3L8 2" stroke={dark} strokeWidth="1.4" /></g>
  if (s === 'fish') return <g><rect x="-19" y="-9" width="38" height="20" rx="7" fill={dark} transform="translate(1 2)" /><rect x="-19" y="-10" width="38" height="20" rx="7" fill={c} /><path d="M-10-8Q-6 0-10 8M-1-9Q3 0-1 9M8-8Q12 0 8 8" stroke="#fff" strokeOpacity=".55" strokeWidth="1.6" fill="none" /></g>
  if (s === 'shrimp') return <g fill="none" strokeLinecap="round"><path d="M-6 5A8 8 0 1 1 6 6" stroke={c} strokeWidth="6" /><path d="M-6-1L-3 1M0-5V-2M6-1L3 1" stroke="#fff" strokeOpacity=".7" strokeWidth="1.3" /><path d="M7 6L11 9M6 7L7 11" stroke="#e0623a" strokeWidth="2.6" /></g>
  if (s === 'egg') return <g><ellipse rx="14" ry="12" fill="#fffdf6" /><circle r="6" fill={c} /><circle cx="-2" cy="-2" r="1.6" fill="#fff" opacity=".7" /></g>
  if (s === 'leaf') return <g><path d="M-10 4C-8-7 4-10 11-4C8 6-2 9-10 4Z" fill={c} /><path d="M-9 4Q0 0 9-3" stroke="#fff" strokeOpacity=".35" strokeWidth="1.2" fill="none" /></g>
  if (s === 'slice') return <g><circle r="7.5" fill={dark} cx=".8" cy="1.2" /><circle r="7.5" fill={c} /><circle r="4.4" fill="#fff" opacity=".28" /></g>
  return <rect x="-4.5" y="-4.5" width="9" height="9" rx="2.4" fill={c} stroke={dark} strokeWidth=".7" />
}
/** Dessin du plat à partir de ses vrais ingrédients. */
export function Plate({ r }: { r: Recipe }) {
  const g = rnd(r.id), tops = r.ing.map(([k]) => FOODS[k] as Food).filter(f => f.shape !== 'none').sort((a, b) => (a.shape === 'leaf' ? 0 : 1) - (b.shape === 'leaf' ? 0 : 1)).slice(0, 5), start = g() * 360
  const N = { meat: 3, fish: 1, shrimp: 3, egg: 1, leaf: 5, slice: 4, cube: 6, none: 0 }
  const broth = r.base === 'soupe' ? '#c98d45' : r.base === 'bol' ? '#f4efe4' : '#e9e4da', bowl = r.style === 'asie' ? '#2f5d73' : r.style === 'italie' ? '#8a3f34' : r.style === 'france' ? '#3d5a86' : '#5b5470'
  const dry = r.base === 'bol' && !r.ing.some(([k]) => ['skyr', 'lait', 'coco'].includes(k))
  return <svg viewBox="0 0 160 120" className="block w-full rounded-xl bg-[#262b30]" aria-hidden><g transform="translate(80 60)">
    <ellipse cy="5" rx="54" ry="53" fill="#000" opacity=".3" /><circle r="53" fill={bowl} /><circle r="49.5" fill="#fff" opacity=".16" /><circle r="46" fill={dry ? '#dcd6ca' : broth} />
    {(r.base === 'nouilles' || r.base === 'soupe') && <g fill="none" stroke={r.style === 'italie' ? '#f0cf7a' : '#f6ecd0'} strokeWidth="3" strokeLinecap="round">{Array.from({ length: 15 }, (_, i) => { const a = g() * 6.3, d = g() * 20, x = Math.cos(a) * d, y = Math.sin(a) * d, w = 9 + g() * 9; return <path key={i} d={`M${x - w} ${y}q${w / 2} ${-w} ${w} 0t${w} 0`} transform={`rotate(${g() * 180} ${x} ${y})`} stroke={i % 3 ? undefined : '#d9b768'} /> })}</g>}
    {r.base === 'riz' && <g><circle r="30" fill="#fbfaf5" />{Array.from({ length: 46 }, (_, i) => { const a = g() * 6.3, d = Math.sqrt(g()) * 30; return <ellipse key={i} rx="3" ry="1.3" fill={i % 2 ? '#fff' : '#dcd8cb'} transform={`translate(${Math.cos(a) * d} ${Math.sin(a) * d}) rotate(${g() * 180})`} /> })}</g>}
    {r.base === 'pain' && <g><rect x="-30" y="-19" width="60" height="38" rx="15" fill="#b9793a" /><rect x="-26" y="-15" width="52" height="30" rx="12" fill="#efcf98" /></g>}
    {tops.map((f, i) => { const a = (start + i * 360 / tops.length) * Math.PI / 180, R = tops.length === 1 ? 0 : 27, n = N[f.shape]
      return <g key={i} transform={`translate(${Math.cos(a) * R} ${Math.sin(a) * R})`}>{Array.from({ length: n }, (_, k) => { const b = k / n * 6.3 + g(), d = n === 1 ? 0 : 8 + g() * 2; return <g key={k} transform={`translate(${Math.cos(b) * d} ${Math.sin(b) * d}) rotate(${n === 1 ? g() * 40 - 20 : g() * 180})`}><Bit s={f.shape} c={f.color} /></g> })}</g> })}
  </g></svg>
}
