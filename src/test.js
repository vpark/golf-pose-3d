import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { poses, joints, compare, sensitivity } from './poses.js'
import { model, disposeModel } from './rig.js'
import { roomProbe } from './studio.js'
test('eight projected angles and thresholds', () => {
  const d = compare()
  assert.equal(d.rows.length, 8)
  assert.deepEqual(
    d.rows.map((r) => +r.gap.toFixed(1)),
    [1.7, 3.6, 0.8, 5.6, 5.3, 8.5, 12.8, 0.5],
  )
  assert.equal(d.score, 87.5)
  assert.equal(compare(undefined, 5).score, 50)
  assert.equal(compare(undefined, 1).score, 25)
  assert.equal(compare(undefined, 20).score, 100)
  assert.deepEqual(sensitivity().score, [62.5, 87.5, 100])
})
test('the projection and score are independent of depth, translation and scale', () => {
  for (const depth of [0, 1, 1.5]) {
    const pair = poses.map((o) => {
      const rig = model(o, depth, false, false, -1)
      const p = rig.userData.landmarks
      assert.ok(p.hip.length() < 1e-6)
      assert.ok(Math.abs(p.head.y - (p.ka.y + p.kb.y) / 2 - 1.06) < 1e-6)
      const xy = Object.fromEntries(
        Object.entries(p).map(([k, v]) => [k, [v.x + 4, -v.y - 3, v.z]]),
      )
      disposeModel(rig)
      return joints(xy)
    })
    const d = compare(pair)
    assert.ok(Math.abs(compare().mean - d.mean) < 1e-10)
  }
})
test('HDR probe holds indirect radiance and values above display white', () => {
  const map = roomProbe(12, 64)
  let max = 0,
    min = Infinity
  for (let i = 0; i < map.image.data.length; i += 4) {
    const v = T.DataUtils.fromHalfFloat(map.image.data[i])
    max = Math.max(max, v)
    min = Math.min(min, v)
  }
  assert.ok(min > 0 && max > 10)
  map.dispose()
})

import { crop, photoPlane } from './photo.js'
import { readFileSync } from 'node:fs'
test('texture pixels align with Jason’s joints throughout zoom and pan', () => {
  const png = readFileSync(new URL('../docs/jason.png', import.meta.url))
  assert.equal(png.readUInt32BE(16), crop.width)
  assert.equal(png.readUInt32BE(20), crop.height)
  assert.ok(crop.x + crop.width < 524)
  const plane = photoPlane(new T.Texture())
  const camera = new T.OrthographicCamera(-1.5, 1.5, 1.2, -1.2, 0.01, 28)
  const rig = model(poses[0], 1, false, true, -1, true)
  plane.position.x -= 0.68
  rig.position.x -= 0.68
  for (const zoom of [0.7, 1, 2, 4]) {
    camera.zoom = zoom
    camera.position.set(0.1, -0.25, 5)
    camera.updateMatrixWorld()
    camera.updateProjectionMatrix()
    for (const [name, [x, y]] of Object.entries(joints(poses[0].pts))) {
      const anchor = rig
        .localToWorld(rig.userData.landmarks[name].clone())
        .project(camera)
      const pixel = plane
        .localToWorld(
          new T.Vector3(
            ((x - crop.x) / crop.width - 0.5) * plane.geometry.parameters.width,
            (0.5 - (y - crop.y) / crop.height) *
              plane.geometry.parameters.height,
            0,
          ),
        )
        .project(camera)
      assert.ok(Math.hypot(pixel.x - anchor.x, pixel.y - anchor.y) < 1e-6, name)
    }
  }
  disposeModel(rig)
})
