/* Démonstrations animées : un squelette articulé en 2D. Les segments ont une longueur fixe ; genoux et coudes
   sont déduits par géométrie (cinématique inverse), donc un membre ne s'étire jamais entre deux poses. */

export type P = [number, number]
export type Seg = 'abs' | 'chest' | 'back' | 'glute' | 'thigh' | 'shin' | 'arm' | 'fore'
/** Angles en degrés, 0 = droite, 90 = haut. n = côté proche, f = côté éloigné. */
export interface Pose { hip: P; ta: number; ub: number; head: number; hn: P; hf: P; an: P; af: P; fn: number; ff: number; cam: number }
export interface Frame { p: Pose; move: number; hold: number; c: string; bad?: boolean }
export interface Prop { k: 'chair' | 'table' | 'wall' | 'step'; x: number; y?: number }
export interface Motion { frames: Frame[]; props: Prop[]; seg: Seg[]; kneeN: 1 | -1; kneeF: 1 | -1; elbow: 1 | -1; foreLen: number; absHands: boolean }

export const LEN = { torso: 52, arm: 28, fore: 26, thigh: 42, shin: 42, foot: 14 }
export const GROUND = 190
const rad = Math.PI / 180
export const dir = (o: P, deg: number, l: number): P => [o[0] + l * Math.cos(deg * rad), o[1] - l * Math.sin(deg * rad)]

/** Articulation intermédiaire entre a et b ; si b est hors de portée, il est ramené à la longueur du membre. */
export function ik(a: P, b: P, l1: number, l2: number, side: number): { mid: P; end: P } {
  let dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || .001
  const max = l1 + l2 - .01, min = Math.abs(l1 - l2) + .01, k = d > max ? max / d : d < min ? min / d : 1
  dx *= k; dy *= k; d *= k
  const t = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - t * t)), ux = dx / d, uy = dy / d
  return { mid: [a[0] + ux * t + uy * h * side, a[1] + uy * t - ux * h * side], end: [a[0] + dx, a[1] + dy] }
}
export function solve(m: Motion, p: Pose) {
  const waist = dir(p.hip, p.ta, LEN.torso / 2), sh = dir(waist, p.ta + p.ub, LEN.torso / 2)
  const head = dir(sh, p.ta + p.ub + p.head, 21)
  const hand = (h: P): P => (m.absHands ? h : [sh[0] + h[0], sh[1] + h[1]])
  const leg = (a: P, s: number, f: number) => { const r = ik(p.hip, a, LEN.thigh, LEN.shin, s); return { knee: r.mid, ankle: r.end, toe: dir(r.end, f, LEN.foot) } }
  const arm = (h: P) => { const r = ik(sh, hand(h), LEN.arm, m.foreLen, m.elbow); return { elbow: r.mid, hand: r.end } }
  return { waist, sh, head, n: { ...leg(p.an, m.kneeN, p.fn), ...arm(p.hn) }, f: { ...leg(p.af, m.kneeF, p.ff), ...arm(p.hf) } }
}

export const duration = (m: Motion) => m.frames.reduce((s, f) => s + f.move + f.hold, 0)
export const frameStart = (m: Motion, i: number) => m.frames.slice(0, i).reduce((s, f) => s + f.move + f.hold, 0)
const ease = (t: number) => t * t * (3 - 2 * t)
/** Pose à l'instant t (secondes), en boucle. */
export function poseAt(m: Motion, time: number): { pose: Pose; i: number } {
  let t = time % duration(m)
  for (let i = 0; i < m.frames.length; i++) {
    const f = m.frames[i]
    if (t < f.move + f.hold) {
      if (t >= f.move) return { pose: f.p, i }
      const a = m.frames[(i || m.frames.length) - 1].p, k = ease(t / f.move), L = (x: number, y: number) => x + (y - x) * k, V = (x: P, y: P): P => [L(x[0], y[0]), L(x[1], y[1])], b = f.p
      return { i, pose: { hip: V(a.hip, b.hip), ta: L(a.ta, b.ta), ub: L(a.ub, b.ub), head: L(a.head, b.head), hn: V(a.hn, b.hn), hf: V(a.hf, b.hf), an: V(a.an, b.an), af: V(a.af, b.af), fn: L(a.fn, b.fn), ff: L(a.ff, b.ff), cam: L(a.cam, b.cam) } }
    }
    t -= f.move + f.hold
  }
  return { pose: m.frames[0].p, i: 0 }
}

