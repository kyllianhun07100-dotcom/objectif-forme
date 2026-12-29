import { GROUND, isFloor, poseAt, solve, type Motion, type P, type Prop, type Seg } from '../domain/motion'

/* Personnage dessiné en volumes autour du squelette. Convention : « avant » = côté où regarde le corps. */
const SKIN = { a: '#dca27c', b: '#b97c58' }, SKINF = { a: '#a8785c', b: '#8a5f48' }
const SHIRT = { a: '#e6ebec', b: '#b6c0c4' }, SHIRTF = { a: '#a3adb1', b: '#8c979c' }
const SHORT = { a: '#3b5568', b: '#2b4051' }, SHORTF = { a: '#2a3d4b', b: '#223340' }
const HOT = '#ff7433', LIME = '#c6f24e'

type Stop = [t: number, front: number, back: number]
/** Courbe fermée lisse passant par tous les points. */
function smooth(p: P[]): string {
  const n = p.length, f = (x: number) => x.toFixed(1)
  let d = `M${f(p[0][0])} ${f(p[0][1])}`
  for (let i = 0; i < n; i++) { const a = p[(i + n - 1) % n], b = p[i], c = p[(i + 1) % n], e = p[(i + 2) % n]
    d += `C${f(b[0] + (c[0] - a[0]) / 6)} ${f(b[1] + (c[1] - a[1]) / 6)} ${f(c[0] - (e[0] - b[0]) / 6)} ${f(c[1] - (e[1] - b[1]) / 6)} ${f(c[0])} ${f(c[1])}` }
  return d + 'Z'
}
type Line = (t: number) => { p: P; f: P }
/** Volume le long d'un axe, avec une largeur différente devant et derrière. */
const ribbon = (at: Line, st: Stop[]): string => smooth([...st.map(([t, w]): P => { const { p, f } = at(t); return [p[0] + f[0] * w, p[1] + f[1] * w] }), ...[...st].reverse().map(([t, , w]): P => { const { p, f } = at(t); return [p[0] - f[0] * w, p[1] - f[1] * w] })])
const seg = (a: P, b: P, side: number): Line => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, u: P = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], f: P = [u[1] * side, -u[0] * side]; return t => ({ p: [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], f }) }
const curve = (a: P, m: P, b: P): Line => t => { const k = 1 - t, c: P = [2 * m[0] - (a[0] + b[0]) / 2, 2 * m[1] - (a[1] + b[1]) / 2]
  const p: P = [k * k * a[0] + 2 * k * t * c[0] + t * t * b[0], k * k * a[1] + 2 * k * t * c[1] + t * t * b[1]], dx = 2 * k * (c[0] - a[0]) + 2 * t * (b[0] - c[0]), dy = 2 * k * (c[1] - a[1]) + 2 * t * (b[1] - c[1]), l = Math.hypot(dx, dy) || 1
  return { p, f: [-dy / l, dx / l] } }

const THIGH: Stop[] = [[-.06, 7, 8], [.12, 9.6, 10], [.4, 9.6, 8.8], [.75, 7.2, 6.6], [1.04, 5, 4.6]]
const SHIN: Stop[] = [[-.06, 5, 4.4], [.1, 6, 6.2], [.32, 5, 7.8], [.62, 4, 5.2], [.88, 3.3, 3.6], [1.04, 3.2, 3.6]]
const UPPER: Stop[] = [[-.12, 5, 5], [.12, 6.4, 6.2], [.5, 5.6, 5.8], [.85, 4.3, 4.6], [1.06, 3.6, 3.8]]
const FORE: Stop[] = [[-.08, 3.6, 3.8], [.2, 5, 4.6], [.6, 3.7, 3.6], [1.02, 2.6, 2.6]]
const TORSO: Stop[] = [[-.1, 7.5, 9], [.06, 9.6, 11.5], [.3, 9.2, 8.6], [.5, 9.4, 7.8], [.76, 12, 10.4], [.94, 9.4, 9.8], [1.07, 4.5, 6]]
const part = (st: Stop[], from: number, to: number, grow = 0): Stop[] => { const at = (t: number): Stop => { let i = st.findIndex(s => s[0] >= t); if (i <= 0) i = i < 0 ? st.length - 1 : 1; const a = st[i - 1], b = st[i], k = (t - a[0]) / (b[0] - a[0]); return [t, a[1] + (b[1] - a[1]) * k + grow, a[2] + (b[2] - a[2]) * k + grow] }; return [at(from), ...st.filter(s => s[0] > from + .04 && s[0] < to - .04).map(([t, f, b]): Stop => [t, f + grow, b + grow]), at(to)] }
/** Bande d'ombre du côté arrière. */
const shade = (st: Stop[]): Stop[] => st.map(([t, , b]) => [t, -b * .35, b])

