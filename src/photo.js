import * as T from 'three'
import { poses, joints } from './poses.js'

// The public texture contains only Jason, in original source pixels.
export const crop = { x: 114, y: 330, width: 252, height: 580 }
export function photoPlane(texture) {
  const { x, y, width, height } = crop
  const { hip, head, ka, kb } = joints(poses[0].pts)
  const scale = 1.06 / ((ka[1] + kb[1]) / 2 - head[1])
  texture.colorSpace = T.SRGBColorSpace
  const plane = new T.Mesh(
    new T.PlaneGeometry(width * scale, height * scale),
    new T.MeshBasicMaterial({
      map: texture,
      fog: false,
      toneMapped: false,
    }),
  )
  plane.position.set(
    (x + width / 2 - hip[0]) * scale,
    (hip[1] - y - height / 2) * scale,
    -1,
  )
  plane.userData.localX = plane.position.x
  return plane
}
