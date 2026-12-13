import * as T from 'three'
import { joints, metrics } from './poses.js'
const V = T.Vector3,
  up = new V(0, 1, 0),
  forward = new V(-0.87, 0, 0.49),
  pi = Math.PI
const unit = new T.SphereGeometry(1, 32, 20)
const cyl = new T.CylinderGeometry(1, 1, 1, 24)
const mats = new Map()
function surface(
  color,
  metalness = 0.12,
  roughness = 0.32,
  alpha = 1,
  light = false,
) {
  const key = [color, metalness, roughness, alpha, light].join()
  if (!mats.has(key))
    mats.set(
      key,
      light
        ? new T.MeshBasicMaterial({
            color,
            transparent: alpha < 1,
            opacity: alpha,
            depthWrite: false,
            depthTest: false,
            toneMapped: false,
          })
        : new T.MeshStandardMaterial({
            color,
            metalness,
            roughness,
            transparent: alpha < 1,
            opacity: alpha,
            depthWrite: alpha >= 1,
          }),
    )
  return mats.get(key)
}
function put(g, geo, m, p) {
  const obj = new T.Mesh(geo, m)
  obj.position.copy(p)
  obj.castShadow = obj.receiveShadow = m.depthWrite
  g.add(obj)
  return obj
}
function oval(g, p, x, y, z, m, axis) {
  const obj = put(g, unit, m, p)
  obj.scale.set(x, y, z)
  if (axis) obj.quaternion.setFromUnitVectors(up, axis.clone().normalize())
  return obj
}
function ball(g, p, r, m) {
  return oval(g, p, r, r, r, m)
}
function rod(g, a, b, r, m, end = 1) {
  const geo = end === 1 ? cyl : new T.CylinderGeometry(end, 1, 1, 24)
  const obj = put(g, geo, m, a.clone().lerp(b, 0.5))
  obj.scale.set(r, a.distanceTo(b), r)
  obj.quaternion.setFromUnitVectors(up, b.clone().sub(a).normalize())
  return obj
}
const lerp = (a, b, t) => a.clone().lerp(b, t)
const steel = surface(0xbac8ce, 0.92, 0.21),
  rubber = surface(0x18262e, 0.32, 0.48),
  white = surface(0xd0dfe3, 0.34, 0.32)
