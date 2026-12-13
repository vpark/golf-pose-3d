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
