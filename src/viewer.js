import * as T from 'three'
import { photoPlane } from './photo.js'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import {
  Image as ImageIcon,
  createIcons,
  Columns2,
  Layers,
  RotateCcw,
  Box,
  Bone,
  UserRound,
  Plus,
  Minus,
  FlagTriangleRight,
  ChevronDown,
} from 'lucide'
import { poses, metrics, compare } from './poses.js'
import { model, disposeModel } from './rig.js'
import { studio } from './studio.js'
createIcons({
  icons: {
    Image: ImageIcon,
    Columns2,
    Layers,
    RotateCcw,
    Box,
    Bone,
    UserRound,
    Plus,
    Minus,
    FlagTriangleRight,
    ChevronDown,
  },
})
const $ = (id) => document.getElementById(id),
  stage = $('scene'),
  rows = []
const state = {
  photo: false,
  opacity: 75,
  body: false,
  overlay: false,
  depth: 1,
  focus: -1,
}
const press = (el, status) => el.setAttribute('aria-pressed', String(status))
const degrees = (x) => x.toFixed(1) + '°'
const names = metrics.map((m) => m[0])
const { rows: data } = compare()
for (const [i, r] of data.entries()) {
  const btn = document.createElement('button')
  btn.className = 'row'
  btn.innerHTML =
    '<span>' +
    names[i] +
    '</span><span>' +
    degrees(r.a) +
    '</span><span>' +
    degrees(r.b) +
    '</span><strong>' +
    degrees(r.gap) +
    '</strong>'
  $('angles').append(btn)
  rows.push(btn)
}
function score() {
  const t = +$('tolerance').value,
    { hits, score, rows: r } = compare(undefined, t)
  $('degree').textContent = t + '°'
  $('score').textContent = score + '%'
  $('count').textContent = $('hits').textContent =
    hits + ' of 8 within ' + t + '°'
  rows.forEach((b, i) => b.classList.toggle('miss', r[i].gap > t))
}
$('tolerance').oninput = score
score()
function init() {
  const renderer = new T.WebGLRenderer({
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  })
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 0.91
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  renderer.domElement.setAttribute(
    'aria-label',
    'Orbitable 3D poses, Jason in mint and Pro in orange',
  )
  stage.append(renderer.domElement)
  const scene = new T.Scene(),
    cam = new T.OrthographicCamera(-2, 2, 1.25, -1.25, 0.01, 28)
  studio(scene, renderer)
  const controls = new OrbitControls(cam, renderer.domElement)
  controls.enablePan = true
  controls.minZoom = 0.7
  controls.maxZoom = 4
  controls.maxPolarAngle = Math.PI * 0.5
  controls.minPolarAngle = 0.001
  controls.rotateSpeed = 0.65
  controls.zoomSpeed = 0.85
  const presets = {
    studio: [0.19, 0.17],
    photo: [0, 0],
    side: [Math.PI / 2, 0],
    top: [0, Math.PI / 2 - 0.001],
  }
  let models = [],
    frame = 0,
    mode = 'studio',
    aspect = 1,
    half = 1.2
  const views = [...document.querySelectorAll('[data-camera]')]
  let photo = null,
    fetching = false
  const defaultHint = $('hint').textContent
  function setPhoto(active) {
    state.photo = active
    if (active) {
      state.body = false
      if (!photo && !fetching) {
        fetching = true
        $('photo-status').hidden = false
        $('photo-status').textContent = 'Loading Jason’s photo…'
        new T.TextureLoader().load(
          './jason.png',
          (texture) => {
            fetching = false
            photo = photoPlane(texture)
            scene.add(photo)
            $('photo-status').hidden = true
            schedule()
          },
          undefined,
          () => {
            fetching = false
            setPhoto(false)
            rebuild()
            $('photo-status').hidden = false
            $('photo-status').textContent =
              'Photo unavailable. Tap Jason photo to retry.'
          },
        )
      }
    } else $('photo-status').hidden = true
    scene.userData.grid.visible = !active
    controls.enableRotate = !active
    controls.mouseButtons.LEFT = active ? T.MOUSE.PAN : T.MOUSE.ROTATE
    controls.touches.ONE = active ? T.TOUCH.PAN : T.TOUCH.ROTATE
    $('hint').textContent = active
      ? 'Pan or zoom to inspect. Dashes mark hidden feet.'
      : defaultHint
    $('control-label').textContent = active
      ? 'Skeleton opacity'
      : 'Estimated depth'
    $('depth').max = active ? 100 : 150
    $('depth').value = active ? state.opacity : state.depth * 100
    press($('show-photo'), active)
    if (active || location.hash === '#jason')
      history.replaceState(
        null,
        '',
        location.pathname + location.search + (active ? '#jason' : ''),
      )
  }
  function togglePhoto() {
    setPhoto(!state.photo)
    preset('photo')
    rebuild()
  }
  $('show-photo').onclick = togglePhoto
  function schedule() {
    if (!frame) frame = requestAnimationFrame(draw)
  }
  function draw() {
    frame = 0
    const yaw = controls.getAzimuthalAngle()
    const right = new T.Vector3(Math.cos(yaw), 0, -Math.sin(yaw))
    cam.updateMatrixWorld(true)
    const vertical = new T.Vector3().setFromMatrixColumn(cam.matrixWorld, 1)
    let x0 = Infinity,
      x1 = -Infinity,
      y0 = Infinity,
      y1 = -Infinity
    for (const m of models)
      for (const [name, v] of Object.entries(m.userData.landmarks)) {
        const r = name === 'head' ? 0.2 : name === 'toe' ? 0.04 : 0.1
        const x = v.dot(right),
          y = v.dot(vertical)
        x0 = Math.min(x0, x - r)
        x1 = Math.max(x1, x + r)
        y0 = Math.min(y0, y - r)
        y1 = Math.max(y1, y + r)
      }
    const center = -(x0 + x1) / 2,
      cy = (y0 + y1) / 2
    half = Math.max(
      1.15,
      (y1 - y0) * 0.59,
      ((x1 - x0) * (state.overlay ? 0.6 : state.photo ? 1.22 : 1.09)) / aspect,
    )
    const offset = state.overlay ? 0 : Math.min(1.29, half * aspect * 0.5)
    for (let i = 0; i < 2; i++)
      models[i].position
        .copy(right)
        .multiplyScalar((i ? offset : -offset) + center)
    const base = new T.Vector3(0, -0.072, 0)
    const mid = cy - base.dot(vertical)
    Object.assign(cam, {
      top: half + mid,
      bottom: -half + mid,
      left: -half * aspect,
      right: half * aspect,
    })
    cam.updateProjectionMatrix()
    if (photo) {
      photo.visible = state.photo
      photo.position.x = models[0].position.x + photo.userData.localX
    }
    if (state.photo) {
      models[0].userData.ink.opacity = state.opacity / 100
      models[0].visible = state.opacity > 0
    }
    renderer.render(scene, cam)
  }
  function resize() {
    let w = stage.clientWidth,
      h = stage.clientHeight
    if (!h || !w) return
    aspect = w / h
    renderer.setSize(w, h)
    schedule()
  }
  function updateViews() {
    views.forEach((b) => press(b, b.dataset.camera === mode))
  }
  function preset(which) {
    const [yaw, pitch] = presets[which]
    controls.target.set(0, -0.072, 0)
    cam.position
      .setFromSphericalCoords(5, Math.PI / 2 - pitch, yaw)
      .add(controls.target)
    cam.zoom = 1
    controls.update()
    mode = which
    updateViews()
    resize()
  }
  function rebuild() {
    models.forEach(disposeModel)
    models = poses.map((o, i) =>
      model(
        o,
        state.depth,
        state.body,
        state.overlay || (state.photo && i === 0),
        state.focus,
        state.photo && i === 0,
      ),
    )
    scene.add(...models)
    press($('split'), !state.overlay)
    press($('overlay'), state.overlay)
    press($('bones'), !state.body)
    press($('body'), state.body)
    const f = state.focus
    rows.forEach((b, i) => press(b, i === f))
    $('highlight').hidden = f < 0
    $('highlight').textContent =
      f < 0 ? '' : names[f] + ' · ' + degrees(data[f].gap) + ' gap'
    $('jangle').textContent = f < 0 ? '' : degrees(data[f].a)
    $('pangle').textContent = f < 0 ? '' : degrees(data[f].b)
    $('depthval').textContent = $('depth').value + '%'
    resize()
  }
  controls.addEventListener('change', schedule)
  controls.addEventListener('start', () => {
    if (state.photo) return
    mode = 'orbit'
    updateViews()
    if (state.focus >= 0) {
      state.focus = -1
      rebuild()
    }
  })
  views.forEach(
    (b) =>
      (b.onclick = () => {
        if (b.dataset.camera !== 'photo') {
          setPhoto(false)
          state.focus = -1
          rebuild()
        }
        preset(b.dataset.camera)
      }),
  )
  rows.forEach(
    (b, i) =>
      (b.onclick = () => {
        state.focus = state.focus === i ? -1 : i
        preset('photo')
        rebuild()
        if (innerWidth <= 860 && stage.getBoundingClientRect().top < 0)
          stage.parentNode.scrollIntoView({
            block: 'start',
            behavior: matchMedia('(prefers-reduced-motion: reduce)').matches
              ? 'instant'
              : 'smooth',
          })
      }),
  )
  $('reset').onclick = () => {
    setPhoto(false)
    state.opacity = 75
    Object.assign(state, { body: false, overlay: false, depth: 1, focus: -1 })
    $('depth').value = 100
    preset('studio')
    rebuild()
  }
  $('overlay').onclick = () => {
    state.overlay = true
    state.body = false
    rebuild()
  }
  $('split').onclick = () => {
    state.overlay = false
    rebuild()
  }
  $('bones').onclick = () => {
    state.body = false
    rebuild()
  }
  $('body').onclick = () => {
    setPhoto(false)
    state.body = true
    state.overlay = false
    rebuild()
  }
  $('depth').oninput = () => {
    if (state.photo) {
      state.opacity = +$('depth').value
      $('depthval').textContent = state.opacity + '%'
      schedule()
      return
    }
    state.depth = +$('depth').value / 100
    rebuild()
  }
  for (const [key, k] of [
    ['plus', 1.18],
    ['minus', 1 / 1.18],
  ])
    $(key).onclick = () => {
      cam.zoom = Math.max(0.7, Math.min(cam.zoom * k, 4))
      cam.updateProjectionMatrix()
      schedule()
    }
  if (location.hash === '#jason') togglePhoto()
  else {
    preset('studio')
    rebuild()
  }
  new ResizeObserver(resize).observe(stage)
  $('loading').hidden = true
}
try {
  init()
} catch (e) {
  console.error(e)
  $('loading').textContent =
    'The 3D view needs WebGL 2. The angle table still works.'
}
