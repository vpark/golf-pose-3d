// Manual landmarks. x across and y down in the source plane, z toward the viewer.
// A and B denote the screen-left and screen-right chains in the original view.
// z is an illustrative prior, never measured. Feet are schematic.
export const poses = [
  {
    name: 'Jason',
    color: 0x54efc3,
    pts: {
      head: [177, 456, 84],
      sa: [199, 510, 94],
      sb: [250, 459, -2],
      ea: [248, 561, 110],
      eb: [299, 530, 44],
      wa: [305, 609, 109],
      wb: [321, 591, 92],
      grip: [319, 617, 117],
      heel: [292, 715, 283],
      toe: [269, 706, 273],
      ha: [263, 622, 27],
      hb: [310, 610, -27],
      ka: [259, 715, 42],
      kb: [312, 715, -15],
      aa: [259, 827, 31],
      ab: [317, 827, -30],
      fa: [218, 843, 49],
      fb: [276, 843, -13],
    },
  },
  {
    name: 'Pro',
    color: 0xffab67,
    pts: {
      head: [721, 344, 98],
      sa: [752, 415, 110],
      sb: [804, 356, -2],
      ea: [798, 483, 129],
      eb: [851, 434, 51],
      wa: [855, 532, 125],
      wb: [868, 507, 109],
      grip: [870, 542, 134],
      heel: [825, 700, 299],
      toe: [798, 700, 287],
      ha: [820, 533, 34],
      hb: [879, 519, -34],
      ka: [798, 647, 64],
      kb: [852, 649, -1],
      aa: [818, 790, 38],
      ab: [873, 790, -37],
      fa: [755, 814, 58],
      fb: [818, 814, -15],
    },
  },
]
export const midpoint = (a, b) => a.map((x, i) => (x + b[i]) / 2)
export function joints(p) {
  const hip = midpoint(p.ha, p.hb),
    chest = midpoint(p.sa, p.sb)
  return { ...p, hip, chest }
}
export const torso = (p) =>
  Math.hypot(p.hip[0] - p.chest[0], p.hip[1] - p.chest[1])
export const metrics = [
  ['Torso lean', 'chest', 'hip', 'V'],
  ['Shoulder tilt', 'sa', 'sb', 'H'],
  ['Head to hips', 'head', 'hip', 'V'],
  ['Lower shoulder to wrist', 'sa', 'wa', 'V'],
  ['Higher shoulder to wrist', 'sb', 'wb', 'V'],
  ['Left thigh', 'ka', 'ha', 'V'],
  ['Right thigh', 'kb', 'hb', 'V'],
  ['Shaft lean', 'heel', 'grip', 'V'],
]
export function measure(p, [, a, b, axis]) {
  const dx = p[b][0] - p[a][0],
    dy = p[b][1] - p[a][1]
  return (
    (Math.atan2(
      axis === 'V' ? dx : -dy,
      axis === 'V' ? Math.abs(dy) : Math.abs(dx),
    ) *
      180) /
    Math.PI
  )
}
export function compare(
  pair = poses.map((o) => joints(o.pts)),
  tolerance = 10,
) {
  const rows = metrics.map((m) => {
    const [a, b] = pair.map((p) => measure(p, m))
    return { a, b, gap: Math.abs(a - b) }
  })
  const mean = rows.reduce((sum, r) => sum + r.gap, 0) / rows.length
  const hits = rows.filter((r) => r.gap <= tolerance).length
  return { rows, mean, hits, score: (100 * hits) / rows.length }
}

export function sensitivity(n = 10000) {
  let seed = 47
  const random = () => (seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296
  const scores = [],
    means = []
  for (let i = 0; i < n; i++) {
    const pair = poses.map(({ pts }, index) => {
      const p = {}
      for (const [name, [x, y, z]] of Object.entries(pts)) {
        const r =
          (['ha', 'hb', 'sa', 'sb', 'ka', 'kb'].includes(name) ? 7 : 4) *
          (index ? 1.15 : 1)
        const theta = 2 * Math.PI * random(),
          d = r * Math.sqrt(random())
        p[name] = [x + d * Math.cos(theta), y + d * Math.sin(theta), z]
      }
      return joints(p)
    })
    const { score, mean } = compare(pair)
    scores.push(score)
    means.push(mean)
  }
  const range = (xs) => {
    xs.sort((a, b) => a - b)
    return [0.05, 0.5, 0.95].map((t) => xs[Math.floor(t * n)])
  }
  return { score: range(scores), gap: range(means) }
}