const Vol = ({ at, st, c }: { at: Line; st: Stop[]; c: { a: string; b: string } }) => <><path d={ribbon(at, st)} fill={c.a} /><path d={ribbon(at, shade(st))} fill={c.b} opacity=".75" /></>
const Hem = ({ at, c }: { at: Line; c: string }) => { const { p, f } = at(.54), [[, a, b]] = part(THIGH, .54, .9, .7); return <path d={`M${p[0] + f[0] * a} ${p[1] + f[1] * a}L${p[0] - f[0] * b} ${p[1] - f[1] * b}`} stroke={c} strokeWidth="2" strokeLinecap="round" /> }
const Glow = ({ at, st, id }: { at: Line; st: Stop[]; id: string }) => <path d={ribbon(at, st)} fill={HOT} opacity=".88" filter={`url(#${id})`} />

function Shoe({ ankle, toe, knee, far }: { ankle: P; toe: P; knee: P; far: boolean }) {
  const l = Math.hypot(toe[0] - ankle[0], toe[1] - ankle[1]), u0: P = [(toe[0] - ankle[0]) / l, (toe[1] - ankle[1]) / l]
  const s = u0[1] * (knee[0] - ankle[0]) - u0[0] * (knee[1] - ankle[1]) > 0 ? 1 : -1, r = -16 * s * Math.PI / 180
  const u: P = [u0[0] * Math.cos(r) - u0[1] * Math.sin(r), u0[0] * Math.sin(r) + u0[1] * Math.cos(r)], n: P = [u[1] * s, -u[0] * s]
  const t = `matrix(${[...u, ...n, ...ankle].map(x => x.toFixed(3)).join(' ')})`
  return <g transform={t}><path d="M-4.6 4.5C-6.5 1-7.5-4-6.8-7.6L15-7.6C16.6-5.6 15.4-3.4 12.4-2.4C9-1.4 7-.2 5 3.2L4.2 5Z" fill={far ? '#8fae3c' : LIME} /><path d="M-4.6 4.5L4.2 5L4.4 2.6L-5.4 2.2Z" fill={far ? '#9aa3a6' : '#f4f6f5'} /><path d="M3.6-1.6L7.6-1M2.4-3.4L6-2.9" stroke={far ? '#6d8330' : '#7f9b2c'} strokeWidth="1" strokeLinecap="round" /><path d="M-7.2-7.4H15.4C16.2-8.6 15.4-10 14-10H-5.8C-7.4-10-8-8.6-7.2-7.4Z" fill={far ? '#aab2b4' : '#f8faf9'} /></g>
}
function Hand({ from, at, flat, far }: { from: P; at: P; flat: boolean; far: boolean }) {
  const a = flat ? 0 : Math.atan2(at[1] - from[1], at[0] - from[0]) * 180 / Math.PI, c = far ? SKINF : SKIN
  return <g transform={`translate(${at[0].toFixed(1)} ${at[1].toFixed(1)}) rotate(${a.toFixed(1)})${flat ? ' translate(1 3)' : ''}`}><path d="M-3-2.7C0-3.6 5-3.3 8.6-1.8C10.4-1 10.4.9 8.6 1.5C5 2.8 0 3.2-3 2.6Z" fill={c.a} /><path d="M1 1.4C3 3.4 5 4 6.2 3.2C6.8 2.4 5.4 1.4 4 .6Z" fill={c.b} /></g>
}
function Head({ at, up, front, face }: { at: P; up: P; front: P; face: boolean }) {
  const t = `matrix(${[...front, ...up, ...at].map(x => x.toFixed(3)).join(' ')})`, hair = '#3a2a22'
  if (face) return <g transform={t}><ellipse cx="-9" cy="-.5" rx="1.8" ry="2.8" fill={SKIN.b} /><ellipse cx="9" cy="-.5" rx="1.8" ry="2.8" fill={SKIN.b} /><path d="M-9 3C-9 9-5 13 0 13S9 9 9 3C9-4 6-11.5 0-11.5S-9-4-9 3Z" fill={SKIN.a} /><path d="M-9.4 2C-11 10-6 16 0 16S11 10 9.4 2C8.6 5 7.6 7.4 5.4 8C2 9-4 8-6 7.6C-8 7-8.6 4.6-9.4 2Z" fill={hair} /><path d="M-5.4 3H-2.4M2.4 3H5.4" stroke={hair} strokeWidth="1.1" strokeLinecap="round" /><circle cx="-3.8" cy=".8" r="1.05" fill="#231c19" /><circle cx="3.8" cy=".8" r="1.05" fill="#231c19" /><path d="M0 1L-.9-3H.8" fill="none" stroke={SKIN.b} strokeWidth="1" strokeLinecap="round" /><path d="M-2.8-6.2Q0-7.8 2.8-6.2" fill="none" stroke="#8e4f3f" strokeWidth="1.2" strokeLinecap="round" /></g>
  return <g transform={t}><path d="M-7-6C-10 0-10.5 9-3 12.5C3 14.5 8.4 11.5 8.7 6.5C8.7 5 8.2 3.6 8.8 2.2L11.2-1.1C11.4-2.2 10-2.6 9.2-2.8L9.8-4.5L9-5.6L9.6-6.9C9.8-8.6 9-11 6.5-11.3C3-11.4-1-9.4-2.6-7Z" fill={SKIN.a} /><path d="M9.8-4.7Q8-5.2 6.8-4.7" fill="none" stroke="#8e4f3f" strokeWidth="1" strokeLinecap="round" /><path d="M8.8 8C9.4 13 3 16.8-3 15C-11.4 13.2-12.8 4-9.2-3.6C-8.2-5-6.6-4.8-6-3.2C-5.6-.4-3.8.6-3.4 3C-3 5.4-1 6.6 1 7C4 7.6 6 9 8.8 8Z" fill={hair} /><ellipse cx="-2.8" cy="-.8" rx="2" ry="2.8" fill={SKIN.a} stroke={SKIN.b} strokeWidth=".9" /><path d="M5 4.4Q6.8 5.2 8.2 4.2" fill="none" stroke={hair} strokeWidth="1.1" strokeLinecap="round" /><ellipse cx="6.7" cy="2.1" rx=".95" ry="1.2" fill="#231c19" /></g>
}

