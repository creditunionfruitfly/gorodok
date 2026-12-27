import * as T from 'three'
import { clamp, dist } from './paths.js'

// Ignore invisible parent groups (for example, clean plates are no longer
// stacked in the sink). The pointer has to hit solid room geometry first.
function solid({ object, face }) {
  for (let o = object; o; o = o.parent) if (!o.visible) return false
  const m = Array.isArray(object.material) ? object.material[face?.materialIndex] : object.material
  return object.isMesh && m?.visible && !(m.transparent && m.opacity < 0.42)
}
export function pickInside(ray, room, hero) {
  const host = room.items.host
  const surface = ray.intersectObjects([room.group, hero, ...(host ? [host.root] : [])], true).find(solid)
  if (!surface) return
  for (let o = surface.object; o; o = o.parent) {
    if (o === hero) return
    if (o === host?.root) return host
  }
  const pick = surface.object.userData.fixtureForFace
  if (pick) return room.items[pick(surface.faceIndex)]
  const point = surface.point.toArray()
  let hit,
    score = Infinity
  for (const e of room.all) {
    if (e.person || !e.at) continue
    if (e.area === 'home' && e.id === 'dishes' && !room.hasDishes()) continue
    if (point.some((n, i) => Math.abs(n - e.at[i]) > e.size[i] / 2 + 0.026)) continue
    // A spoon resting on a table takes precedence over the tabletop.
    const v = e.size.reduce((a, n) => a * n, 1)
    if (v < score) {
      hit = e
      score = v
    }
  }
  return hit
}

// Sweep the boom from Aleksei's upper back. At a wall, lift and shorten the
// boom rather than letting the camera cross the wall into a different room.
export function shoulder(camera, room, pos, yaw, pitch, action = false) {
  const [x, z] = pos,
    dx = Math.sin(yaw),
    dz = Math.cos(yaw)
  const r = action ? 0.78 : 0.38
  const desired = action ? 2.05 : 2.56
  let best = Infinity,
    eye
  for (const side of [r, -r, 0]) {
    const back = desired * Math.cos(pitch)
    const ex = dx * back + dz * side,
      ez = dz * back - dx * side
    let k = 1
    for (const box of room.boxes) {
      if (Math.max(box.w, box.d) < 2.9 && Math.min(box.w, box.d) > 0.4) continue
      const a = (box.x - x) / (ex || 1e-8),
        b = (box.z - z) / (ez || 1e-8)
      // Door panels, trim and handles protrude up to half a metre
      // beyond a wall's navigation footprint.
      const margin = Math.min(
        0.51,
        Math.max(
          0.08,
          Math.hypot(Math.max(0, Math.abs(box.x - x) - box.w / 2), Math.max(0, Math.abs(box.z - z) - box.d / 2)) -
            0.075,
        ),
      )
      const w = (box.w / 2 + margin) / Math.abs(ex || 1e-8),
        h = (box.d / 2 + margin) / Math.abs(ez || 1e-8)
      const near = Math.max(a - w, b - h)
      if (near >= 0 && near <= Math.min(a + w, b + h)) k = Math.min(k, near)
    }
    k = clamp(k, 0.038, 1)
    const value = 1 - k + (side === r ? 0 : side === 0 ? 0.17 : 0.14)
    if (value < best) {
      best = value
      eye = [x + ex * k, Math.min(2.65, 1.55 + desired * Math.sin(pitch) * k + 1.1 * (1 - k)), z + ez * k]
    }
  }
  const tight = clamp((1.52 - dist(pos, [eye[0], eye[2]])) / 0.96, 0, 1)
  camera.position.fromArray(eye)
  const look = action ? 0.45 : 0.6
  camera.lookAt(x - dx * look + dz * 0.17, 1.16 + pitch * 0.27 - tight * 0.18, z - dz * look - dx * 0.17)
}
