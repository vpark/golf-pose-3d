import * as T from 'three'
const V = T.Vector3,
  pi = Math.PI
// A 6 x 6 x 6 m diffuse enclosure. Solve radiosity between patches with
// cosine-weighted area factors, then project the radiance into an HDR probe.
export function roomProbe(N = 12, width = 512) {
  const wall = [],
    area = 36 / N ** 2
  for (let side = 0; side < 6; side++) {
    const axis = side % 3,
      sign = side < 3 ? 1 : -1
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++) {
        const p = new V().setComponent(axis, 3 * sign)
        p.setComponent((axis + 1) % 3, (6 * (i + 0.5)) / N - 3)
        p.setComponent((axis + 2) % 3, (6 * (j + 0.5)) / N - 3)
        const n = new V().setComponent(axis, -sign)
        const rho =
          side === 4
            ? [0.055, 0.18, 0.11]
            : side === 1
              ? [0.5, 0.53, 0.55]
              : [0.17, 0.21, 0.22]
        let emit = [0, 0, 0]
        if (side === 1 && Math.abs(p.x) < 2 && Math.abs(p.z) < 1)
          emit = [6, 7, 8]
        if (side === 3 && p.y > -0.6 && p.y < 2.6 && Math.abs(p.z - 1) < 0.6)
          emit = [22, 20, 16]
        if (side === 0 && p.y > -0.8 && p.y < 2 && Math.abs(p.z + 1.5) < 0.4)
          emit = [8, 16, 23]
        if (side === 5 && p.y > 1.45 && p.y < 2.1) emit = [7, 10, 11]
        wall.push({ p, n, rho, emit, L: emit, F: new Float32Array(N * N * 6) })
      }
  }
  const ray = new V()
  for (const a of wall) {
    let sum = 0
    wall.forEach((b, i) => {
      ray.subVectors(b.p, a.p)
      const d = ray.lengthSq()
      if (d > 0)
        sum += a.F[i] =
          (Math.max(0, -ray.dot(a.n) * ray.dot(b.n)) * area) / (pi * d * d)
    })
    for (let i = 0; i < wall.length; i++) a.F[i] /= sum
  }
  for (let k = 0; k < 4; k++) {
    for (const a of wall) {
      const next = a.emit.slice()
      for (let i = 0; i < wall.length; i++) {
        const f = a.F[i]
        if (!f) continue
        const l = wall[i].L
        for (let c = 0; c < 3; c++) next[c] += a.rho[c] * f * l[c]
      }
      a.next = next
    }
    for (const a of wall) a.L = a.next
  }
  const height = width / 2,
    map = new Uint16Array(width * height * 4)
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const theta = 2 * pi * ((x + 0.5) / width - 0.5),
        phi = pi * ((y + 0.5) / height - 0.5)
      ray.set(
        Math.cos(theta) * Math.cos(phi),
        Math.sin(phi),
        Math.sin(theta) * Math.cos(phi),
      )
      let axis = 0
      for (let i = 1; i < 3; i++)
        if (Math.abs(ray.getComponent(i)) > Math.abs(ray.getComponent(axis)))
          axis = i
      const v = ray.getComponent(axis),
        side = axis + (v < 0 ? 3 : 0)
      const index = (k) =>
        ((ray.getComponent((axis + k) % 3) / Math.abs(v) + 1) * N * 0.5) | 0
      const patch = wall[side * N * N + index(2) * N + index(1)]
      const start = (y * width + x) * 4
      for (let c = 0; c < 3; c++)
        map[start + c] = T.DataUtils.toHalfFloat(patch.L[c])
      map[start + 3] = T.DataUtils.toHalfFloat(1)
    }
  const tex = new T.DataTexture(
    map,
    width,
    height,
    T.RGBAFormat,
    T.HalfFloatType,
  )
  tex.mapping = T.EquirectangularReflectionMapping
  tex.colorSpace = T.LinearSRGBColorSpace
  tex.needsUpdate = true
  return tex
}
export function studio(scene, renderer) {
  const hdr = roomProbe()
  const gen = new T.PMREMGenerator(renderer)
  const target = gen.fromEquirectangular(hdr)
  scene.environment = target.texture
  scene.environmentIntensity = 0.48
  gen.dispose()
  hdr.dispose()
  scene.background = new T.Color(0x142628)
  scene.fog = new T.FogExp2(0x142628, 0.042)
  const key = new T.DirectionalLight(0xffeed2, 2.55)
  key.position.set(-3, 5, 2)
  key.castShadow = true
  const res = innerWidth < 640 ? 1024 : 2048
  key.shadow.mapSize.set(res, res)
  Object.assign(key.shadow.camera, {
    left: -2.4,
    right: 2.4,
    top: 2.4,
    bottom: -2.4,
    near: 1,
    far: 12,
  })
  key.shadow.normalBias = 0.004
  key.shadow.bias = -0.0002
  key.shadow.radius = 4
  scene.add(key, key.target)
  const rim = new T.DirectionalLight(0xccfaff, 1.4)
  rim.position.set(1, 1, -3)
  scene.add(rim)
  // Curved studio backdrop with a soft, low horizon glow.
  const cyc = new T.Mesh(
    new T.CylinderGeometry(7, 7, 13, 96, 1, true),
    new T.ShaderMaterial({
      side: T.BackSide,
      vertexShader: `varying vec3 pos;void main(){pos=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 pos;void main(){
 float fall=exp(-pow(abs(pos.y+.3)*.86,1.55));
 vec3 c=mix(vec3(.002,.006,.010),vec3(.023,.066,.061),fall);
 c+=.002*(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5);
 gl_FragColor=vec4(c,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`,
    }),
  )
  scene.add(cyc)
  const size = 512,
    pixels = new Uint8Array(size * size * 4)
  let seed = 18
  for (let i = 0; i < pixels.length; i += 4) {
    seed = (1664525 * seed + 1013904223) >>> 0
    const l = seed / 4294967296
    pixels.set([5 + 6 * l, 17 + 17 * l, 12 + 11 * l, 255], i)
  }
  const turf = new T.DataTexture(pixels, size, size)
  turf.wrapS = turf.wrapT = T.RepeatWrapping
  turf.repeat.set(15, 15)
  turf.generateMipmaps = true
  turf.minFilter = T.LinearMipMapLinearFilter
  turf.magFilter = T.LinearFilter
  turf.needsUpdate = true
  const floor = new T.Mesh(
    new T.PlaneGeometry(20, 20),
    new T.MeshStandardMaterial({
      map: turf,
      roughness: 1,
      envMapIntensity: 0.08,
      bumpMap: turf,
      bumpScale: 0.001,
      color: 0x75847e,
    }),
  )
  floor.rotation.x = -pi / 2
  floor.position.y = -0.978
  floor.receiveShadow = true
  scene.add(floor)
  floor.material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
   outgoingLight *= mix(1.0,0.24,smoothstep(5.2,10.,length(vViewPosition)));
   #include <opaque_fragment>`,
    )
  }
  const grid = new T.GridHelper(12, 40, 0x9fcabc, 0x9fcabc)
  grid.material.transparent = true
  grid.material.opacity = 0.12
  grid.position.y = -0.976
  grid.visible = true
  scene.userData.grid = grid
  scene.add(grid)
}
