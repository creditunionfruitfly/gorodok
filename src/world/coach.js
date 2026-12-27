// Seated camera in a PAZ-style coach. Scenery moves at two depths so the
// near roadside trees pass more quickly than the distant forest.
export function createCoach(T, group) {
  const pale = 0xe7d6a7,
    dark = 0x223240,
    teal = 0x2c605e,
    steel = 0x99a1a4,
    gold = 0xe3ad4d
  const mats = new Map()
  const box = (x, y, z, w, h, d, c, p = group) => {
    if (!mats.has(c)) mats.set(c, new T.MeshLambertMaterial({ color: c }))
    const m = new T.Mesh(new T.BoxGeometry(w, h, d), mats.get(c))
    m.position.set(x, y, z)
    p.add(m)
    return m
  }
  group.add(new T.HemisphereLight(0xfff1df, 0xcdd4ee, 2.2))
  box(0, 0, 0, 3, 0.13, 9, 0x41485c)
  box(0, 2.57, 0, 3, 0.18, 9, pale)
  for (let s of [-1, 1]) {
    box(1.42 * s, 0.54, 0, 0.14, 1.14, 9, teal)
    box(1.42 * s, 2.28, 0, 0.14, 0.42, 9, pale)
    for (let i = -4; i < 5; i += 1.9) box(1.42 * s, 1.6, i, 0.11, 1.13, 0.094, steel)
    for (let i of [1.78, 0.42, -0.94, -2.3]) {
      box(0.815 * s, 0.71, i, 0.84, 0.96, 0.155, teal).rotation.x = 0.16
      box(0.815 * s, 1.16, i + 0.073, 0.872, 0.068, 0.18, gold)
      box(0.815 * s, 0.421, i - 0.367, 0.84, 0.144, 0.76, 0x305057)
      box(0.815 * s, 0.2, i - 0.3, 0.112, 0.4, 0.47, dark)
    }
    box(1.29 * s, 2.14, 0, 0.079, 0.069, 8, steel)
    box(0.46 * s, 1.28, -3.34, 0.055, 2.46, 0.073, gold)
  }
  box(0, 0.53, -4.21, 2.94, 1.055, 0.57, teal)
  box(0, 1.05, -4.05, 2.87, 0.074, 0.52, dark)
  box(0, 2.3, -4.46, 3, 0.43, 0.085, pale)
  const snowbox = box(0, -0.41, 0, 168, 0.25, 100, 0xd7e4fc)
  box(0, -0.186, 0, 8, 0.08, 105, 0x757d87)
  const trees = []
  for (let j = 0; j < 86; j++) {
    const tree = new T.Group(),
      v = (j % 17) / 17,
      h = 2 + v * 5
    tree.position.set((5 + (j % 5) * 3.6) * (j % 2 ? 1 : -1), 0, 0)
    box(0, 0.58, 0, 0.17, 1.8, 0.17, 0x493339, tree)
    for (let i = 0; i < 3; i++) {
      const cone = new T.Mesh(new T.ConeGeometry((3 - i * 0.6) * h * 0.1, h * 0.56, 7), mats.get(teal))
      cone.position.y = h * (0.37 + 0.211 * i)
      tree.add(cone)
      const frost = cone.clone()
      frost.material = mats.get(0xd7e4fc)
      frost.position.y += 0.31
      frost.scale.multiplyScalar(0.88)
      tree.add(frost)
    }
    tree.rotation.y = j * 1.4
    trees.push(tree)
    group.add(tree)
  }
  const sky = new T.Mesh(
    new T.SphereGeometry(75, 16, 12),
    new T.MeshBasicMaterial({ color: 0x94b9d7, side: T.BackSide }),
  )
  group.add(sky)
  return {
    update(t, camera) {
      trees.forEach((m, i) => {
        m.position.z = -48 + ((i * 11.29 + t * 13) % 74)
      })
      camera.position.set(0.893, 1.469 + 0.011 * Math.sin(t * 15), 1.21)
      camera.lookAt(4.3 + 0.6 * Math.sin(t * 0.84), 1.27, -2.04)
    },
  }
}