/* ---- Construction des poses ---- */
type Q = Partial<Pose> & { h?: P; a?: P; fo?: number }
const pose = (q: Q): Pose => ({
  hip: q.hip ?? [150, 101], ta: q.ta ?? 90, ub: q.ub ?? 0, head: q.head ?? 0,
  hn: q.hn ?? q.h ?? [4, 53], hf: q.hf ?? q.h ?? [4, 53], an: q.an ?? q.a ?? [150, 184], af: q.af ?? q.a ?? [150, 184],
  fn: q.fn ?? q.fo ?? -16, ff: q.ff ?? q.fo ?? -16, cam: q.cam ?? 0,
})
const fr = (q: Q, move: number, hold: number, c: string, bad?: boolean): Frame => ({ p: pose(q), move, hold, c, ...(bad ? { bad } : {}) })
const mo = (seg: Seg[], frames: Frame[], o: Partial<Motion> = {}): Motion => ({ frames, seg, props: [], kneeN: 1, kneeF: 1, elbow: -1, foreLen: LEN.fore, absHands: false, ...o })

/** Corps gainé en ligne droite depuis les chevilles (ou les genoux). sag > 0 : bassin qui tombe. */
const plank = (ankle: P, th: number, sag = 0): Q => { const hip = dir(ankle, th, 84); return { hip: [hip[0], hip[1] + sag], ta: th + sag * 1.1, a: ankle, fo: -72, head: -4 } }
const kneePlank = (knee: P, th: number, sag = 0): Q => { const hip = dir(knee, th, 42); return { hip: [hip[0], hip[1] + sag], ta: th + sag * 1.1, a: dir(knee, 168, 41.5), fo: 150, head: -4 } }
const bridge = (up: number, ankle = 205): Q => ({ hip: [118 + 52 * Math.cos(up * rad), 181 - 52 * Math.sin(up * rad)], ta: 180 + up, head: -up, h: [53, 5], a: [ankle, 184] })
const SUP: Q = { hip: [170, 180], ta: 180 }
const TT: P = [212, 138]
const deadbug = (heel: boolean, k: number) => {
  const base: Q = { ...SUP, h: [0, -53], a: TT, fo: 40 }, ext: P = heel ? [224, 182] : [250, 166], fa = heel ? 20 : 45, over: P = heel ? [0, -53] : [-50, -8]
  return mo(['abs'], [fr(base, .8 * k, .6, 'Bas du dos plaqué au sol'), fr({ ...base, an: ext, fn: fa, hf: over }, 1.2 * k, .4, heel ? 'Pose un talon en soufflant' : 'Tends bras et jambe opposés, souffle'), fr(base, 1.2 * k, .5, 'Reviens sous contrôle'), fr({ ...base, af: ext, ff: fa, hn: over }, 1.2 * k, .4, 'Change de côté')])
}
const TABLE: Prop = { k: 'table', x: 206, y: 122 }

