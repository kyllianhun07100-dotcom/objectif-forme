import { describe, expect, it } from 'vitest'
import { EXERCISES } from '../src/domain/exercises'
import { AVOID, duration, GROUND, LEN, MOTIONS, poseAt, solve } from '../src/domain/motion'

const dist = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1])
describe('démonstrations animées', () => {
  it('existent pour chaque variante, avec un conseil', () => { for (const e of EXERCISES) { expect(MOTIONS[e.id], e.id).toHaveLength(3); expect(AVOID[e.id]).toBeTruthy() } })
  it('membres de longueur constante, au-dessus du sol, dans le cadre, sans saut', () => {
    for (const [id, ms] of Object.entries(MOTIONS)) ms.forEach((m, tier) => {
      let prev: ReturnType<typeof solve> | null = null
      for (let t = 0; t < duration(m); t += 1 / 30) {
        const { pose } = poseAt(m, t), s = solve(m, pose), at = `${id} ${tier} t=${t.toFixed(2)}`
        for (const l of [s.n, s.f]) {
          expect(dist(pose.hip, l.knee), at).toBeCloseTo(LEN.thigh, 1); expect(dist(l.knee, l.ankle), at).toBeCloseTo(LEN.shin, 1); expect(dist(s.sh, l.elbow), at).toBeCloseTo(LEN.arm, 1)
          for (const p of [l.knee, l.ankle, l.toe, l.elbow, l.hand]) { expect(p[1], at).toBeLessThan(GROUND + 5); expect(p[0] - pose.cam, at).toBeGreaterThan(20); expect(p[0] - pose.cam, at).toBeLessThan(280) }
        }
        expect(s.head[1], at).toBeGreaterThan(4)
        if (prev && !(id === 'fentes' && tier === 2)) for (const k of ['knee', 'elbow', 'hand', 'ankle'] as const) { expect(dist(prev.n[k], s.n[k]), `${at} ${k}`).toBeLessThan(22); expect(dist(prev.f[k], s.f[k]), `${at} ${k}`).toBeLessThan(22) }
        prev = s
      }
    })
  })
})
