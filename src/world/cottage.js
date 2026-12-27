import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { S } from '../core/state.js'

// The cottage is a separate walkable space. All standing points are outside
// the furniture, while the smaller selection volumes enclose the actual props.
export function createCottage(T, group) {
  const items = [],
    boxes = [],
    spawn = [0, 1.85],
    twopi = 2 * Math.PI
  const cream = 0xffe9c0,
    gold = 0xd69a50,
    oak = 0x8c5030,
    chest = 0x673423,
    ink = 0x302635,
    white = 0xf6f1df,
    red = 0xb74736,
    green = 0x246559,
    navy = 0x2c4760,
    steel = 0x869198,
    sea = 0x598a88
  const mats = new Map(),
    loader = new T.TextureLoader()
  const image = (path) => {
    let m = loader.load(path)
    m.colorSpace = T.SRGBColorSpace
    m.anisotropy = 4
    return m
  }
  const sheet = image('./textures/cottage.webp')
  const patch = (x, y) => {
    const t = sheet.clone()
    t.offset.set(0.006 + x * 0.5, 0.006 + y * 0.5)
    t.repeat.set(0.488, 0.488)
    t.needsUpdate = true
    return new T.MeshLambertMaterial({ map: t, side: T.DoubleSide })
  }
  const rug = patch(0, 1),
    wood = patch(1, 1),
    wall = patch(0, 0),
    tile = patch(1, 0)
  function material(c) {
    if (c?.isMaterial) return c
    if (!mats.has(c)) mats.set(c, new T.MeshLambertMaterial({ color: c }))
    return mats.get(c)
  }
  // Ownership follows the visible triangle, including animated fixtures.
  // An unowned surface (floor, wall, counter) deliberately absorbs the click.
  let fixture
  function mesh(g, c, x, y, z, parent = group) {
    const a = new T.Mesh(g, material(c))
    a.position.set(x, y, z)
    const owner = fixture
    a.userData.fixtureForFace = () => owner
    parent.add(a)
    return a
  }
  const box = (x, y, z, w, h, d, c, r = 0, p) =>
    mesh(r ? new RoundedBoxGeometry(w, h, d, 2, r) : new T.BoxGeometry(w, h, d), c, x, y, z, p)
  const plane = (x, y, z, w, h, c, ry = 0, rx = 0) => {
    const a = mesh(new T.PlaneGeometry(w, h), c, x, y, z)
    a.rotation.set(rx, ry, 0)
    return a
  }
  const drum = (x, y, z, r, h, c, b = r, p) => mesh(new T.CylinderGeometry(r, b, h, 20), c, x, y, z, p)
  const ball = (x, y, z, w, h, d, c, p) => {
    const a = mesh(new T.SphereGeometry(1, 12, 9), c, x, y, z, p)
    a.scale.set(w, h, d)
    return a
  }
  const ring = (x, y, z, r, d, c, p) => mesh(new T.TorusGeometry(r, d, 7, 24), c, x, y, z, p)
  const block = (x, z, w, d) => boxes.push({ x, z, w, d })
  const prop = (id, word, x, y, z, w, h, d, sx = x, sz = z + 0.75) =>
    items.push({ id, word, at: [x, y, z], size: [w, h, d], pos: [sx, sz] })
  const glow = (color) => new T.MeshBasicMaterial({ color })
  const light = (x, y, z, power = 4, color = 0xffc47c, range = 6) => {
    const l = new T.PointLight(color, power, range, 1.55)
    l.position.set(x, y, z)
    group.add(l)
    return l
  }
  const warm = glow(0xffdf9e),
    fire = glow(0xff842a)
  const sky = new T.MeshBasicMaterial({ map: image('./art/03.webp') })
  const ambient = new T.HemisphereLight(0xffebd9, 0xe2b1a2, 1.32)
  group.add(ambient)
  const sun = new T.DirectionalLight(0xffebda, 0.8)
  sun.position.set(-2, 4, -2)
  group.add(sun)
  function roomWall(x, z, w, d) {
    block(x, z, w, d)
    box(x, 1.62, z, w, 3.26, d, wall)
    for (const [y, h] of [
      [0.12, 0.23],
      [2.96, 0.18],
      [1.02, 0.055],
    ])
      box(x, y, z, w + 0.05, h, d + 0.05, y > 1 ? oak : chest)
  }
  roomWall(0, -4.75, 11.7, 0.18)
  roomWall(0, 4.75, 11.7, 0.18)
  for (const side of [-1, 1]) roomWall(side * 5.8, 0, 0.18, 9.6)
  roomWall(2.02, -2.84, 0.15, 3.6)
  roomWall(2.02, 2.84, 0.15, 3.6)
  roomWall(-3.96, 1.26, 3.54, 0.13)
  roomWall(-2.26, 1.6, 0.14, 0.7)
  roomWall(-2.26, 4.21, 0.14, 1)
  for (let [x, z] of [
    [2.02, 1.06],
    [2.02, -1.06],
    [-2.26, 1.96],
    [-2.26, 3.71],
  ])
    box(x, 1.56, z, 0.23, 3.12, 0.14, chest)
  for (let [x, z] of [
    [2.02, 0],
    [-2.26, 2.8],
  ])
    box(x, 2.84, z, 0.23, 0.71, 2.15, oak)
  for (let x of [-3.81, 0, 3.81])
    for (let z of [-3.12, 0, 3.12]) {
      plane(x, 0, z, 3.82, 3.13, wood, 0, -Math.PI / 2)
      plane(x, 3.21, z, 3.82, 3.13, wood, 0, Math.PI / 2)
    }
  for (let k = -5.5; k < 6; k += 1.84) box(k, 3.1, 0, 0.18, 0.25, 9.4, chest)
  plane(0.15, 0.01, 0.38, 3.43, 4.43, rug, 0, -Math.PI / 2)
  plane(3.95, 0.01, -0.27, 2.98, 2.44, rug, 0, -Math.PI / 2)
  plane(-4, 0.012, 3, 3.36, 3.2, tile, 0, -Math.PI / 2)
  for (const [x, z] of [
    [-3, -1.4],
    [0.2, 1.1],
    [4, 0.1],
    [-4, 2.94],
  ]) {
    drum(x, 2.96, z, 0.016, 0.52, ink)
    drum(x, 2.64, z, 0.15, 0.32, gold, 0.38)
    drum(x, 2.47, z, 0.37, 0.025, warm)
    ball(x, 2.47, z, 0.12, 0.1, 0.12, warm)
    light(x, 2.33, z, 5.2)
  }
  function windowAt(x) {
    fixture = 'window' + x
    box(x, 1.84, -4.585, 1.92, 1.66, 0.14, chest)
    plane(x, 1.84, -4.503, 1.72, 1.49, sky)
    for (const i of [-1, 0, 1]) box(x + i * 0.854, 1.84, -4.46, 0.064, 1.55, 0.07, cream)
    box(x, 2.15, -4.455, 1.77, 0.048, 0.08, cream)
    box(x, 1.023, -4.45, 2, 0.1, 0.47, wood)
    box(x, 2.76, -4.36, 2.26, 0.04, 0.045, gold)
    for (const i of [-1, 1])
      for (let j = 0; j < 6; j++) {
        const a = drum(
          x + i * (0.81 + 0.051 * j),
          1.97,
          -4.31 + 0.032 * (j % 2),
          0.055,
          1.55,
          (0.2 * j) % 1 > 0.36 ? 0xdd9363 : 0xe9ad79,
          0.045,
        )
        a.rotation.z = i * 0.07
      }
    prop('window' + x, 'окно', x, 1.95, -4.46, 1.86, 1.39, 0.21, x, -3.1)
    fixture = undefined
  }
  windowAt(-3.27)
  windowAt(3.92)
  function bloom(x, y, z, s = 1) {
    drum(x, y + 0.12 * s, z, 0.17 * s, 0.24 * s, 0xa94f33, 0.12 * s)
    drum(x, y + 0.24 * s, z, 0.18 * s, 0.04 * s, 0xdf794f)
    for (let j = 0; j < 8; j++) {
      const a = j * 2.4,
        dx = 0.12 * s * Math.sin(a),
        dz = 0.12 * s * Math.cos(a)
      drum(x + dx, y + 0.35 * s, z + dz, 0.012 * s, 0.28 * s, green)
      ball(
        x + dx,
        y + (0.4 + 0.05 * (j % 3)) * s,
        z + dz,
        0.09 * s,
        0.145 * s,
        0.04 * s,
        [green, 0x699845, 0x467644][j % 3],
      ).rotation.z = Math.sin(a)
      if (j % 2) ball(x + dx, y + 0.565 * s, z + dz, 0.052 * s, 0.05 * s, 0.05 * s, j % 3 ? red : 0xfab052)
    }
  }
  fixture = 'exit'
  // Main entrance, leather satchel, hooks and striped scarf.
  box(0, 1.26, 4.56, 1.62, 2.54, 0.21, chest)
  box(0, 1.21, 4.42, 1.38, 2.42, 0.1, wood)
  for (const y of [0.63, 1.77]) box(0, y, 4.345, 1.12, 1.04, 0.076, oak)
  ball(-0.55, 1.04, 4.22, 0.07, 0.07, 0.07, gold)
  prop('exit', 'дверь', 0, 1.25, 4.35, 1.6, 2.5, 0.4, 0, 3.52)
  fixture = undefined
  for (let i = 0; i < 5; i++) box(1.02 + i * 0.185, 0.93, 4.44, 0.09, 1.86, 0.1, oak)
  box(1.34, 1.8, 4.38, 1.03, 0.13, 0.21, chest)
  for (let i = 0; i < 12; i++)
    box(1.32, 1.72 - i * 0.062, 4.16, 0.22, 0.063, 0.09, i % 3 === 1 ? cream : red, 0.016)
  fixture = 'bag'
  box(1.42, 0.38, 4.08, 0.53, 0.71, 0.39, oak, 0.11)
  box(1.42, 0.31, 3.86, 0.49, 0.33, 0.14, chest, 0.04)
  prop('bag', 'рюкзак', 1.42, 0.4, 4.01, 0.63, 0.84, 0.6, 1.42, 3.12)
  fixture = undefined
  // Kitchen.
  block(-3.36, -4.13, 4.7, 1)
  box(-3.3, 0.47, -4.13, 4.72, 0.94, 0.92, green)
  box(-3.3, 0.96, -4.13, 4.8, 0.105, 1, wood)
  for (let j = 0; j < 6; j++) {
    const x = -5.245 + j * 0.78
    box(x, 0.5, -3.643, 0.752, 0.812, 0.064, sea, 0.026)
    box(x, 0.49, -3.6, 0.62, 0.69, 0.024, green)
    box(x, 0.765, -3.555, 0.26, 0.038, 0.06, gold, 0.01)
  }
  for (const x of [-4.99, -1.57]) {
    box(x, 1.68, -4.55, 1.25, 1.54, 0.04, tile)
    box(x, 2.45, -4.41, 1.16, 0.75, 0.43, sea)
    for (const s of [-1, 1]) {
      box(x + 0.28 * s, 2.45, -4.167, 0.54, 0.7, 0.066, green)
      ball(x + 0.085 * s, 2.38, -4.102, 0.032, 0.032, 0.032, gold)
    }
  }
  fixture = 'sink'
  box(-3.25, 1.026, -4.09, 1.03, 0.054, 0.69, steel, 0.028)
  box(-3.25, 1.057, -4.09, 0.9, 0.026, 0.56, 0x4c6775, 0.01)
  ring(-3.25, 1.23, -4.27, 0.162, 0.028, steel).rotation.y = Math.PI / 2
  drum(-3.25, 1.14, -4.43, 0.028, 0.22, steel)
  prop('sink', 'раковина', -3.26, 1.12, -4.1, 1.02, 0.54, 0.93, -3.27, -3)
  fixture = 'dishes'
  const dishes = new T.Group()
  group.add(dishes)
  for (let i = 0; i < 6; i++) drum(-2.48, 1.03 + 0.03 * i, -4.16, 0.18, 0.04, white, 0.122, dishes)
  prop('dishes', 'тарелка', -2.48, 1.12, -4.16, 0.39, 0.29, 0.48, -2.5, -3.1)
  fixture = 'stove'
  box(-4.85, 0.54, -3.71, 1.02, 1.05, 0.38, white, 0.05)
  box(-4.85, 0.43, -3.492, 0.83, 0.56, 0.056, ink, 0.028)
  box(-4.85, 0.697, -3.41, 0.77, 0.033, 0.064, steel)
  for (let i = 0; i < 4; i++) {
    const x = -5.2 + i * 0.23
    drum(x, 0.9, -3.48, 0.056, 0.07, ink).rotation.x = Math.PI / 2
    drum(-5.1 + (i % 2) * 0.49, 1.04, -4.2 + Math.floor(i / 2) * 0.415, 0.175, 0.086, ink)
  }
  drum(-4.63, 1.235, -3.8, 0.21, 0.31, red)
  drum(-4.63, 1.4, -3.8, 0.226, 0.037, cream)
  ball(-4.63, 1.43, -3.8, 0.057, 0.045, 0.057, ink)
  for (const s of [-1, 1]) box(-4.63 + s * 0.225, 1.28, -3.8, 0.115, 0.05, 0.09, ink)
  prop('stove', 'плита', -4.78, 0.74, -3.49, 1.18, 1.5, 1.1, -3.98, -3.11)
  fixture = 'kettle'
  // Enamel teapot.
  ball(-1.65, 1.19, -4, 0.218, 0.21, 0.218, 0x315a86)
  drum(-1.65, 1.36, -4, 0.115, 0.06, cream, 0.163)
  ball(-1.65, 1.418, -4, 0.045, 0.05, 0.045, gold)
  drum(-1.888, 1.243, -4, 0.04, 0.32, cream, 0.093).rotation.z = 0.87
  ring(-1.65, 1.33, -4, 0.225, 0.025, ink)
  fixture = 'cup'
  drum(-1.27, 1.094, -3.945, 0.085, 0.18, white, 0.065)
  ring(-1.178, 1.115, -3.945, 0.054, 0.013, white)
  prop('kettle', 'чайник', -1.7, 1.24, -4, 0.78, 0.76, 0.61, -1.69, -3.08)
  prop('cup', 'чашка', -1.25, 1.1, -3.94, 0.235, 0.29, 0.29, -1.17, -3.01)
  fixture = undefined
  const mist = Array.from({ length: 9 }, () =>
    ball(
      -1.64,
      1.6,
      -4,
      0.015,
      0.031,
      0.024,
      new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.38, depthWrite: false }),
    ),
  )
  fixture = 'fridge'
  // Fridge door rotates about the rear hinge when opened.
  block(-5.16, -2.25, 1.02, 1.17)
  box(-5.23, 1.175, -2.25, 0.94, 2.35, 1.14, 0x9eccc1, 0.09)
  box(-4.742, 1.12, -2.25, 0.09, 2.02, 1, white)
  for (let j = 0; j < 4; j++) {
    const y = 0.34 + j * 0.448
    box(-4.665, y, -2.25, 0.34, 0.04, 0.95, steel)
    for (let i = 0; i < 3; i++)
      drum(-4.625, y + 0.162, -2.57 + i * 0.32, 0.081, 0.29, [red, gold, sea, cream][(j + i) % 4])
  }
  const fridge = new T.Group()
  fridge.position.set(-4.49, 0, -2.83)
  group.add(fridge)
  box(0, 1.17, 0.58, 0.21, 2.32, 1.16, 0xbfe1d0, 0.07, fridge)
  box(0.135, 1.2, 0.97, 0.075, 0.56, 0.07, steel, 0.024, fridge)
  box(0.11, 1.66, 0.58, 0.012, 0.025, 1.08, navy, 0, fridge)
  for (let i = 0; i < 4; i++)
    box(
      0.117,
      1.99 - 0.16 * i,
      0.32 + 0.13 * i,
      0.027,
      0.16,
      0.19,
      [gold, white, red, navy][i],
      0,
      fridge,
    ).rotation.x = 0.14 * i
  prop('fridge', 'холодильник', -4.81, 1.15, -2.26, 1.15, 2.32, 1.22, -4.02, -2.48)
  fixture = 'table'
  const tx = -3.18,
    tz = -0.65
  block(tx, tz, 1.83, 1.08)
  block(tx, -1.72, 0.61, 0.75)
  box(tx, 0.56, tz, 1.82, 0.085, 1.04, wood, 0.03)
  for (const s of [-1, 1])
    for (const u of [-1, 1]) box(tx + s * 0.8, 0.29, tz + u * 0.405, 0.09, 0.58, 0.09, chest)
  fixture = undefined
  box(tx, 0.402, -1.53, 0.61, 0.062, 0.54, green)
  box(tx, 0.675, -1.84, 0.61, 0.94, 0.068, chest)
  for (const s of [-1, 1])
    for (const u of [-1, 1]) box(tx + s * 0.244, 0.2, -1.53 + u * 0.24, 0.06, 0.42, 0.06, chest)
  fixture = 'table'
  plane(tx + 0.56, 0.61, tz, 0.49, 1.048, tile, 0, -Math.PI / 2)
  drum(tx, 0.627, tz, 0.222, 0.051, cream, 0.161)
  drum(tx, 0.659, tz, 0.165, 0.027, navy)
  fixture = 'spoon'
  box(tx + 0.33, 0.63, tz, 0.034, 0.024, 0.24, steel)
  ball(tx + 0.33, 0.636, tz + 0.14, 0.047, 0.022, 0.072, steel)
  fixture = 'table'
  const food = new T.Group()
  group.add(food)
  ball(tx, 0.685, tz, 0.15, 0.058, 0.15, gold, food)
  ball(tx + 0.052, 0.726, tz, 0.044, 0.031, 0.047, red, food)
  fixture = 'fruit'
  for (let i = 0; i < 3; i++)
    ball(
      tx - 0.62 + i * 0.085,
      0.71,
      tz + 0.07 * Math.cos(i * 2),
      0.093,
      0.102,
      0.093,
      i === 1 ? 0x8b9e32 : red,
    )
  prop('table', 'стол', tx, 0.58, tz, 1.8, 1.15, 1.09, -1.67, -0.7)
  prop('fruit', 'яблоко', tx - 0.55, 0.74, tz, 0.38, 0.28, 0.31, -4.49, 0.38)
  prop('spoon', 'ложка', tx + 0.33, 0.634, tz + 0.14, 0.16, 0.11, 0.42, -1.67, -0.61)
  fixture = undefined
  // The second chair and crockery only occupy the walkway during supper.
  const supper = new T.Group()
  supper.visible = false
  group.add(supper)
  box(tx, 0.402, 0.23, 0.61, 0.062, 0.54, green, 0, supper)
  box(tx, 0.675, 0.54, 0.61, 0.94, 0.068, chest, 0, supper)
  for (const s of [-1, 1]) {
    for (const u of [-1, 1]) box(tx + s * 0.244, 0.2, 0.23 + u * 0.21, 0.06, 0.42, 0.06, chest, 0, supper)
    drum(tx + s * 0.43, 0.68, tz + s * 0.19, 0.055, 0.135, cream, 0.05, supper)
    drum(tx + s * 0.43, 0.749, tz + s * 0.19, 0.05, 0.003, chest, 0.043, supper)
  }
  ball(tx, 0.689, tz, 0.15, 0.055, 0.15, gold, supper)
  // Washroom and laundry.
  block(-5.19, 2.99, 1.0, 3.28)
  box(-5.64, 1.41, 2.98, 0.04, 2.8, 3.31, tile)
  fixture = 'laundry'
  box(-5.07, 0.49, 1.94, 0.95, 0.98, 1, white, 0.07)
  for (const [r, c, x] of [
    [0.36, steel, -4.56],
    [0.29, ink, -4.53],
    [0.22, navy, -4.5],
  ])
    drum(x, 0.45, 1.94, r, 0.042, c).rotation.z = Math.PI * 0.5
  box(-4.535, 0.88, 1.97, 0.04, 0.069, 0.28, green)
  const clothes = new T.Group()
  group.add(clothes)
  for (let j = 0; j < 3; j++)
    box(-5.16, 1.05 + j * 0.107, 1.99, 0.6, 0.13, 0.69, [gold, sea, red][j], 0.054, clothes)
  prop('laundry', 'стирка', -5.05, 0.72, 1.96, 1.12, 1.42, 1.14, -3.97, 1.97)
  fixture = 'shower'
  box(-5.06, 0.13, 3.71, 1.26, 0.26, 1.64, white, 0.11)
  drum(-5.43, 1.22, 4.21, 0.024, 2.08, steel)
  drum(-5.17, 2.25, 4.21, 0.028, 0.56, steel).rotation.z = Math.PI / 2
  drum(-4.91, 2.19, 4.21, 0.099, 0.1, steel, 0.161)
  for (let i = 0; i < 6; i++)
    box(-4.45, 1.27, 3.03 + 0.085 * i, 0.076, 2.07, 0.11, i % 2 ? sea : green, 0.026)
  prop('shower', 'душ', -4.45, 1.24, 3.239, 0.14, 2.07, 0.55, -3.82, 3.47)
  fixture = 'mirror'
  box(-3.33, 1.7, 4.498, 1.22, 1.18, 0.14, oak)
  box(-3.33, 1.7, 4.413, 1.08, 1.05, 0.048, 0x869eb2)
  box(-3.33, 0.55, 4.24, 1.23, 1.1, 0.73, sea, 0.045)
  ball(-3.33, 1.123, 4.16, 0.46, 0.096, 0.252, white)
  block(-3.34, 4.23, 1.3, 0.73)
  prop('mirror', 'зеркало', -3.33, 1.58, 4.19, 1.32, 1.34, 0.56, -3.4, 3.31)
  fixture = undefined
  // Living room fireplace and family radio.
  box(0.59, 1.33, -4.15, 1.72, 2.66, 0.95, tile)
  block(0.48, -4.04, 2.19, 1.13)
  box(0.59, 2.9, -4.14, 1.13, 0.77, 0.69, wall)
  for (const y of [0.16, 1.26, 2.54]) box(0.59, y, -4.15, 1.83, 0.145, 1.16, wood)
  fixture = 'fire'
  box(0.59, 0.727, -3.64, 1.1, 0.88, 0.14, ink)
  for (let i = 0; i < 3; i++)
    drum(0.59, 0.36 + i * 0.11, -3.48, 0.095, 0.9, i % 2 ? oak : chest).rotation.z = 1.42 + 0.26 * (i % 2)
  const flames = Array.from({ length: 14 }, (_, i) =>
    ball(0.21 + 0.053 * i, 0.632, -3.53 - Math.sin(i) * 0.03, 0.083, 0.17, 0.05, i % 3 ? fire : warm),
  )
  const flicker = light(0.58, 0.95, -2.99, 3.6, 0xff822a, 4.5)
  prop('fire', 'огонь', 0.61, 0.72, -3.57, 1.52, 1.24, 0.59, 0.62, -2.84)
  fixture = 'radio'
  box(0.59, 1.622, -3.74, 0.86, 0.548, 0.42, oak, 0.066)
  box(0.59, 1.672, -3.51, 0.7, 0.22, 0.033, cream)
  for (let j = 0; j < 17; j++) box(0.29 + j * 0.037, 1.7, -3.487, 0.009, j % 4 ? 0.069 : 0.14, 0.012, ink)
  for (const s of [-1, 1]) drum(0.59 + s * 0.234, 1.458, -3.483, 0.054, 0.055, gold).rotation.x = 1.57
  const dial = glow(0xe99e57)
  box(0.59, 1.49, -3.474, 0.22, 0.036, 0.016, dial)
  prop('radio', 'радио', 0.59, 1.66, -3.55, 0.98, 0.73, 0.81, 0.66, -2.75)
  fixture = undefined
  bloom(1.26, 1.36, -3.82, 0.72)
  fixture = 'sofa'
  block(1.41, -2.13, 0.86, 1.99)
  box(1.52, 0.286, -2.05, 0.99, 0.53, 2.07, green, 0.168)
  for (const s of [-1, 1]) {
    box(1.38, 0.48, -2.08 + s * 0.45, 0.92, 0.23, 0.876, sea, 0.083)
    box(1.828, 0.775, -2.08 + s * 0.457, 0.23, 0.92, 0.92, green, 0.115).rotation.z = -0.17
    box(1.46, 0.61, -2.08 + s * 0.966, 1.057, 0.43, 0.19, green, 0.094)
    box(1.446, 0.819, -2.08 + s * 0.63, 0.21, 0.51, 0.56, s === 1 ? gold : red, 0.087).rotation.x = s * 0.18
  }
  prop('sofa', 'диван', 1.432, 0.69, -2.06, 1.2, 1.14, 2.11, 0.32, -1.87)
  fixture = undefined
  box(-1.48, 0.51, 1.023, 0.89, 1.04, 0.36, wood)
  block(-1.48, 1.034, 0.89, 0.36)
  fixture = 'plant'
  bloom(-1.48, 1.035, 1.02, 1.26)
  prop('plant', 'цветок', -1.49, 1.38, 0.986, 0.78, 0.99, 0.69, -0.7, 0.78)
  fixture = 'mop'
  drum(-2.56, 1.11, 1.76, 0.026, 1.7, oak).rotation.z = -0.055
  box(-2.6, 0.12, 1.71, 0.51, 0.19, 0.29, sea, 0.048)
  prop('mop', 'швабра', -2.57, 0.93, 1.76, 0.41, 1.97, 0.36, -2.925, 2.71)
  fixture = undefined
  // Bedroom with desk facing the birches.
  const dx = 3.85
  block(dx, -4.132, 2.86, 0.99)
  box(dx, 0.793, -4.07, 2.88, 0.084, 1.07, wood)
  for (const s of [-1, 1]) box(dx + s * 1.21, 0.397, -4.03, 0.38, 0.793, 0.95, chest)
  fixture = 'desk'
  const screen = glow(0x82bdd3)
  box(dx, 1.235, -4.065, 1.112, 0.708, 0.094, ink, 0.05)
  box(dx, 1.235, -4.014, 1.035, 0.612, 0.02, screen)
  for (let i = 0; i < 6; i++)
    box(dx - 0.17 + (i % 2) * 0.046, 1.422 - 0.068 * i, -3.995, 0.56 - 0.04 * i, 0.021, 0.005, white)
  box(dx, 0.867, -3.78, 1.1, 0.058, 0.52, navy)
  for (let i = 0; i < 4; i++) box(dx, 0.901, -3.943 + 0.08 * i, 0.9, 0.012, 0.051, steel)
  prop('desk', 'компьютер', dx, 1.123, -3.849, 1.36, 0.99, 1, 3.81, -2.86)
  function lamp(x, y, z) {
    drum(x, y + 0.049, z, 0.172, 0.079, gold)
    drum(x, y + 0.33, z, 0.027, 0.62, oak)
    drum(x, y + 0.611, z, 0.164, 0.351, warm, 0.313)
  }
  fixture = 'lamp'
  lamp(4.926, 0.85, -3.942)
  const deskLight = light(4.94, 1.48, -3.56, 3.65)
  prop('lamp', 'лампа', 4.91, 1.26, -3.91, 0.67, 1.05, 0.7, 4.49, -2.91)
  fixture = 'books'
  for (let k = 0; k < 3; k++)
    box(2.839, 0.875 + k * 0.07, -3.88, 0.51, 0.069, 0.356, [red, green, navy][k]).rotation.y = k * 0.09
  prop('books', 'книга', 2.85, 1.025, -3.892, 0.622, 0.46, 0.591, 2.75, -2.97)
  fixture = 'bed'
  block(4.606, 2.925, 1.698, 2.64)
  box(4.623, 0.242, 2.925, 1.76, 0.48, 2.59, chest, 0.04)
  box(4.623, 0.66, 1.637, 1.78, 1.3, 0.107, wood)
  box(4.623, 0.511, 2.925, 1.65, 0.19, 2.47, white, 0.091)
  const blanket = box(4.623, 0.629, 3.255, 1.69, 0.109, 1.863, rug, 0.054)
  fixture = 'pillow'
  for (let i of [-1, 1]) box(4.623 + i * 0.376, 0.679, 2.043, 0.721, 0.237, 0.461, cream, 0.115)
  prop('bed', 'кровать', 4.61, 0.51, 3.24, 1.76, 0.99, 2.17, 3.175, 2.78)
  prop('pillow', 'подушка', 4.61, 0.72, 1.936, 1.66, 0.51, 0.592, 3.175, 1.816)
  fixture = 'closet'
  block(5.29, -1.033, 0.755, 2.16)
  box(5.32, 1.21, -1.035, 0.746, 2.42, 2.2, wood)
  for (const s of [-1, 1]) {
    box(4.919, 1.21, -1.035 + s * 0.523, 0.079, 2.34, 1.012, oak)
    ball(4.821, 1.11, -1.035 + s * 0.124, 0.049, 0.051, 0.068, gold)
  }
  prop('closet', 'шкаф', 5.13, 1.19, -1.039, 0.94, 2.4, 2.177, 4.081, -1.127)
  fixture = undefined
  // Warm contact shading under furniture.
  const shadow = new T.MeshBasicMaterial({
    color: 0x34151a,
    transparent: true,
    opacity: 0.129,
    depthWrite: false,
  })
  for (const { x, z, w, d } of boxes)
    if (w > 0.3 && d > 0.3)
      for (let j = 0; j < 3; j++) plane(x, 0.014 + j * 0.001, z, w + j * 0.21, d + j * 0.2, shadow, 0, -1.571)
  // Merge static surfaces by material, leaving moving parts independent.
  const dynamic = new Set([blanket, ...flames, ...mist])
  const batches = new Map()
  for (const child of [...group.children])
    if (child.isMesh && !dynamic.has(child) && !child.material.transparent) {
      child.updateMatrix()
      let g = child.geometry
      if (g.index) g = g.toNonIndexed()
      g.applyMatrix4(child.matrix)
      if (!batches.has(child.material))
        batches.set(child.material, { pieces: [], ends: [], owners: [], total: 0 })
      const batch = batches.get(child.material)
      batch.total += g.attributes.position.count / 3
      batch.pieces.push(g)
      batch.ends.push(batch.total)
      batch.owners.push(child.userData.fixtureForFace())
      group.remove(child)
    }
  // mergeGeometries keeps triangles in submission order. Keep only the
  // end index and owner of each piece, leaving the draw-call budget unchanged.
  for (const [m, { pieces, ends, owners }] of batches) {
    const combined = mesh(mergeGeometries(pieces), m, 0, 0, 0)
    combined.userData.fixtureForFace = (face) => owners[ends.findIndex((end) => end > face)]
  }
  function update(t, night) {
    const h = S.life
    fridge.rotation.y += ((h.open ? 1.48 : 0) - fridge.rotation.y) * 0.12
    blanket.rotation.y = h.made ? 0 : -0.087
    blanket.position.z = h.made ? 3.25 : 3.432
    dishes.visible = h.dirty > 0
    food.visible = !!h.meal
    clothes.visible = !h.washed
    dial.color.set(h.radio ? 0xaaff8c : 0x82493e)
    sky.color.setScalar(1 - night * 0.74)
    ambient.intensity = 1.38 - night * 0.38
    sun.intensity = 0.62 * (1 - night)
    deskLight.intensity = h.lamp ? 3.85 : 0
    warm.color.set(h.lamp ? 0xffdf9e : 0xffc388)
    screen.color.set(S.flags.q5_3 ? 0x81b797 : 0x89c2ee)
    for (let i = 0; i < mist.length; i++) {
      let u = (t * 0.67 + i * 0.176) % 1,
        a = mist[i]
      a.visible = h.tea
      a.position.set(-1.646 + Math.sin(u * 8 + i) * 0.043, 1.44 + u * 0.462, -4)
      a.material.opacity = 0.32 * (1 - u)
    }
    for (let i = 0; i < flames.length; i++) flames[i].scale.y = 0.16 + 0.125 * Math.sin(t * 5 + i * 0.71)
    flicker.intensity = 2.3 + 0.31 * Math.sin(t * 5.37)
  }
  return { items, boxes, spawn, update, supper }
}