/** Une animation par exercice et par variante (facile, moyen, avancé). */
export const MOTIONS: Record<string, [Motion, Motion, Motion]> = {
  squat: (() => {
    const up: Q = { hip: [154, 101], ta: 89, a: [158, 184], h: [16, 48] }, dn: Q = { hip: [127, 145], ta: 54, a: [158, 184], h: [50, -6], head: 12 }
    return [
      mo(['thigh', 'glute'], [fr({ ...up }, 1.3, .7, 'Debout, pieds largeur d’épaules'), fr({ hip: [116, 138], ta: 62, a: [158, 184], h: [50, 0], head: 10 }, 1.6, .7, 'Hanches en arrière, assieds-toi doucement')], { props: [{ k: 'chair', x: 84 }] }),
      mo(['thigh', 'glute'], [fr(up, 1.1, .6, 'Pousse dans les talons, souffle'), fr(dn, 1.5, .4, 'Descends, genoux dans l’axe des pieds')]),
      mo(['thigh', 'glute'], [fr(up, .8, .5, 'Remonte franchement'), fr(dn, 3, 1, 'Descends en 3 secondes, tiens 1 seconde')]),
    ] })(),
  pompes: [
    mo(['chest', 'arm'], [fr({ ...plank([72, 174], 41), h: [210, 120] }, 1.2, .6, 'Mains sur l’appui, corps droit'), fr({ ...plank([72, 174], 29), h: [210, 120] }, 1.5, .4, 'Poitrine vers l’appui, coudes à 45°')], { absHands: true, props: [TABLE] }),
    mo(['chest', 'arm'], [fr({ ...kneePlank([102, 184], 33), h: [184, 186] }, 1.2, .6, 'Genoux au sol, bassin aligné'), fr({ ...kneePlank([102, 184], 10), h: [184, 186] }, 1.5, .4, 'Descends la poitrine près du sol')], { absHands: true }),
    mo(['chest', 'arm'], [fr({ ...plank([60, 174], 17), h: [193, 186] }, 1.1, .5, 'Bras tendus, corps en ligne droite'), fr({ ...plank([60, 174], 4), h: [193, 186] }, 1.4, .4, 'Descends d’un bloc, sans cambrer')], { absHands: true }),
  ],
  planche: [
    mo(['abs', 'glute'], [fr({ ...kneePlank([110, 184], 16), h: [226, 187] }, .8, 3, 'Serre abdos et fessiers, respire'), fr({ ...kneePlank([110, 184], 16, 9), h: [226, 187] }, 1, 1, 'À éviter : le bas du dos se creuse', true)], { absHands: true }),
    mo(['abs', 'glute'], [fr({ ...plank([62, 174], 7), h: [223, 187] }, .8, 3, 'Ligne droite de la tête aux talons'), fr({ ...plank([62, 174], 7, 11), h: [223, 187] }, 1, 1, 'À éviter : le bassin tombe', true)], { absHands: true }),
    (() => { const b: Q = { ...plank([60, 174], 17), h: [191, 186] }
      return mo(['abs', 'arm'], [fr(b, .7, .7, 'Pieds écartés, bassin immobile'), fr({ ...b, hn: [184, 146] }, .8, .4, 'Touche l’épaule opposée'), fr(b, .7, .5, 'Repose la main'), fr({ ...b, hf: [184, 146] }, .8, .4, 'Change de main')], { absHands: true }) })(),
  ],
  fentes: [
    mo(['thigh', 'glute'], [fr({ hip: [146, 110], an: [180, 184], af: [104, 176], ff: -58, h: [206, 78] }, 1.2, .6, 'Un pied devant, main sur le mur'), fr({ hip: [144, 139], an: [180, 184], af: [104, 176], ff: -58, h: [206, 92] }, 1.5, .4, 'Descends à la verticale')], { absHands: true, props: [{ k: 'wall', x: 211 }] }),
    mo(['thigh', 'glute'], [fr({ hip: [166, 101], a: [168, 184], h: [14, 36] }, .9, .5, 'Debout, buste droit'), fr({ hip: [140, 124], ta: 84, an: [168, 184], af: [98, 166], ff: -40, h: [18, 34] }, .7, 0, 'Recule un pied'), fr({ hip: [134, 141], ta: 84, an: [168, 184], af: [92, 176], ff: -58, h: [18, 34] }, .7, .5, 'Genou arrière près du sol'), fr({ hip: [140, 124], ta: 84, an: [168, 184], af: [98, 166], ff: -40, h: [18, 34] }, .7, 0, 'Pousse sur le talon avant')]),
    (() => { const s = (x: number, cam: number): Q => ({ hip: [x, 101], a: [x, 184], h: [12, 36], cam }), dn = (x: number, near: boolean, cam: number): Q => { const fwd: P = [x + 38, 184], bk: P = [x - 38, 176]; return { hip: [x, 140], h: [14, 34], cam, ...(near ? { an: fwd, af: bk, ff: -58 } : { af: fwd, an: bk, fn: -58 }) } }
      return mo(['thigh', 'glute'], [fr(s(230, 80), .001, 0, 'Buste droit, regard loin devant'), fr(s(70, -80), .001, .5, 'Buste droit, regard loin devant'), fr(dn(110, true, -40), 1.1, .3, 'Grand pas, genou au-dessus de la cheville'), fr(s(150, 0), 1, .2, 'Pousse et rassemble les pieds'), fr(dn(190, false, 40), 1.1, .3, 'Enchaîne avec l’autre jambe'), fr(s(230, 80), 1, 0, 'Pousse et rassemble les pieds')]) })(),
  ],
  climbers: (() => {
    const mk = (b: Q, k: P, sp: number, c: string, o: Partial<Motion>) => mo(['abs', 'thigh'], [fr({ ...b, an: k, fn: -50 }, .8 * sp, .25 * sp, c), fr(b, .7 * sp, .1, 'Repose le pied, dos plat'), fr({ ...b, af: k, ff: -50 }, .8 * sp, .25 * sp, 'L’autre genou'), fr(b, .7 * sp, .1, 'Repose le pied, dos plat')], { absHands: true, ...o })
    return [mk({ ...plank([72, 174], 41), h: [210, 120] }, [150, 154], 1.3, 'Genou vers la poitrine, lentement', { props: [TABLE] }), mk({ ...plank([60, 174], 17), h: [193, 186] }, [152, 174], .8, 'Genou sous la poitrine', {}), mk({ ...plank([60, 174], 17), h: [193, 186] }, [152, 174], .46, 'Rythme rapide, bassin stable', {})]
  })(),
  crunch: [
    mo(['abs'], [fr({ ...SUP, a: [222, 184], h: [-20, -8] }, 1.2, .5, 'Bas du dos au sol, inspire'), fr({ ...SUP, ub: -34, a: [222, 184], h: [-14, -18] }, 1.2, .6, 'Souffle, décolle les omoplates')]),
    (() => { const b: Q = { ...SUP, a: [222, 184], h: [-20, -8] }, u: Q = { ...SUP, ub: -38, h: [-12, -19] }
      return mo(['abs'], [fr(b, 1, .4, 'Mains aux tempes, inspire'), fr({ ...u, an: [198, 144], fn: 20, af: [222, 184] }, 1.1, .5, 'Épaule vers le genou opposé'), fr(b, 1, .4, 'Redescends doucement'), fr({ ...u, af: [198, 144], ff: 20, an: [222, 184] }, 1.1, .5, 'Change de côté')]) })(),
    mo(['abs'], [fr({ ...SUP, a: [180, 98], fo: 100, h: [53, 5] }, 1.3, .4, 'Jambes hautes, dos plaqué'), fr({ ...SUP, a: [240, 136], fo: 60, h: [53, 5] }, 2.2, .3, 'Descends lentement, sans cambrer')], { elbow: 1 }),
  ],
  pont: [
    mo(['glute', 'thigh'], [fr(bridge(0), 1.2, .5, 'Pieds à plat, bras au sol'), fr(bridge(36), 1.2, 1, 'Monte le bassin, serre les fessiers')], { elbow: 1 }),
    mo(['glute', 'thigh'], [fr(bridge(0), 1.2, .4, 'Redescends doucement'), fr(bridge(36), 1.2, 3, 'Tiens 3 secondes sans cambrer')], { elbow: 1 }),
    mo(['glute', 'thigh'], [fr(bridge(0, 196), 3, .4, 'Descends en 3 secondes'), fr(bridge(36, 196), 3, .5, 'Pieds joints, monte en 3 secondes')], { elbow: 1 }),
  ],
  lateral: (() => {
    const o: Partial<Motion> = { foreLen: 8, absHands: true }, sh: P = [198, 159], from = (g: number): Q => ({ hip: [sh[0] - 52 * Math.cos(g * rad), sh[1] + 52 * Math.sin(g * rad)], ta: g, hn: [206, 187], hf: [sh[0] - 9, sh[1] - 27] })
    const kn = (g: number): Q => ({ ...from(g), a: [66, 181], fo: 184 }), ft = (g: number): Q => ({ ...from(g), a: [64, 178], fo: 200 }), side = { ...o, kneeN: -1 as const, kneeF: -1 as const }
    return [
      mo(['abs', 'glute'], [fr(kn(21), 1, .6, 'Avant-bras et genou au sol'), fr(kn(12), 1, 2.6, 'Monte le bassin, corps aligné')], o),
      mo(['abs', 'glute'], [fr(ft(21), 1, .6, 'Appui avant-bras et pied'), fr(ft(8), 1, 2.6, 'Pousse le sol, hanche haute')], side),
      mo(['abs', 'glute'], [fr(ft(8), 1, .8, 'Hanche haute, bassin fixe'), fr({ ...ft(8), af: [70, 130], ff: 165 }, 1.2, 2, 'Lève la jambe du dessus')], side),
    ] })(),
  chaise: (() => {
    const o: Partial<Motion> = { props: [{ k: 'wall', x: 100 }] }, up: Q = { hip: [112, 103], a: [146, 184], h: [2, 53] }
    const lo: Q = { hip: [112, 142], a: [154, 184], h: [2, 53] }
    return [mo(['thigh'], [fr(up, 1.3, .6, 'Dos au mur, pieds avancés'), fr({ hip: [112, 124], a: [146, 184], h: [2, 53] }, 1.4, 2.6, 'Descends un peu et tiens, respire')], o),
      mo(['thigh'], [fr({ ...up, a: [154, 184] }, 1.3, .6, 'Dos plaqué au mur'), fr(lo, 1.6, 2.8, 'Cuisses à l’horizontale, tiens')], o),
      mo(['thigh', 'shin'], [fr(lo, .6, .8, 'Cuisses à l’horizontale'), fr({ ...lo, an: [155, 175], fn: -62 }, .6, .5, 'Décolle un talon'), fr(lo, .6, .3, 'Repose, bassin immobile'), fr({ ...lo, af: [155, 175], ff: -62 }, .6, .5, 'Décolle l’autre talon')], o)]
  })(),
  superman: [
    (() => { const b: Q = { hip: [122, 142], ta: 6, a: [80, 183], fo: 180, h: [176, 186], head: -4 }
      return mo(['back', 'glute'], [fr(b, 1, .5, 'À quatre pattes, dos plat'), fr({ ...b, hn: [226, 124], af: [40, 134], ff: 190 }, 1.2, 2, 'Bras et jambe opposés, tiens 2 secondes'), fr(b, 1, .5, 'Reviens sans bouger le dos'), fr({ ...b, hf: [226, 124], an: [40, 134], fn: 190 }, 1.2, 2, 'Change de côté')], { absHands: true }) })(),
    (() => { const b: Q = { hip: [150, 180], ta: 0, a: [66, 182], fo: 188, h: [52, 2] }
      return mo(['back', 'glute'], [fr(b, .9, .5, 'Sur le ventre, regard au sol'), fr({ ...b, ub: 9, hn: [50, -14], af: [68, 160], ff: 178 }, 1, .8, 'Lève un bras et la jambe opposée'), fr(b, .9, .4, 'Repose doucement'), fr({ ...b, ub: 9, hf: [50, -14], an: [68, 160], fn: 178 }, 1, .8, 'Change de côté')]) })(),
    mo(['back', 'glute'], [fr({ hip: [150, 180], ta: 0, a: [66, 182], fo: 188, h: [52, 2] }, 1, .5, 'Sur le ventre, regard au sol'), fr({ hip: [150, 180], ta: 0, ub: 15, head: -8, a: [69, 158], fo: 176, h: [50, -14] }, 1.1, 1, 'Lève bras et jambes de quelques centimètres')]),
  ],
  deadbug: [deadbug(true, 1), deadbug(false, 1), deadbug(false, 2.5)],
  mollets: (() => {
    const s = (up: number, g = 184): Q => ({ hip: [150, g - 83 - up], a: [150 + up * .25, g - up], fo: -16 - up * 5.5, h: [52, 4] }), wall: Partial<Motion> = { props: [{ k: 'wall', x: 212 }] }
    return [mo(['shin'], [fr(s(0), 1.4, .5, 'Une main au mur, redescends lentement'), fr(s(8), 1, .5, 'Monte sur la pointe des pieds')], wall), mo(['shin'], [fr(s(0), 1.4, .4, 'Redescends lentement'), fr(s(8), 1, 2, 'Tiens 2 secondes en haut')], wall),
      mo(['shin'], [fr({ hip: [150, 97], a: [150, 180], fo: 14, h: [52, 4] }, 1.6, .5, 'Talon sous le niveau de la marche'), fr({ hip: [152, 88], a: [154, 171], fo: -56, h: [50, 12] }, 1.2, .7, 'Monte le plus haut possible')], { props: [{ k: 'step', x: 156, y: 175 }, { k: 'wall', x: 212 }] })]
  })(),
}

/** L'erreur la plus fréquente, par exercice. */
export const AVOID: Record<string, string> = {
  squat: 'Laisser les genoux rentrer vers l’intérieur ou décoller les talons.', pompes: 'Creuser le bas du dos ou écarter les coudes à 90°.', planche: 'Retenir ta respiration ou laisser tomber le bassin.',
  fentes: 'Pencher le buste en avant ou poser brutalement le genou arrière.', climbers: 'Lever les fesses et rebondir sur les pieds.', crunch: 'Tirer sur la nuque avec les mains.', pont: 'Cambrer le dos en haut au lieu de serrer les fessiers.',
  lateral: 'Laisser l’épaule s’écraser ou la hanche redescendre.', chaise: 'Appuyer les mains sur les cuisses ou bloquer la respiration.', superman: 'Lever la tête et casser la nuque.', deadbug: 'Laisser le bas du dos se décoller du sol.', mollets: 'Redescendre d’un coup ou rouler sur l’extérieur du pied.',
}

/** Exercices au sol : le haut du cadre est vide, on peut resserrer l'image. */
export const isFloor = (m: Motion) => !m.props.length && m.frames.every(f => solve(m, f.p).head[1] > 88 && solve(m, f.p).n.toe[1] > 72)
