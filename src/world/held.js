import * as T from 'three'
// Simple grasped props, placed in the same right-hand local coordinates
// as the existing maintenance tools. Reuse them across equipment changes.
export function carried(hand) {
  const mount = new T.Group()
  hand.add(mount)
  mount.position.set(0.01, 0.097, 0.02)
  mount.quaternion.set(-0.98718, -0.05313, -0.05313, 0.1408).normalize()
  const shapes = {}
  function part(geometry, color, x = 0, y = 0, z = 0) {
    const o = new T.Mesh(geometry, new T.MeshToonMaterial({ color }))
    o.position.set(x, y, z)
    mount.add(o)
    return o
  }
  let id
  return function show(key) {
    if (id === key) return
    id = key
    for (const m of mount.children) m.visible = false
    if (!key) return
    if (shapes[key]) {
      for (const m of shapes[key]) m.visible = true
      return
    }
    const count = mount.children.length
    const box = (w, h, d, c, x, y, z) => part(new T.BoxGeometry(w, h, d), c, x, y, z)
    const drum = (r, h, c, y) => part(new T.CylinderGeometry(r, r, h, 16), c, 0, y, 0)
    const gold = 0xeab35e,
      paper = 0xffedd0,
      ink = 0x222939
    if (['drawing', 'herbs', 'report'].includes(key)) {
      box(0.035, 0.25, 0.178, key === 'herbs' ? 0x2f7466 : key === 'drawing' ? 0x3468a5 : 0xb54d36)
      box(0.028, 0.232, 0.174, paper, 0, 0, 0.009)
      box(0.04, 0.021, 0.102, gold, 0, 0.081, 0)
    } else if (key === 'lens' || key === 'key' || key === 'wrench') {
      const r = key === 'lens' ? 0.072 : 0.03
      part(new T.TorusGeometry(r, 0.009, 7, 24), gold, 0, -0.13, 0)
      drum(0.014, 0.135, ink, 0)
      if (key !== 'lens') box(0.055, 0.035, 0.014, gold, 0.018, 0.074, 0)
    } else if (key === 'flask' || key === 'honey') {
      const flask = key === 'flask'
      drum(0.05, flask ? 0.255 : 0.13, flask ? 0x296f84 : 0xf19927, 0)
      drum(0.052, 0.038, gold, flask ? -0.13 : -0.07)
      drum(0.052, 0.042, paper, 0)
    } else if (key === 'rolls') {
      box(0.17, 0.19, 0.1, 0xaf7042)
      for (let i = -1; i <= 1; i++) part(new T.SphereGeometry(0.046, 12, 9), gold, i * 0.043, -0.098, 0.004)
    } else {
      box(0.038, 0.088, 0.114, key === 'drive' ? 0xb94039 : ink)
      box(0.04, 0.034, 0.088, paper)
    }
    shapes[key] = mount.children.slice(count)
  }
}