export function model(o, depth, body, overlay, focus, trace = false) {
  const g = new T.Group(),
    original = joints(o.pts),
    p = {}
  const scale =
    1.06 / ((original.ka[1] + original.kb[1]) / 2 - original.head[1])
  for (const [k, [x, y, z]] of Object.entries(original)) {
    p[k] = new V(
      (x - original.hip[0]) * scale,
      (original.hip[1] - y) * scale,
      z * depth * scale,
    )
  }
  g.userData.landmarks = p
  const color = new T.Color(o.color).multiplyScalar(0.74).getHex(),
    coat = surface(color, 0.42, 0.31),
    soft = surface(color, 0.03, 0.65)
  const mid = new T.Color(color).multiplyScalar(0.3).getHex(),
    dark = surface(mid, 0.38, 0.32)
  const leg = surface(
    new T.Color(color).multiplyScalar(0.115).getHex(),
    0.04,
    0.7,
  )
  const shell = body ? soft : coat
  const spine = p.chest.clone().sub(p.hip).normalize()
  const axis = p.sb.clone().sub(p.sa).normalize()
  const across = p.hb.clone().sub(p.ha).normalize()
  const aim = new V(-0.8, -0.52, 0.31 * depth).normalize()
  const neck = lerp(p.head, p.chest, 0.72)
  const thin = trace ? 0.53 : overlay ? 0.67 : 1
  for (const [a, b] of [
    ['sa', 'sb'],
    ['hip', 'chest'],
    ['chest', 'head'],
    ['ha', 'hb'],
    ['sa', 'ea'],
    ['ea', 'wa'],
    ['wa', 'grip'],
    ['sb', 'eb'],
    ['eb', 'wb'],
    ['wb', 'grip'],
    ['ha', 'ka'],
    ['ka', 'aa'],
    ['hb', 'kb'],
    ['kb', 'ab'],
  ]) {
    const A = p[a],
      B = p[b],
      lower = /^[hk][ab]$/.test(a)
    if (!body) {
      const r = (lower ? 0.025 : a === 'hip' ? 0.027 : 0.021) * thin
      if (trace && a.startsWith('k')) {
        rod(g, A, lerp(A, B, 0.77), r, coat)
        for (let i = 0; i < 3; i++)
          rod(
            g,
            lerp(A, B, 0.8 + i * 0.07),
            lerp(A, B, 0.84 + i * 0.07),
            r * 0.8,
            coat,
          )
      } else rod(g, A, B, r, coat)
      if (!overlay && A.distanceTo(B) > 0.23) {
        for (const t of [0.15, 0.85])
          rod(g, lerp(A, B, t - 0.012), lerp(A, B, t + 0.012), r * 1.07, steel)
      }
    } else if (lower) {
      if (a[0] === 'h') {
        const ankle = p['a' + a[1]]
        const path = new T.CatmullRomCurve3([
          lerp(A, B, -0.1),
          lerp(A, B, 0.48),
          B,
          lerp(B, ankle, 0.47),
          ankle,
        ])
        const vs = [],
          ix = [],
          sides = 24
        const profile = [
          0.067, 0.092, 0.101, 0.102, 0.1, 0.096, 0.092, 0.087, 0.081, 0.08,
          0.076, 0.074, 0.076, 0.077, 0.075, 0.071, 0.066, 0.063, 0.061, 0.063,
          0.06,
        ]
        for (let j = 0; j < profile.length; j++) {
          const t = j / (profile.length - 1),
            pos = path.getPoint(t)
          const dir = path.getTangent(t),
            ex = dir
              .clone()
              .cross(new V(0, 0, 1))
              .normalize(),
            ez = dir.clone().cross(ex)
          for (let i = 0; i < sides; i++) {
            const ang = (2 * pi * i) / sides,
              r = profile[j]
            vs.push(
              ...pos
                .clone()
                .addScaledVector(ex, r * Math.cos(ang))
                .addScaledVector(ez, r * Math.sin(ang))
                .toArray(),
            )
            const l = j * sides + i,
              h = j * sides + ((i + 1) % sides)
            if (j) ix.push(l - sides, h - sides, h, l - sides, h, l)
          }
        }
        const trouser = new T.BufferGeometry()
        trouser.setAttribute('position', new T.Float32BufferAttribute(vs, 3))
        trouser.setIndex(ix)
        trouser.computeVertexNormals()
        put(g, trouser, leg, new V())
        ball(g, A, 0.1, leg)
      }
    } else if (/^[se][ab]$/.test(a)) {
      const upper = a[0] === 's'
      if (upper) {
        ball(g, A, 0.093, soft)
        rod(g, A, lerp(A, B, 0.64), 0.093, soft, 0.84)
        rod(g, lerp(A, B, 0.61), lerp(A, B, 0.66), 0.08, dark)
      }
      rod(
        g,
        upper ? lerp(A, B, 0.6) : A,
        B,
        upper ? 0.06 : 0.055,
        white,
        upper ? 0.9 : 0.59,
      )
      ball(g, B, upper ? 0.054 : 0.037, white)
    } else if (a[0] === 'w') {
      rod(g, A, B, 0.037, white)
      ball(g, B, 0.049, white)
    }
  }
  if (!body) {
    for (const k of [
      'sa',
      'sb',
      'chest',
      'hip',
      'ea',
      'eb',
      'wa',
      'wb',
      'grip',
      'ha',
      'hb',
      'ka',
      'kb',
      'aa',
      'ab',
    ]) {
      const r =
        (k === 'hip' || k === 'chest' ? 0.046 : k[0] === 'w' ? 0.031 : 0.039) *
        thin
      ball(g, p[k], r, overlay ? coat : white)
      if (!overlay)
        oval(
          g,
          p[k],
          r * 1.04,
          r * 0.56,
          r * 1.04,
          dark,
          k[0] === 'k' ? across : axis,
        )
    }
    if (!overlay)
      for (let i = 0; i < 5; i++) {
        const center = lerp(p.chest, p.hip, 0.13 + i * 0.093),
          radius = 0.168 - 0.006 * i
        const ring = put(
          g,
          new T.TorusGeometry(radius, 0.004, 8, 48),
          surface(color, 0.35, 0.28, 0.44),
          center,
        )
        const front = axis.clone().cross(spine).normalize()
        ring.quaternion.setFromRotationMatrix(
          new T.Matrix4().makeBasis(axis, front, axis.clone().cross(front)),
        )
        ring.scale.y = 0.68
      }
  } else {
    rod(g, p.chest, p.head, 0.076, white)
    oval(g, neck, 0.106, 0.051, 0.105, soft, p.head.clone().sub(p.chest))
    // Build continuous jersey rings in a local shoulder-to-pelvis frame.
    const points = [],
      indices = [],
      count = 40
    const shape = [
      [0.015, 0.184, 0.128],
      [0.085, 0.207, 0.143],
      [0.16, 0.187, 0.138],
      [0.29, 0.166, 0.125],
      [0.54, 0.184, 0.131],
      [0.76, 0.213, 0.145],
      [0.89, 0.237, 0.141],
      [1, 0.231, 0.121],
      [1.07, 0.192, 0.087],
      [1.13, 0.088, 0.075],
      [1.14, 0.001, 0.001],
    ]
    shape.forEach(([t, rx, rz], j) => {
      const a = lerp(across, axis, t).normalize(),
        f = a.clone().cross(spine).normalize()
      for (let i = 0; i < count; i++) {
        const theta = (2 * pi * i) / count
        const v = lerp(p.hip, p.chest, t)
          .addScaledVector(a, rx * Math.cos(theta))
          .addScaledVector(f, rz * Math.sin(theta))
        points.push(...v.toArray())
        if (j > 0) {
          const l = j * count + i,
            r = j * count + ((i + 1) % count)
          indices.push(l - count, l, r, r, r - count, l - count)
        }
      }
    })
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(points, 3))
    geo.setIndex(indices)
    geo.computeVertexNormals()
    put(g, geo, soft, new V())
    oval(g, p.hip, 0.146, 0.236, 0.142, leg, across)
    oval(g, lerp(p.hip, p.chest, 0.045), 0.145, 0.232, 0.146, leg, across)
  }
  // Use a small center marker so the photo remains legible.
  if (trace) ball(g, p.head, 0.026, coat)
  else
    oval(
      g,
      p.head,
      0.104 * thin,
      0.132 * thin,
      0.108 * thin,
      body ? white : dark,
      spine,
    )
  if (!overlay) {
    const cap = p.head.clone().addScaledVector(spine, 0.059)
    oval(g, cap, 0.122, 0.091, 0.123, shell, spine)
    const visor = cap
      .clone()
      .addScaledVector(aim, 0.116)
      .addScaledVector(spine, -0.012)
    oval(g, visor, 0.115, 0.012, 0.105, shell, spine)
    ball(g, cap.clone().addScaledVector(spine, 0.09), 0.012, shell)
  }
  for (const k of ['a', 'b']) {
    const ankle = p['a' + k],
      toe = p['f' + k]
    if (!trace) toe.y = -0.937
    const heel = ankle.clone()
    heel.y = toe.y
    heel.addScaledVector(forward, -0.035)
    const dir = toe.clone().sub(heel).normalize()
    if (overlay) {
      if (trace) {
        for (let i = 0; i < 4; i++)
          rod(
            g,
            lerp(ankle, toe, i / 4),
            lerp(ankle, toe, (i + 0.6) / 4),
            0.01,
            coat,
          )
      } else rod(g, ankle, toe, 0.016, coat)
      continue
    }
    const m = lerp(heel, toe, 0.51),
      l = toe.distanceTo(heel)
    for (const [d, r, mat] of [
      [0, 0.043, body ? white : dark],
      [-0.023, 0.018, shell],
    ]) {
      const shoe = oval(
        g,
        m.clone().add(new V(0, d, 0)),
        0.063,
        r,
        l * 0.61,
        mat,
      )
      shoe.rotation.y = Math.atan2(dir.x, dir.z)
    }
    oval(g, lerp(ankle, m, 0.32), 0.062, 0.065, 0.066, body ? white : coat)
  }
  const handle = lerp(p.grip, p.heel, -0.114)
  rod(g, handle, p.heel, 0.009, overlay ? coat : steel, 0.68)
  rod(
    g,
    handle,
    lerp(handle, p.heel, 0.235),
    0.016,
    overlay ? coat : rubber,
    0.79,
  )
  rod(g, p.heel, p.toe, 0.022, overlay ? coat : steel, 1.42)
  if (!overlay) {
    const face = lerp(p.heel, p.toe, 0.57)
    oval(
      g,
      face,
      0.017,
      p.heel.distanceTo(p.toe) * 0.62,
      0.034,
      steel,
      p.toe.clone().sub(p.heel),
    )
    for (let i = 1; i < 5; i++)
      ball(g, lerp(handle, p.grip, i / 5), 0.017, coat)
    // Small contact marker on the turf
    for (const [radius, w] of [
      [0.51, 0.003],
      [0.495, 0.001],
    ]) {
      const ring = put(
        g,
        new T.RingGeometry(radius - w, radius, 120),
        surface(color, 0.2, 0.4, 0.49),
        new V(0, -0.974, 0),
      )
      ring.rotation.x = -pi / 2
    }
  }
  if (focus >= 0) {
    const [, a, b, axisName] = metrics[focus],
      A = p[a],
      B = p[b]
    const ink = surface(color, 0, 0, 0.96, true),
      reference = surface(0xffffff, 0, 0, 0.72, true)
    const D =
      axisName === 'H' ? new V(1, 0, 0) : new V(0, Math.sign(B.y - A.y), 0)
    const C = A.clone().addScaledVector(D, A.distanceTo(B))
    for (let i = 0; i < 20; i += 2)
      rod(
        g,
        lerp(A, C, i / 20),
        lerp(A, C, (i + 1) / 20),
        0.004,
        reference,
      ).renderOrder = 4
    rod(g, A, B, 0.011, ink).renderOrder = 5
    for (const end of [A, B]) {
      ball(g, end, 0.028, ink).renderOrder = 6
      ball(g, end, 0.013, reference).renderOrder = 7
    }
  }
  if (overlay && !trace) {
    g.traverse((obj) => {
      if (obj.material?.depthTest)
        obj.material = surface(color, 0.15, 0.35, 0.68)
    })
  }
  if (trace) {
    const ink = new T.MeshStandardMaterial({
      color: o.color,
      emissive: 0x095f44,
      roughness: 0.4,
      transparent: true,
      depthWrite: false,
    })
    g.userData.ink = ink
    g.traverse((obj) => {
      if (obj.material?.depthTest) obj.material = ink
    })
  }
  return g
}
export function disposeModel(g) {
  g.userData.ink?.dispose()
  g.traverse((o) => {
    if (o.geometry && o.geometry !== unit && o.geometry !== cyl)
      o.geometry.dispose()
  })
  g.removeFromParent()
}