const hash = (m: Motion, crop?: boolean) => `mv${m.frames.length}${m.seg.join('')}${crop ? 'c' : ''}`
/** Dessine une pose. Les muscles travaillés apparaissent en orange. */
export function Figure({ m, time, crop }: { m: Motion; time: number; crop?: boolean }) {
  const { pose, i } = poseAt(m, time), s = solve(m, pose), hot = (g: Seg) => m.seg.includes(g), bad = m.frames[i].bad, id = hash(m, crop), floor = isFloor(m)
  const torso = curve(pose.hip, s.waist, s.sh), top = torso(1), hl = Math.hypot(s.head[0] - s.sh[0], s.head[1] - s.sh[1]), up: P = [(s.head[0] - s.sh[0]) / hl, (s.head[1] - s.sh[1]) / hl], front: P = [-up[1], up[0]]
  const leg = (o: typeof s.n, far: boolean, side: number) => { const th = seg(pose.hip, o.knee, side), sh = seg(o.knee, o.ankle, side), sk = far ? SKINF : SKIN, dim = far ? .5 : 1
    return <g><Vol at={sh} st={SHIN} c={sk} /><Vol at={th} st={THIGH} c={sk} /><circle cx={o.knee[0]} cy={o.knee[1]} r="4.7" fill={sk.a} />
      <path d={ribbon(sh, part(SHIN, .74, .98, .5))} fill={far ? '#9aa3a6' : '#f4f6f5'} /><Shoe ankle={o.ankle} toe={o.toe} knee={o.knee} far={far} />
      {hot('thigh') && <g opacity={dim}><Glow id={id} at={th} st={[[.5, 5, 1], [.62, 7, 0], [.8, 6, 0], [.94, 4, 0]]} /></g>}
      <Vol at={th} st={part(THIGH, -.06, .56, 1.3)} c={far ? SHORTF : SHORT} /><Hem at={th} c={far ? '#7f9b3b' : LIME} />
      {hot('thigh') && <g opacity={dim * .8}><Glow id={id} at={th} st={[[.1, 5, 0], [.25, 8.6, -1], [.42, 8.6, -1], [.52, 7.6, 0]]} /></g>}
      {hot('shin') && <g opacity={dim}><Glow id={id} at={sh} st={[[.06, -1, 4], [.2, 0, 6.4], [.36, 0, 6.8], [.55, -1, 4.6]]} /></g>}</g> }
  const arm = (o: typeof s.n, far: boolean) => { const side = -m.elbow, a = seg(s.sh, o.elbow, side), f = seg(o.elbow, o.hand, side), sk = far ? SKINF : SKIN, flat = m.absHands && (o.hand[1] > 176 || m.props.some(p => p.k === 'table'))
    return <g><Vol at={a} st={UPPER} c={sk} /><Hand from={o.elbow} at={o.hand} flat={flat} far={far} />{m.foreLen > 12 && <Vol at={f} st={FORE} c={sk} />}<circle cx={o.elbow[0]} cy={o.elbow[1]} r="3.7" fill={sk.a} />
      {hot('arm') && <g opacity={far ? .5 : 1}><Glow id={id} at={a} st={[[.42, 0, 4], [.6, 0, 5], [.8, 0, 4], [.92, -1, 3]]} /></g>}<Vol at={a} st={part(UPPER, -.12, .48, 1.2)} c={far ? SHIRTF : SHIRT} /></g> }
  const xs = [s.head, pose.hip, s.n.knee, s.f.knee, s.n.toe, s.f.toe, ...(m.absHands ? [s.n.hand] : [])].filter(p => p[1] > 120 || !floor).map(p => p[0]), x0 = Math.min(...xs) - 8, x1 = Math.max(...xs) + 8, y = GROUND + 4
  return <svg viewBox={crop && floor ? '20 62 260 144' : '20 -6 260 212'} className="block w-full" aria-hidden>
    <defs><filter id={id} x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="1.3" /></filter><filter id={`${id}s`} x="-20%" y="-200%" width="140%" height="500%"><feGaussianBlur stdDeviation="3" /></filter>
      <linearGradient id={`${id}b`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#39444c" /><stop offset="1" stopColor="#232b31" /></linearGradient></defs>
    <rect x="20" y="-6" width="260" height="212" fill={`url(#${id}b)`} />
    <g transform={`translate(${-pose.cam} 0)`}>
      {Array.from({ length: 10 }, (_, k) => <path key={k} d={`M${-200 + k * 80} -10V${y}`} stroke="#ffffff" strokeOpacity=".035" strokeWidth="1.5" />)}
      <rect x="-300" y={y} width="1000" height="30" fill="#171c20" />{m.props.map(p => <Thing key={p.k} p={p} />)}
      {floor && <rect x="26" y={y - 1.5} width="248" height="5" rx="2.5" fill="#4d8f86" />}
      <ellipse cx={(x0 + x1) / 2} cy={y + 1} rx={(x1 - x0) / 2} ry="3.4" fill="#000" opacity=".5" filter={`url(#${id}s)`} />
      {arm(s.f, true)}{leg(s.f, true, m.kneeF)}
      <path d={ribbon(seg(s.sh, s.head, -1), [[-.1, 5, 6], [.3, 4.6, 5], [.75, 4.4, 4.6]])} fill={SKIN.b} /><Head at={[s.head[0] + top.f[0] * 1.5, s.head[1] + top.f[1] * 1.5]} up={up} front={front} face={m.foreLen < 12} />
      <Vol at={torso} st={TORSO} c={SHIRT} />
      {hot('abs') && <Glow id={id} at={torso} st={[[.2, 6.5, -1], [.34, 8, -2], [.52, 8.4, -2], [.66, 9, -4]]} />}
      {hot('chest') && <Glow id={id} at={torso} st={[[.62, 8, -2], [.72, 11, -2], [.86, 10, -1], [.94, 7, 0]]} />}
      {hot('back') && <Glow id={id} at={torso} st={[[.2, -2, 7], [.4, -2, 6.4], [.64, -2, 7.6], [.86, -2, 8]]} />}
      {leg(s.n, false, m.kneeN)}<path d={ribbon(torso, part(TORSO, -.1, .17, 1.2))} fill={SHORT.a} />
      {hot('glute') && <Glow id={id} at={torso} st={[[-.12, -1, 7], [-.02, 0, 10.6], [.1, -1, 10.6], [.18, -2, 8]]} />}
      {arm(s.n, false)}
      {bad && <g><circle cx={pose.hip[0]} cy={pose.hip[1]} r="19" fill="none" stroke="#ff5b4d" strokeWidth="3" strokeDasharray="7 5" /></g>}
    </g></svg>
}
function Thing({ p }: { p: Prop }) {
  const y = GROUND + 4
  if (p.k === 'wall') { const l = p.x < 150, x = l ? p.x - 200 : p.x; return <><rect x={x} y="-10" width="200" height={y + 10} fill="#58656e" /><rect x={x} y={y - 9} width="200" height="9" fill="#74828b" /><path d={`M${p.x} -10V${y}`} stroke="#8b99a2" strokeWidth="2" /></> }
  if (p.k === 'step') return <><rect x={p.x} y={p.y! + 7} width="130" height={y - p.y! - 7} fill="#a5764c" /><rect x={p.x - 2} y={p.y! + 5} width="132" height="5" rx="1.5" fill="#c99762" /></>
  const wood = '#b98855', dark = '#8d6540'
  if (p.k === 'chair') return <g><rect x={p.x + 34} y="152" width="5" height={y - 152} fill={dark} /><rect x={p.x} y="92" width="6" height={y - 92} rx="2" fill={wood} /><rect x={p.x - 1} y="92" width="8" height="34" rx="3" fill="#c99762" /><rect x={p.x} y="149" width="46" height="7" rx="3" fill="#c99762" /></g>
  return <g><rect x={p.x + 6} y={p.y! + 8} width="7" height={y - p.y! - 8} fill={dark} /><rect x={p.x - 8} y={p.y! + 3} width="110" height="8" rx="3" fill="#c99762" /></g>
}
