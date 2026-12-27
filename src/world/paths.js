export const dist = ([x, z], [a, b]) => Math.hypot(a - x, b - z)
export const angle = ([x, z], [a, b]) => Math.atan2(a - x, b - z)
export const turn = (a, b, t) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t
export const clamp = (x, l, h) => Math.min(h, Math.max(l, x))
export function navigation(boxes, indoor = false) {
  // The 25 cm indoor grid can follow narrow passages between furniture.
  const grid = indoor ? 0.25 : 1,
    edge = indoor ? 7 : 35,
    { minX, maxX, minZ, maxZ } = boxes.bounds || { minX: -edge, maxX: edge, minZ: -edge, maxZ: edge },
    key = ([x, z]) => x * 400 + z
  const blocked = ([x, z], pad = 0.3) =>
    (indoor
      ? Math.max(Math.abs(x), Math.abs(z)) > 35.5
      : x < minX - 0.5 || x > maxX + 0.5 || z < minZ - 0.5 || z > maxZ + 0.5) ||
    boxes.some((b) => Math.abs(x - b.x) < b.w / 2 + pad && Math.abs(z - b.z) < b.d / 2 + pad)
  function clear(a, b, r = 0.02) {
    // Segment vs the slabs of each waist-height collision box.
    const dx = b[0] - a[0] || 1e-9,
      dz = b[1] - a[1] || 1e-9
    for (const o of boxes) {
      const t = (o.x - a[0]) / dx,
        u = (o.z - a[1]) / dz,
        p = (o.w / 2 + r) / Math.abs(dx),
        q = (o.d / 2 + r) / Math.abs(dz)
      if (Math.max(t - p, u - q, 0) <= Math.min(t + p, u + q, 1)) return false
    }
    return true
  }
  const openAt = ([x, z], pad = 0.36) => {
    if (!blocked([x, z], pad)) return [x, z]
    for (let i = 0.5; i < 8; i += 0.5)
      for (let j = 0; j < 16; j++) {
        const v = [x + i * Math.sin(j * 0.393), z + i * Math.cos(j * 0.393)]
        if (!blocked(v, pad)) return v
      }
    return [0, 0]
  }
  const free = new Set()
  for (let x = minX; x <= maxX; x += grid)
    for (let z = minZ; z <= maxZ; z += grid) {
      if (!blocked([x, z], indoor ? 0.316 : 0.42)) free.add(key([x, z]))
    }
  function path(a, b) {
    if (clear(a, b, 0.3)) return [b]
    let start
    for (let d = 0; d <= 4 && !start; d += grid)
      for (let x = Math.round(a[0] / grid) * grid - d; x <= Math.round(a[0] / grid) * grid + d; x += grid)
        for (let z = Math.round(a[1] / grid) * grid - d; z <= Math.round(a[1] / grid) * grid + d; z += grid) {
          const v = [x, z]
          if (free.has(key(v)) && clear(a, v, 0.3) && (!start || dist(a, v) < dist(a, start))) start = v
        }
    if (!start) return []
    const queue = [{ p: start, v: [start], cost: 0, f: 0 }],
      seen = new Map()
    while (queue.length) {
      let best = 0
      for (let i = 1; i < queue.length; i++) if (queue[i].f < queue[best].f) best = i
      const { p, v, cost } = queue.splice(best, 1)[0]
      if (dist(p, b) < 2.5 && clear(p, b, 0.3)) {
        const out = []
        let prev = a
        v.push(b)
        for (let i = 1; i < v.length; i++)
          if (!clear(prev, v[i], 0.3)) {
            prev = v[i - 1]
            out.push(prev)
          }
        out.push(b)
        return out
      }
      for (let [dx, dz] of [
        [1, 0],
        [0, 1],
        [-1, 0],
        [0, -1],
      ]) {
        const q = [p[0] + dx * grid, p[1] + dz * grid],
          k = key(q)
        if (!free.has(k) || (seen.get(k) ?? Infinity) <= cost + grid || !clear(p, q, 0.3)) continue
        const score = Math.abs(b[0] - q[0]) + Math.abs(b[1] - q[1])
        seen.set(k, cost + grid)
        queue.push({ p: q, v: [...v, q], cost: cost + grid, f: cost + score })
      }
    }
    return []
  }
  return { blocked, clear, path, openAt }
}
