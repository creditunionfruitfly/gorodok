// Rooms are assembled in local metres. A station's local +Z points into the aisle.
// Geometry, contact shadows, collision footprints and interaction volumes all use
// the same frame. Reuse the art atlas across addresses visited in one session.
const images = new Map()
function image(T, file) {
  if (typeof document === 'undefined') return null
  if (!images.has(file)) {
    const map = new T.TextureLoader().load('./' + file + '.webp')
    map.colorSpace = T.SRGBColorSpace
    map.anisotropy = 4
    images.set(file, map)
  }
  return images.get(file)
}
const PI = Math.PI,
  Q = PI / 2,
  sides = [-1, 1],
  { sin, cos, abs } = Math
const cream = 0xfae1b4,
  white = 0xfff8e9,
  brass = 0xe6ad53,
  oak = 0xaa6741,
  walnut = 0x663625,
  dark = 0x30232a,
  iron = 0x374154,
  tin = 0xa4b7ba,
  red = 0xb73d2f,
  pine = 0x285444,
  teal = 0x197071,
  blue = 0x385b85,
  gold = 0xffc15f,
  pink = 0xe88b88,
  green = 0x72954b,
  navy = 0x203c53
const colors = [red, teal, blue, brass, pine, oak]
const palette = {
  bakery: [0x9d3529, 0xffe4bb],
  cafe: [0x296965, 0xf2d7b6],
  shop: [0x664f88, 0xffecc3],
  market: [0x2f6754, 0xf0dcb4],
  post: [0x214f83, 0xffedcf],
  clock: [0x205861, 0xc2c9b3],
  school: [0x345e53, 0xffedc8],
  clinic: [0x418f9c, 0xe8f4ef],
  pharmacy: [0x1e725c, 0xfdf4dd],
  energy: [0x296891, 0xc9dbdc],
  farm: [0x94543a, 0xe5c292],
  workshop: [0x50637a, 0xe6c698],
  nursery: [0x497256, 0xd3e8c6],
  florist: [0x815174, 0xfde0d5],
  theatre: [0x79192c, 0xefbc8b],
  hotel: [0x772e38, 0xe6c899],
  cathedral: [0x193956, 0xffdf94],
  bookshop: [0x294a4a, 0xe8c298],
}
const names = {
  cafe: 'ЧАЙНАЯ',
  shop: 'ПРОДУКТЫ',
  market: 'СВЕЖИЙ УРОЖАЙ',
  post: 'ПОЧТА',
  clinic: 'ПРИЁМ',
  bakery: 'СВЕЖИЙ ХЛЕБ',
  workshop: 'МАСТЕРСКАЯ',
  energy: 'ТЕПЛОСЕТЬ',
  clock: 'ЧАСОВАЯ БАШНЯ',
  school: 'КЛАСС',
  nursery: 'ЗИМНИЙ САД',
  farm: 'УРОЖАЙ',
  pharmacy: 'АПТЕКА',
  hotel: 'ГОСТИНИЦА',
  theatre: 'ТЕАТР',
  cathedral: 'СОБОР',
  bookshop: 'КНИГИ',
  florist: 'ЦВЕТЫ',
}
export function createRoom(T, group, door) {
  const { id, kind, npc } = door
  const home = kind === 'house',
    church = kind === 'cathedral',
    play = kind === 'theatre'
  const clean = ['clinic', 'pharmacy', 'energy'].includes(kind)
  const machine = kind === 'energy' || kind === 'workshop'
  const high = church || play
  let seed = Array.from(id).reduce((t, c) => t * 37 + c.charCodeAt(0), 51) >>> 0
  const rnd = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
  const variant = seed % 6
  const [accent, plaster] = palette[kind] || [colors[variant], 0xffe4bc]
  const trim = clean ? 0x597f88 : church ? brass : walnut
  const items = [],
    boxes = [],
    animate = [],
    spawn = [0, home ? 2.18 : 1.36]
  const W = 5.15,
    D = 4.4,
    H = church ? 6.1 : play ? 5.2 : home ? 3.47 : 3.99
  const batches = new Map()
  const flat = (key, opts = {}, unlit = false) => {
    const mat = unlit
      ? new T.MeshBasicMaterial({ vertexColors: true, ...opts })
      : new T.MeshLambertMaterial({ vertexColors: true, ...opts })
    batches.set(key, { mat, p: [], n: [], u: [], c: [], ix: [] })
    return mat
  }
  flat('solid')
  flat('lit', {}, true)
  flat('sheet', { map: image(T, 'textures/cottage') })
  flat('shade', { transparent: true, opacity: 0.135, depthWrite: false }, true)
  const panels = ['02', '05', '06', '03', '10', 'lake']
  const view =
    door.id.includes('city') || ['theatre', 'hotel', 'cathedral', 'bookshop', 'florist'].includes(kind)
      ? '05'
      : panels[variant]
  const sky = flat('view', { map: image(T, 'art/' + view) }, true)
  const crops = { wood: [0.514, 0.514], rug: [0.012, 0.514], tile: [0.514, 0.01], paper: [0.012, 0.01] }
  const frame = new T.Matrix4(),
    matrix = new T.Matrix4(),
    normal = new T.Matrix3(),
    scale = new T.Vector3(),
    v = new T.Vector3(),
    rot = new T.Euler(),
    color = new T.Color()
  const body = new T.BoxGeometry(),
    picture = new T.PlaneGeometry(),
    ball = new T.SphereGeometry(1, 9, 6)
  const cylinders = new Map()
  function station(x = 0, z = 0, yaw = 0) {
    frame.makeRotationY(yaw).setPosition(x, 0, z)
  }
  function coords(x, z) {
    v.set(x, 0, z).applyMatrix4(frame)
    return [v.x, v.z]
  }
  function extents(w, d) {
    const m = frame.elements
    return [abs(w * m[0]) + abs(d * m[8]), abs(w * m[2]) + abs(d * m[10])]
  }
  function select(word, x, y, z, w, h, d, sx = x, sz = z + 1.18, key = 'see' + items.length) {
    const [a, b] = coords(x, z),
      [sw, sd] = extents(w, d)
    items.push({ id: key, word, at: [a, y, b], size: [sw, h, sd], pos: coords(sx, sz) })
  }
  function geometry(g, x, y, z, w, h, d, c, texture = 'solid', rx = 0, ry = 0, rz = 0) {
    const crop = crops[texture]
    const batch = batches.get(crop ? 'sheet' : texture)
    const { position, normal: n, uv } = g.attributes,
      offset = batch.p.length / 3
    matrix
      .makeRotationFromEuler(rot.set(rx, ry, rz))
      .scale(scale.set(w, h, d))
      .setPosition(x, y, z)
      .premultiply(frame)
    normal.getNormalMatrix(matrix)
    color.set(c)
    for (let i = 0; i < position.count; i++) {
      v.fromBufferAttribute(position, i).applyMatrix4(matrix)
      batch.p.push(v.x, v.y, v.z)
      const exposure = 0.84 + 0.16 * Math.min(1, Math.max(0, v.y))
      v.fromBufferAttribute(n, i).applyNormalMatrix(normal)
      batch.n.push(v.x, v.y, v.z)
      const f = exposure * (1 + 0.13 * Math.min(0, v.y))
      batch.c.push(color.r * f, color.g * f, color.b * f)
      const u = uv.getX(i),
        t = uv.getY(i)
      if (crop) batch.u.push(crop[0] + 0.474 * u, crop[1] + 0.474 * t)
      else batch.u.push(u, t)
    }
    for (let i = 0; i < g.index.count; i++) batch.ix.push(g.index.getX(i) + offset)
  }
  const box = (...args) => geometry(body, ...args)
  const print = (x, y, z, w, h, key, c = 0xffffff, rx = 0) => geometry(picture, x, y, z, w, h, 1, c, key, rx)
  const oval = (x, y, z, a, b, d, c, rz = 0, m = 'solid') => geometry(ball, x, y, z, a, b, d, c, m, 0, 0, rz)
  function drum(x, y, z, r, h, c, b = r, rx = 0, rz = 0, m = 'solid') {
    const k = b / r
    if (!cylinders.has(k)) cylinders.set(k, new T.CylinderGeometry(1, k, 1, 15))
    geometry(cylinders.get(k), x, y, z, r, h, r, c, m, rx, 0, rz)
  }
  function barrier(x, z, w, d, shade = true) {
    const [a, b] = coords(x, z),
      [sw, sd] = extents(w, d)
    boxes.push({ x: a, z: b, w: sw, d: sd })
    if (shade)
      for (let j = 0; j < 2; j++)
        print(x, 0.015 + j * 0.002, z, w + 0.13 + j * 0.18, d + 0.13 + j * 0.18, 'shade', dark, -Q)
  }
  function letters(text, x, y, z, w, h, bg = navy, fg = cream) {
    const key = 'label' + text + bg
    if (!batches.has(key)) {
      let map = null
      if (typeof document !== 'undefined') {
        const cv = document.createElement('canvas')
        cv.width = 512
        cv.height = Math.min(256, Math.round((512 * h) / w))
        const c = cv.getContext('2d')
        c.fillStyle = '#' + bg.toString(16).padStart(6, '0')
        c.fillRect(0, 0, 512, cv.height)
        c.fillStyle = c.strokeStyle = '#' + fg.toString(16).padStart(6, '0')
        c.lineWidth = 3
        c.strokeRect(5, 5, 502, cv.height - 10)
        c.font = 'bold ' + Math.round(cv.height * 0.58) + 'px Georgia,serif'
        c.textAlign = 'center'
        c.textBaseline = 'middle'
        c.fillText(text, 256, cv.height * 0.54, 474)
        map = new T.CanvasTexture(cv)
        map.colorSpace = T.SRGBColorSpace
      }
      flat(key, { map })
    }
    print(x, y, z, w, h, key)
  }
  function moving(x, y, z, g, c) {
    const mesh = new T.Mesh(g, new T.MeshLambertMaterial({ color: c }))
    mesh.position.set(x, y, z).applyMatrix4(frame)
    mesh.rotation.setFromRotationMatrix(frame)
    group.add(mesh)
    return mesh
  }
  function point(x, y, z, strength = 5, c = 0xffbd74, span = 7) {
    const p = new T.PointLight(c, strength, span, 1.65)
    p.position.set(x, y, z).applyMatrix4(frame)
    group.add(p)
    return p
  }
  function pictureFrame(x, y, z, w, h, key = 'view') {
    box(x, y, z, w + 0.14, h + 0.14, 0.11, walnut)
    box(x, y, z + 0.062, w + 0.057, h + 0.057, 0.025, brass)
    print(x, y, z + 0.083, w, h, key)
  }
  function windowAt(x, z, w = 2.16) {
    const h = H > 4.1 ? 2.79 : 1.76,
      y = 1.13 + h / 2
    box(x, y, z, w + 0.18, h + 0.21, 0.16, trim)
    print(x, y, z + 0.1, w, h, 'view')
    for (const s of [-1, 0, 1]) box(x + s * w * 0.49, y, z + 0.142, 0.057, h + 0.07, 0.075, cream)
    box(x, y + 0.22, z + 0.141, w, 0.062, 0.086, cream)
    box(x, 1.08, z + 0.16, w + 0.33, 0.13, 0.4, white)
    if (clean || machine || kind === 'nursery') return
    drum(x, y + h / 2 + 0.14, z + 0.25, 0.032, w + 0.66, brass, 0.032, 0, Q)
    for (const s of sides) {
      for (let j = 0; j < 5; j++)
        drum(
          x + s * (w / 2 + 0.12 - 0.095 * j),
          y,
          z + 0.245 + 0.04 * (j % 2),
          0.071,
          h + 0.27,
          j % 2 ? accent : trim,
          0.055,
          0,
          s * 0.11,
        )
      box(x + s * w * 0.47, y - 0.38, z + 0.368, 0.47, 0.074, 0.085, brass)
    }
  }
  function shelves(x, z, w, n = 4, h = 2.4) {
    barrier(x, z + 0.25, w, 0.52)
    box(x, h / 2, z, w, h, 0.1, trim)
    for (const s of sides) box(x + (s * (w - 0.082)) / 2, h / 2, z + 0.242, 0.083, h, 0.51, oak)
    for (let j = 0; j <= n; j++) {
      const y = 0.17 + ((h - 0.17) * j) / n
      box(x, y, z + 0.266, w, 0.082, 0.537, clean ? white : 0xffffff, clean ? 'solid' : 'wood')
      box(x, y - 0.01, z + 0.54, w, 0.038, 0.017, brass)
    }
  }
  function desk(x, z, w, d, h = 0.94, c = accent, cabinet = false) {
    barrier(x, z, w, d)
    box(x, h - 0.05, z, w, 0.1, d, clean ? white : 0xffffff, clean ? 'solid' : 'wood')
    if (cabinet) {
      box(x, h * 0.49, z, w - 0.13, h - 0.09, d - 0.14, c)
      const count = Math.max(1, Math.ceil(w / 0.79)),
        span = (w - 0.14) / count
      for (let i = 0; i < count; i++) {
        const a = x + span * (i - (count - 1) / 2)
        box(a, h * 0.476, z + d / 2 - 0.065, span - 0.04, h - 0.235, 0.053, trim)
        box(a, h * 0.481, z + d / 2 - 0.029, span - 0.109, h - 0.322, 0.02, c)
        box(a, h * 0.746, z + d / 2, 0.18, 0.029, 0.052, brass)
      }
    } else {
      for (const s of sides)
        for (const t of sides)
          box(x + s * (w / 2 - 0.105), h * 0.47, z + t * (d / 2 - 0.105), 0.089, h * 0.93, 0.089, c)
      box(x, h - 0.151, z, w - 0.14, 0.176, d - 0.13, c)
    }
  }
  function chair(x, z, face = 1, c = accent) {
    barrier(x, z, 0.61, 0.63)
    for (const s of sides) for (const t of sides) box(x + 0.216 * s, 0.24, z + t * 0.208, 0.056, 0.48, 0.055, trim)
    box(x, 0.47, z, 0.555, 0.132, 0.563, c)
    box(x, 0.729, z - 0.276 * face, 0.56, 0.689, 0.078, trim)
    box(x, 0.88, z - 0.271 * face, 0.49, 0.293, 0.123, c)
  }
  function foliage(x, y, z, s = 1, flowers = false, tone = red) {
    drum(x, y + s * 0.138, z, s * 0.16, s * 0.275, 0xb6613a, s * 0.113)
    drum(x, y + s * 0.271, z, s * 0.175, s * 0.05, 0xd67e50)
    for (let j = 0; j < 7; j++) {
      const u = 0.165 * s * cos(j * 2.39),
        v = 0.165 * s * sin(j * 2.39)
      const h = s * (0.49 + (j % 3) * 0.104)
      oval(x + u, y + h, z + v, 0.067 * s, 0.195 * s, 0.066 * s, j % 2 ? green : pine, -u * 3)
      if (flowers && j % 2 === 0) oval(x + u, y + h + 0.146 * s, z + v, 0.078 * s, 0.088 * s, 0.066 * s, tone)
    }
  }
  function bottle(x, y, z, c = teal, s = 1) {
    drum(x, y + 0.133 * s, z, 0.088 * s, 0.27 * s, c)
    drum(x, y + 0.296 * s, z, 0.034 * s, 0.071 * s, c, 0.088 * s)
    drum(x, y + 0.366 * s, z, 0.034 * s, 0.07 * s, c)
    drum(x, y + 0.405 * s, z, 0.037 * s, 0.043 * s, brass)
    drum(x, y + 0.146 * s, z, 0.09 * s, 0.108 * s, cream)
  }
  function books(x, y, z, n) {
    for (let i = 0; i < n; i++) {
      const x0 = x + (i - (n - 1) / 2) * 0.104,
        h = 0.305 + rnd() * 0.153
      box(x0, y + h / 2, z, 0.097, h, 0.266, colors[Math.floor(6 * rnd())])
      for (const v of [0.179, 0.804]) box(x0, y + h * v, z + 0.135, 0.074, 0.017, 0.017, brass)
    }
  }
  function library(x, z, w = 2.18) {
    shelves(x, z, w)
    for (let i = 0; i < 4; i++) books(x, 0.216 + i * 0.557, z + 0.28, Math.floor((w - 0.18) / 0.104))
    select('книга', x, 1.25, z + 0.337, w - 0.14, 2, 0.38, x, z + 1.45)
  }
  function penJar(x, y, z) {
    drum(x, y + 0.105, z, 0.094, 0.21, teal, 0.081)
    for (let i = 0; i < 6; i++)
      drum(
        x + (i - 2.5) * 0.032,
        y + 0.236,
        z + 0.032 * sin(i),
        0.014,
        0.37,
        colors[i],
        0.014,
        0,
        (2.5 - i) * 0.085,
      )
  }
  function monitor(x, y, z, large = false) {
    const w = large ? 1.23 : 0.846
    box(x, y + 0.042, z, w * 0.51, 0.077, 0.29, dark)
    box(x, y + 0.246, z, 0.143, 0.42, 0.122, iron)
    box(x, y + 0.49, z, w, w * 0.651, 0.088, iron)
    box(x, y + 0.49, z + 0.048, w - 0.08, w * 0.65 - 0.079, 0.02, 0x28445a, 'lit')
    for (let j = 0; j < 6; j++)
      box(
        x - w * 0.159,
        y + 0.63 - 0.052 * j,
        z + 0.064,
        w * (0.35 + (j % 3) * 0.119),
        0.024,
        0.009,
        j === 1 ? gold : 0x86d9cb,
        'lit',
      )
    box(x, y + 0.025, z + 0.268, 0.578, 0.041, 0.211, iron)
    for (let j = 0; j < 3; j++) box(x, y + 0.049, z + 0.22 + 0.047 * j, 0.521, 0.011, 0.035, tin)
  }
  function clock(x, y, z, r = 0.379) {
    drum(x, y, z, r, 0.105, brass, r, Q)
    drum(x, y, z + 0.053, r * 0.889, 0.048, cream, r * 0.889, Q)
    for (let j = 0; j < 12; j++) {
      const a = (PI * j) / 6
      box(
        x + r * 0.74 * sin(a),
        y + r * 0.74 * cos(a),
        z + 0.085,
        0.027,
        r * 0.184,
        0.017,
        iron,
        'solid',
        0,
        0,
        -a,
      )
    }
    for (const [a, h] of [
      [0.91, 0.59],
      [-1.32, 0.455],
    ])
      box(
        x + r * h * 0.5 * sin(a),
        y + r * h * 0.5 * cos(a),
        z + 0.102,
        0.036,
        h * r,
        0.024,
        dark,
        'solid',
        0,
        0,
        -a,
      )
    drum(x, y, z + 0.121, 0.04, 0.045, red, 0.04, Q)
  }
  function couch(x, z, c = accent) {
    barrier(x, z, 2.49, 1.09)
    box(x, 0.333, z, 2.36, 0.557, 1.03, c)
    box(x, 0.843, z - 0.431, 2.36, 0.635, 0.222, c, 'solid', -0.105)
    for (const s of sides) {
      box(x + s * 1.116, 0.519, z, 0.244, 0.66, 1.049, c)
      box(x + s * 0.491, 0.637, z + 0.055, 0.948, 0.16, 0.834, teal)
      box(x + s * 0.777, 0.9, z - 0.128, 0.403, 0.469, 0.199, s > 0 ? gold : cream, 'solid', -0.32, 0, s * -0.121)
    }
    select('диван', x, 0.653, z, 2.49, 1.16, 1.02, x, z + 1.37)
  }
  function cup(x, y, z, c = white) {
    drum(x, y + 0.014, z, 0.173, 0.032, c, 0.122)
    drum(x, y + 0.114, z, 0.104, 0.17, c, 0.075)
    drum(x, y + 0.201, z, 0.088, 0.01, walnut)
    oval(x + 0.119, y + 0.136, z, 0.056, 0.047, 0.019, c)
  }
  function samovar(x, y, z) {
    drum(x, y + 0.067, z, 0.199, 0.115, brass, 0.22)
    drum(x, y + 0.201, z, 0.084, 0.195, brass)
    oval(x, y + 0.406, z, 0.236, 0.296, 0.236, brass)
    for (const s of sides) box(x + 0.248 * s, y + 0.436, z, 0.127, 0.067, 0.088, dark)
    drum(x, y + 0.666, z, 0.207, 0.055, brass)
    drum(x, y + 0.753, z, 0.088, 0.128, trim)
    drum(x, y + 0.819, z, 0.096, 0.037, brass)
    box(x, y + 0.302, z + 0.236, 0.046, 0.049, 0.224, brass)
    drum(x, y + 0.273, z + 0.32, 0.041, 0.147, brass)
    box(x, y + 0.357, z + 0.32, 0.143, 0.047, 0.04, walnut)
  }
  function register(x, z, w = 2.74) {
    desk(x, z, w, 1.02, 1.0, accent, true)
    select('прилавок', x, 0.462, z, w - 0.05, 0.95, 0.98, x, z + 1.325, 'counter')
    box(x + w * 0.278, 1.107, z, 0.616, 0.212, 0.592, iron)
    box(x + w * 0.278, 1.247, z - 0.109, 0.496, 0.211, 0.236, tin)
    box(x + w * 0.278, 1.284, z + 0.014, 0.412, 0.1, 0.035, 0xb5ea8c, 'lit')
    for (let j = 0; j < 3; j++)
      box(x + w * 0.278, 1.222, z + 0.084 + 0.068 * j, 0.463, 0.041, 0.05, j === 2 ? gold : white)
    select('касса', x + w * 0.278, 1.21, z, 0.64, 0.418, 0.636, x + w * 0.278, z + 1.235)
    box(x - 0.08, 1.008, z + 0.196, 0.156, 0.016, 0.339, white)
    for (let j = 0; j < 6; j++) box(x - 0.08, 1.019, z + 0.086 + 0.045 * j, 0.112, 0.004, 0.012, iron)
    select('чек', x - 0.08, 1.031, z + 0.196, 0.17, 0.044, 0.369, x - 0.08, z + 1.29)
    foliage(x - w * 0.348, 1, z, 0.81, true, pink)
  }
  // A continuous aisle runs from the front door to the back wall. Side stations
  // look across the aisle. This keeps third-person camera travel unobstructed.
  const back = () => station(0, -4.17)
  const side = (s, i = 0) => station(s * 4.91, 1.54 * (2 * i - 1), -Q * s)
  for (const s of sides) {
    station(0, D * s, s > 0 ? PI : 0)
    barrier(0, 0, 2 * W + 0.3, 0.2, false)
    station(s * W, 0, -s * Q)
    barrier(0, 0, 2 * D, 0.2, false)
  }
  for (const [x, z, yaw, w] of [
    [0, -D, 0, W],
    [W, 0, -Q, D],
    [0, D, PI, W],
    [-W, 0, Q, D],
  ]) {
    station(x, z, yaw)
    box(0, H / 2, 0, 2 * w, H, 0.197, plaster, home ? 'paper' : 'solid')
    box(0, 0.565, 0.104, 2 * w, 1.13, 0.084, accent)
    for (let k = -w + 0.2; k < w; k += 0.378) box(k, 0.566, 0.159, 0.039, 1.13, 0.031, home ? oak : trim)
    for (let [y, h, c] of [
      [0.077, 0.154, trim],
      [1.122, 0.082, trim],
      [1.185, 0.027, brass],
      [H - 0.16, 0.212, trim],
      [H - 0.316, 0.066, accent],
    ])
      box(0, y, 0.165, 2 * w, h, 0.108, c)
    for (const s of sides) box((w - 0.145) * s, H / 2, 0.143, 0.219, H, 0.236, trim)
  }
  station()
  for (let a = -1; a <= 1; a++)
    for (let b of sides)
      print(3.42 * a, 0, 2.19 * b, 3.43, 4.39, clean || church ? 'tile' : 'wood', clean ? 0xcfe1e4 : 0xe9d3be, -Q)
  if (!(clean || machine || ['farm', 'nursery', 'florist', 'market'].includes(kind))) {
    print(0, 0.012, 0.37, home ? 4.75 : 2.677, home ? 4.81 : 6.98, 'rug', variant % 2 ? white : 0xc0dae4, -Q)
  }
  box(0, H, 0, W * 2, 0.07, D * 2, clean ? white : cream)
  for (let i = -2; i <= 2; i++) box(i * 2.055, H - 0.139, 0, 0.143, 0.23, D * 2, trim)
  const ambient = new T.HemisphereLight(0xfffbf3, 0xd7ada2, 1.41)
  const sun = new T.DirectionalLight(0xffeed3, 1.03)
  sun.position.set(-1.6, 3, 3.4)
  group.add(ambient, sun)
  for (let x of [-2.06, 2.06])
    for (let z of [-1.87, 1.87]) {
      const level = H - (high ? 1.27 : 0.55)
      drum(x, (H + level) / 2, z, 0.019, H - level, iron)
      drum(x, level, z, 0.096, 0.29, clean ? tin : brass, 0.303)
      drum(x, level - 0.145, z, 0.296, 0.036, 0xffe4a3, 0.296, 0, 0, 'lit')
      oval(x, level - 0.16, z, 0.13, 0.091, 0.13, 0xffedbe, 0, 'lit')
    }
  point(-1.85, 2.84, -1.36, clean ? 4.2 : 6.4, clean ? 0xddfaff : 0xffc882)
  point(2.09, 2.84, 0.87, 6, 0xffdfaf)
  back()
  for (const x of [-3.67, 3.67]) {
    windowAt(x, 0, 2.056)
    select('окно', x, 2.13, 0.09, 1.765, 1.57, 0.161, x * 0.762, play ? 2.124 : 1.46)
  }
  if (!high && !machine && !home && kind !== 'bakery') {
    const city = id === 'cafe' || id === 'cityPharmacy' || id === 'cityPost'
    const title =
      { cafeVillage: 'КАФЕ «КЕДР»', cafe: 'КАФЕ «У ТОМИ»', cityPost: 'ПОЧТАМТ', cityHotel: 'СИБИРЬ' }[id] ||
      names[kind]
    letters(title || door.ru, 0, H - 0.66, 0.07, city ? 3.76 : 3.13, 0.512, accent)
  }
  station(0, 4.19, PI)
  box(0, 1.346, 0, 1.88, 2.692, 0.215, trim)
  box(0, 1.261, 0.114, 1.606, 2.522, 0.115, oak, 'wood')
  for (const x of sides)
    for (const y of [0.681, 1.896]) {
      box(x * 0.364, y, 0.179, 0.656, 1.011, 0.051, trim)
      box(x * 0.364, y, 0.216, 0.565, 0.893, 0.034, accent)
    }
  drum(0.616, 1.21, 0.262, 0.074, 0.118, brass, 0.074, Q)
  letters('ВЫХОД', 0, 2.88, 0.096, 1.135, 0.293, pine, white)
  select('дверь', 0, 1.25, 0.149, 1.75, 2.54, 0.248, 0, 1.14, 'exit')
  for (const s of sides) {
    const x = s === 1 && home ? 1.831 : s * 2.958
    if (!clean && !machine) {
      pictureFrame(x, 2.195, 0.071, 1.757, 1.019)
      select('картина', x, 2.195, 0.137, 1.863, 1.11, 0.16, x, home && s === 1 ? 2.773 : 1.443)
    } else {
      box(x, 1.917, 0.043, 1.73, 1.151, 0.077, trim)
      for (let i = -1; i < 2; i++) {
        box(x + i * 0.541, 1.916, 0.096, 0.456, 0.849, 0.025, white)
        for (let j = 0; j < 6; j++)
          box(x + i * 0.541, 2.133 - j * 0.078, 0.12, 0.336, 0.026, 0.015, j ? iron : red)
      }
      select('документ', x, 1.911, 0.111, 1.63, 1.086, 0.13, x, 1.34)
    }
    if ((s === 1 && home) || (s === -1 && ['bakery', 'cafe'].includes(kind))) continue
    for (let j = -4; j <= 4; j++) box(x + j * 0.134, 0.474, 0.164, 0.108, 0.698, 0.179, clean ? tin : cream)
    for (const y of [0.223, 0.736]) box(x, y, 0.152, 1.384, 0.058, 0.087, trim)
  }
  if (home) {
    // The alcove behind the entry has its own bed, wall hanging and woven cover.
    const x = 1.831
    barrier(x, 1.052, 1.398, 2.096)
    box(x, 0.317, 1.051, 1.383, 0.499, 2.098, trim)
    box(x, 0.637, 0.126, 1.426, 1.262, 0.122, accent)
    box(x, 0.56, 1.073, 1.332, 0.173, 1.969, white)
    box(x, 0.638, 1.427, 1.357, 0.158, 1.326, accent)
    print(x, 0.722, 1.438, 1.351, 1.306, 'rug', variant % 2 ? cream : white, -Q)
    for (const i of sides) oval(x + 0.31 * i, 0.73, 0.449, 0.312, 0.112, 0.244, cream)
    select('кровать', x, 0.591, 1.394, 1.371, 0.48, 1.332, x, 2.911)
    select('подушка', x, 0.732, 0.45, 1.257, 0.251, 0.516, x, 2.798)
  }
  station()
  barrier(-1.7, -1.15, 0.54, 0.47)
  select('человек', -1.7, 0.93, -1.15, 0.55, 1.8, 0.5, -1.7, 0.23, 'host')
  if (['shop', 'market', 'post', 'pharmacy', 'cafe', 'bakery', 'florist', 'bookshop', 'hotel'].includes(kind))
    register(1.22, -0.998, 2.476)
  function provisions(type = 'produce') {
    shelves(0, 0.035, 2.76)
    if (type === 'bread') {
      for (let j = 0; j < 4; j++)
        for (let i = 0; i < (j % 2 ? 4 : 6); i++) {
          const x = (j % 2 ? 0.63 : 0.417) * (i - (j % 2 ? 1.5 : 2.5)),
            y = 0.235 + j * 0.553
          oval(x, y + 0.121, 0.323, j % 2 ? 0.281 : 0.16, 0.129, 0.142, j % 2 ? 0xca6d24 : 0xe4a044)
          for (let a = -1; a <= 1; a++)
            box(x + a * 0.077, y + 0.202, 0.415, 0.026, 0.103, 0.036, cream, 'solid', -0.85, 0, -0.37)
        }
      for (let j = 0; j < 4; j++)
        for (let i = 0; i < (j % 2 ? 4 : 6); i++) {
          const x = (j % 2 ? 0.63 : 0.417) * (i - (j % 2 ? 1.5 : 2.5))
          select(
            j % 2 ? 'батон' : 'булочка',
            x,
            0.364 + j * 0.553,
            0.329,
            j % 2 ? 0.576 : 0.344,
            0.318,
            0.361,
            x,
            1.469,
          )
        }
      return
    }
    if (type === 'jars') {
      for (let j = 0; j < 4; j++)
        for (let i = -4; i <= 4; i++) {
          const y = 0.215 + j * 0.558,
            x = i * 0.28
          if (j === 1) bottle(x, y, 0.336, white, 1.03)
          else {
            drum(x, y + 0.172, 0.363, 0.112, 0.34, [red, white, brass, pine][j])
            drum(x, y + 0.19, 0.363, 0.114, 0.14, cream)
            drum(x, y + 0.349, 0.363, 0.115, 0.044, tin)
          }
        }
      ;['варенье', 'молоко', 'мёд', 'огурец'].forEach((word, i) =>
        select(word, 0, 0.38 + 0.555 * i, 0.336, 2.519, 0.408, 0.282, 0, 1.49),
      )
      return
    }
    for (let k = -1; k <= 1; k++) {
      for (let row = 0; row < 3; row++) {
        const y = 0.26 + row * 0.56
        box(k * 0.851, y + 0.055, 0.35, 0.791, 0.172, 0.483, oak)
        for (let i = 0; i < 6; i++) {
          const x = k * 0.851 + ((i % 3) - 1) * 0.219
          oval(
            x,
            y + 0.2 + 0.077 * Math.floor(i / 3),
            0.431 - 0.135 * Math.floor(i / 3),
            0.112,
            0.126,
            0.111,
            [0xb73525, 0xd2962a, 0x67a444][1 + k],
          )
          if (i < 3) box(x, y + 0.342, 0.427, 0.019, 0.061, 0.019, trim)
        }
      }
      box(k * 0.851, 1.835, 0.627, 0.371, 0.182, 0.031, cream)
      letters(['75 ₽', '70 ₽', '55 ₽'][k + 1], k * 0.851, 1.837, 0.651, 0.373, 0.171, cream, dark)
      select(['яблоко', 'груша', 'капуста'][k + 1], k * 0.851, 1.04, 0.377, 0.772, 1.507, 0.471, k * 0.851, 1.512)
    }
    select('ценник', 0, 1.84, 0.65, 2.244, 0.177, 0.057, 0, 1.565)
  }
  function scales() {
    desk(0, 0.531, 2.718, 0.9, 0.81, trim, true)
    box(0, 0.947, 0.511, 0.646, 0.264, 0.465, teal)
    drum(0, 1.184, 0.549, 0.209, 0.202, tin)
    drum(0, 1.317, 0.549, 0.417, 0.099, tin, 0.312)
    clock(0, 1.04, 0.74, 0.168)
    select('весы', 0, 1.073, 0.564, 0.818, 0.697, 0.639, 0, 1.809)
    for (const x of [-0.879, 0.879]) oval(x, 0.947, 0.54, 0.19, 0.167, 0.185, green)
    select('яблоко', -0.879, 0.947, 0.54, 0.391, 0.341, 0.376, -0.879, 1.75)
  }
  function foodTable() {
    desk(0, 0.611, 2.614, 1, 0.785, trim)
    box(0, 0.798, 0.611, 1.31, 0.019, 1.019, 0xffeee0, 'tile')
    samovar(0, 0.81, 0.442)
    for (const s of sides) cup(0.844 * s, 0.785, 0.586)
    drum(0.437, 0.844, 0.798, 0.21, 0.055, cream, 0.147)
    oval(0.437, 0.899, 0.798, 0.18, 0.071, 0.18, 0xce7632)
    select('самовар', 0, 1.221, 0.442, 0.69, 0.844, 0.571, 0, 1.927)
    select('чашка', -0.844, 0.894, 0.586, 0.351, 0.27, 0.346, -0.844, 1.823)
    select('пирог', 0.437, 0.905, 0.798, 0.409, 0.199, 0.43, 0.435, 1.894)
  }
  function stove(bake) {
    barrier(0, 0.624, 2.284, 1.296)
    box(0, 1.23, 0.573, 2.208, 2.467, 1.219, cream, 'tile')
    box(0, 2.455, 0.571, 2.308, 0.115, 1.308, trim)
    box(0, (H + 2.468) / 2, 0.331, 1.104, H - 2.468, 0.642, cream)
    box(0, 0.746, 1.183, 1.354, 1.232, 0.089, dark)
    for (const s of sides) box(0.745 * s, 0.761, 1.217, 0.125, 1.437, 0.127, brass)
    for (let j = 0; j < 3; j++)
      drum(0, 0.294 + j * 0.131, 1.24, 0.091, 1.076, walnut, 0.091, 0, Q + (j % 2) * 0.122)
    for (let i = -3; i <= 3; i++) {
      const flame = moving(0.143 * i, 0.741, 1.256, new T.SphereGeometry(0.11, 8, 5), i % 2 ? 0xff8234 : gold)
      flame.material.emissive.setHex(0xce3912)
      animate.push((t) => (flame.scale.y = 1.7 + 0.86 * (1 + sin(i + t * 6.3))))
    }
    const l = point(0, 1.029, 1.62, 2, 0xff8022, 4)
    animate.push((t) => (l.intensity = 2.3 + 0.4 * cos(t * 4)))
    box(0, 1.462, 1.274, 1.801, 0.124, 0.43, trim)
    if (bake) {
      for (const i of [-1, 0, 1]) oval(i * 0.524, 1.689, 1.342, 0.226, 0.164, 0.116, gold)
      letters('ПЕКАРНЯ', 0, 2.063, 1.201, 1.493, 0.322, accent)
    } else clock(0, 1.968, 1.253, 0.345)
    select('печь', 0, 1.646, 1.261, 2.129, 1.349, 0.424, 0, 2.164)
    select('огонь', 0, 0.763, 1.236, 1.343, 0.979, 0.209, 0, 2.173)
  }
  function breadBench() {
    desk(0, 0.552, 2.66, 0.927, 0.865, accent, true)
    for (const x of [-0.911, 0.911]) {
      drum(x, 1.137, 0.414, 0.195, 0.53, cream, 0.249)
      drum(x, 1.454, 0.414, 0.108, 0.148, cream, 0.184)
      letters('МУКА', x, 1.136, 0.67, 0.343, 0.163, red)
    }
    select('мука', -0.911, 1.181, 0.419, 0.514, 0.638, 0.487, -0.91, 1.722)
    oval(0, 0.956, 0.606, 0.397, 0.116, 0.267, 0xffdd9c)
    select('тесто', 0, 1.009, 0.672, 0.793, 0.291, 0.547, 0, 1.726)
    drum(0, 1.077, 0.833, 0.064, 0.598, oak, 0.064, 0, Q)
  }
  function shelvingForMail() {
    shelves(0, 0, 2.69, 4)
    for (let j = 0; j < 4; j++)
      for (let i = -2; i <= 2; i++) {
        const x = 0.491 * i,
          y = 0.228 + 0.551 * j
        box(x, y + 0.195, 0.325, 0.445, 0.371, 0.383, j % 2 ? 0xb08960 : 0xcd9b64)
        box(x, y + 0.197, 0.325, 0.056, 0.38, 0.411, cream)
        box(x + 0.111, y + 0.185, 0.524, 0.121, 0.085, 0.015, white)
        box(x + 0.111, y + 0.183, 0.536, 0.073, 0.014, 0.009, blue)
      }
    select('посылка', 0, 1.317, 0.318, 2.45, 2.15, 0.448, 0, 1.554)
  }
  function letterDesk() {
    desk(0, 0.481, 2.4, 0.938, 0.866, accent)
    const words = ['письмо', 'конверт', 'открытка']
    for (let i = -1; i <= 1; i++) {
      const x = 0.584 * i
      box(x, 0.89, 0.476, 0.455, 0.039, 0.306, i === -1 ? white : cream)
      for (let j = -1; j <= 1; j++) box(x - 0.059, 0.915, 0.486 + 0.052 * j, 0.238, 0.013, 0.017, navy)
      box(x + 0.154, 0.926, 0.411, 0.087, 0.013, 0.083, [red, blue, teal][i + 1])
      select(words[i + 1], x, 0.918, 0.481, 0.465, 0.104, 0.321, x, 1.786)
    }
    penJar(0.996, 0.874, 0.688)
    select('карандаш', 0.996, 1.052, 0.687, 0.231, 0.438, 0.18, 0.994, 1.81)
    for (let i = -1; i <= 1; i++) {
      const x = 0.583 * i
      box(x, 1.906, 0.019, 0.468, 0.632, 0.069, white)
      box(x, 1.899, 0.063, 0.41, 0.564, 0.04, [red, pine, navy][i + 1])
      oval(x, 1.949, 0.084, 0.132, 0.165, 0.029, cream)
      letters('ТОМСК', x, 1.715, 0.101, 0.361, 0.122, cream, dark)
    }
    select('марка', 0, 1.904, 0.075, 1.626, 0.683, 0.164, 0, 1.628)
  }
  function medicalRack() {
    shelves(0, 0.021, 2.64)
    for (let j = 0; j < 4; j++)
      for (let i = -4; i <= 4; i++) {
        const x = 0.263 * i,
          y = 0.211 + 0.557 * j
        if (j === 2) bottle(x, y, 0.326, 0x783420, 0.91)
        else {
          box(x, y + 0.164, 0.331, 0.232, 0.33, 0.345, white)
          box(x, y + 0.222, 0.514, 0.229, 0.068, 0.024, [teal, blue, pine, red][j])
          box(x, y + 0.113, 0.514, 0.139, 0.025, 0.024, tin)
        }
      }
    select('лекарство', 0, 1.315, 0.342, 2.477, 1.965, 0.46, 0, 1.56)
  }
  function medicalDesk() {
    desk(0, 0.539, 2.646, 0.936, 0.885, accent, true)
    for (let i = -1; i <= 1; i++) drum(-0.863 + 0.153 * i, 0.993, 0.501, 0.104, 0.303, white, 0.104, Q)
    select('бинт', -0.864, 1.02, 0.49, 0.574, 0.284, 0.324, -0.879, 1.73)
    box(0, 0.899, 0.511, 0.461, 0.023, 0.56, white)
    for (let i = 0; i < 4; i++) box(-0.025, 0.92, 0.393 + 0.066 * i, 0.31, 0.011, 0.026, iron)
    box(0.139, 0.919, 0.297, 0.04, 0.015, 0.084, red)
    box(0.139, 0.919, 0.297, 0.095, 0.015, 0.034, red)
    select('рецепт', 0, 0.919, 0.512, 0.463, 0.091, 0.592, 0, 1.821)
    box(0.679, 0.926, 0.447, 0.324, 0.06, 0.458, tin)
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++) oval(0.682 + i * 0.104, 0.963, 0.444 + j * 0.14, 0.043, 0.026, 0.047, white)
    select('таблетка', 0.683, 0.955, 0.449, 0.358, 0.11, 0.452, 0.68, 1.775)
    box(1.089, 0.919, 0.56, 0.063, 0.065, 0.522, white)
    box(1.089, 0.955, 0.566, 0.026, 0.012, 0.384, red)
    select('градусник', 1.089, 0.955, 0.559, 0.11, 0.114, 0.53, 1.086, 1.724)
  }
  function clinicBed() {
    barrier(0, 0.716, 2.576, 1.163)
    for (let s of sides) {
      for (let j of sides) drum(s * 1.203, 0.545, 0.72 + j * 0.511, 0.041, 1.083, tin)
      box(s * 1.203, 1.056, 0.72, 0.081, 0.121, 1.114, tin)
    }
    box(0, 0.663, 0.72, 2.482, 0.276, 1.12, white)
    box(0.272, 0.813, 0.72, 1.834, 0.131, 1.121, 0x83bac0)
    oval(-0.884, 0.829, 0.712, 0.274, 0.151, 0.472, white)
    select('кровать', 0, 0.61, 0.712, 2.479, 0.767, 1.169, 0, 2.043)
    box(0, 1.905, 0.038, 0.427, 1.301, 0.08, white)
    box(0, 1.911, 0.087, 0.069, 1.131, 0.022, red)
    for (let i = -6; i <= 6; i++) box(0.08, 1.918 + i * 0.08, 0.095, i % 2 ? 0.067 : 0.126, 0.018, 0.021, iron)
  }
  function lessonDesk() {
    desk(0, 0.581, 2.547, 0.913, 0.844, trim)
    books(-0.813, 0.844, 0.456, 6)
    select('учебник', -0.828, 1.054, 0.456, 0.668, 0.511, 0.284, -0.834, 1.787)
    penJar(-0.24, 0.844, 0.562)
    select('карандаш', -0.244, 1.034, 0.568, 0.224, 0.454, 0.197, -0.25, 1.766)
    drum(0.708, 0.891, 0.5, 0.236, 0.068, trim)
    drum(0.708, 1.096, 0.5, 0.042, 0.306, brass)
    oval(0.708, 1.437, 0.5, 0.346, 0.346, 0.346, blue)
    for (let j = 0; j < 10; j++) {
      const a = j * 2.344,
        h = sin(j * 4.29) * 0.746,
        r = 0.342 * Math.sqrt(1 - h * h)
      oval(0.708 + r * cos(a), 1.437 + 0.342 * h, 0.5 + r * sin(a), 0.112, 0.107, 0.109, green)
    }
    select('глобус', 0.711, 1.344, 0.51, 0.827, 0.99, 0.79, 0.718, 1.801)
    box(0, 1.917, 0.051, 2.48, 1.327, 0.115, oak)
    box(0, 1.917, 0.126, 2.348, 1.201, 0.066, pine)
    letters('А Б В Г Д Е Ё', 0, 2.157, 0.17, 1.942, 0.354, pine, white)
    letters('2 + 3 = 5', 0, 1.674, 0.17, 1.386, 0.291, pine, white)
    box(0.016, 1.289, 0.204, 0.185, 0.04, 0.148, white)
    select('доска', 0, 1.916, 0.122, 2.381, 1.282, 0.082, 0, 1.821)
    select('мел', 0.016, 1.292, 0.211, 0.205, 0.084, 0.16, 0.018, 1.814)
  }
  function greenhouseBench(floral) {
    desk(0, 0.568, 2.693, 1.026, 0.729, trim)
    if (!floral) {
      box(0, 0.849, 0.576, 2.566, 0.28, 0.849, oak)
      box(0, 1, 0.576, 2.481, 0.058, 0.79, walnut)
      for (let i = -3; i <= 3; i++) {
        for (let j of sides) {
          const x = i * 0.344,
            z = 0.576 + j * 0.17
          drum(x, 1.239, z, 0.018, 0.422, pine)
          for (const s of sides) oval(x + 0.065 * s, 1.347, z, 0.048, 0.128, 0.047, green, -0.718 * s)
          if (i % 2 === 0) oval(x, 1.381, z + 0.053, 0.077, 0.083, 0.085, red)
        }
      }
      select('грядка', 0, 0.847, 0.605, 2.586, 0.318, 0.861, 0, 1.94)
      select('саженец', 0, 1.265, 0.553, 2.477, 0.487, 0.759, 0, 1.94)
      return
    }
    for (const i of [-1, 0, 1]) {
      foliage(i * 0.812, 0.729, 0.532, 1.27, true, [red, pink, gold][i + 1])
      select(['роза', 'букет', 'тюльпан'][i + 1], i * 0.812, 1.338, 0.533, 0.697, 1.139, 0.62, i * 0.812, 1.86)
    }
  }
  function vaseTable() {
    desk(0, 0.521, 2.658, 0.967, 0.979, accent, true)
    for (const i of [-1, 0, 1]) {
      const x = i * 0.76,
        c = [blue, teal, accent][i + 1]
      oval(x, 1.246, 0.54, 0.203, 0.314, 0.203, c)
      drum(x, 1.559, 0.54, 0.128, 0.317, c, 0.092)
      drum(x, 1.719, 0.54, 0.14, 0.051, brass)
      for (let j = -1; j <= 1; j++) {
        drum(x + j * 0.093, 1.965, 0.54, 0.016, 0.658, green, 0.016, 0, -j * 0.336)
        oval(x + j * 0.181, 2.231 - 0.121 * abs(j), 0.54, 0.104, 0.151, 0.09, [gold, red, pink][i + 1], -j * 0.312)
      }
    }
    select('ваза', 0, 1.337, 0.539, 2.061, 0.732, 0.437, 0, 1.832)
    select('цветок', 0, 2.081, 0.538, 2.122, 0.593, 0.269, 0, 1.75)
  }
  function watering() {
    desk(0, 0.466, 2.577, 0.793, 0.784, trim)
    drum(-0.622, 0.973, 0.476, 0.214, 0.42, teal)
    drum(-0.927, 1.106, 0.482, 0.037, 0.413, teal, 0.064, 0, 0.79)
    drum(-1.079, 1.26, 0.484, 0.096, 0.065, brass, 0.051, 0, 0.79)
    for (const i of sides) box(-0.621 + i * 0.144, 1.321, 0.472, 0.037, 0.282, 0.042, teal)
    box(-0.621, 1.458, 0.472, 0.328, 0.038, 0.054, teal)
    select('лейка', -0.8, 1.139, 0.473, 0.769, 0.749, 0.467, -0.798, 1.731)
    for (let i = 0; i < 3; i++) {
      const x = 0.174 + i * 0.327
      box(x, 0.981, 0.42, 0.226, 0.391, 0.11, cream)
      box(x, 1.134, 0.476, 0.225, 0.07, 0.013, [red, teal, gold][i])
      oval(x, 0.951, 0.486, 0.074, 0.077, 0.022, green)
    }
    select('семя', 0.174, 0.979, 0.461, 0.237, 0.407, 0.161, 0.177, 1.768)
    select('пакетик', 0.83, 0.979, 0.46, 0.249, 0.409, 0.17, 0.83, 1.77)
  }
  function workshop(carver = false) {
    desk(0, 0.614, 2.632, 1.097, 0.86, walnut)
    box(0, 1.988, 0.037, 2.657, 1.551, 0.085, accent)
    for (let j = -3; j <= 3; j++) box(0.347 * j, 1.981, 0.09, 0.024, 1.534, 0.032, trim)
    for (let i = -1; i <= 1; i++) {
      const x = 0.853 * i
      drum(x, 1.883, 0.157, 0.046, 0.974, oak)
      if (i < 1) box(x, 2.333, 0.161, i ? 0.466 : 0.634, i ? 0.203 : 0.134, 0.139, tin)
      else {
        box(x, 2.151, 0.156, 0.113, 0.571, 0.063, tin)
        drum(x, 1.595, 0.154, 0.079, 0.411, red)
      }
    }
    select('молоток', -0.853, 1.897, 0.168, 0.493, 1.041, 0.212, -0.863, 1.979)
    select('отвёртка', 0.857, 1.953, 0.175, 0.178, 1.133, 0.147, 0.864, 1.981)
    if (carver) {
      box(0, 0.928, 0.579, 2.289, 0.116, 0.479, iron)
      for (const s of sides) {
        box(0.879 * s, 1.166, 0.581, 0.297, 0.549, 0.446, teal)
        drum(0.678 * s, 1.23, 0.584, 0.078, 0.272, tin, 0.078, 0, Q)
      }
      const wood = moving(0, 1.229, 0.581, new T.CylinderGeometry(0.142, 0.109, 1.117, 12), oak)
      wood.rotateZ(Q)
      animate.push((t) => (wood.rotation.y = t * 1.58))
      for (let i = -2; i <= 2; i++) drum(i * 0.161, 1.229, 0.582, 0.156, 0.052, brass, 0.156, 0, Q)
      select('резьба', 0, 1.217, 0.587, 1.491, 0.52, 0.543, 0, 1.963)
    } else {
      drum(-0.479, 0.963, 0.606, 0.224, 0.161, iron)
      box(-0.477, 1.112, 0.611, 0.706, 0.249, 0.314, teal)
      for (const s of sides) box(-0.476 + 0.19 * s, 1.277, 0.611, 0.16, 0.21, 0.39, tin)
      drum(0.047, 1.138, 0.611, 0.044, 0.447, tin, 0.044, 0, Q)
      drum(0.23, 1.139, 0.615, 0.023, 0.443, iron)
      select('тиски', -0.325, 1.13, 0.629, 1.194, 0.569, 0.48, -0.302, 1.941)
      box(0.856, 0.896, 0.708, 0.642, 0.071, 0.409, 0xffeedf, 'wood')
      for (let j = 0; j < 4; j++) drum(0.659 + 0.11 * j, 0.984, 0.709, 0.033, 0.116, tin)
      select('болт', 0.859, 0.983, 0.706, 0.582, 0.186, 0.375, 0.86, 1.934)
    }
    select('верстак', 0, 0.552, 0.594, 2.638, 0.637, 1.062, 0, 2.001)
  }
  function matryoshka() {
    desk(0, 0.521, 2.663, 0.881, 0.869, trim, true)
    for (let i = 0; i < 5; i++) {
      const s = 1.14 - i * 0.18,
        x = -0.935 + 0.51 * i,
        c = [red, teal, blue, accent, red][i]
      oval(x, 0.869 + s * 0.283, 0.407, 0.218 * s, 0.327 * s, 0.232 * s, c)
      oval(x, 0.869 + s * 0.602, 0.407, 0.19 * s, 0.198 * s, 0.19 * s, c)
      oval(x, 0.869 + s * 0.603, 0.407 + s * 0.117, 0.137 * s, 0.139 * s, 0.093 * s, cream)
      for (const t of sides)
        oval(x + 0.057 * t * s, 0.869 + s * 0.605, 0.407 + s * 0.207, 0.012 * s, 0.017 * s, 0.012 * s, dark)
      oval(x, 0.869 + s * 0.554, 0.407 + s * 0.207, 0.03 * s, 0.013 * s, 0.012 * s, red)
      drum(x, 0.869 + s * 0.223, 0.407, 0.221 * s, 0.043 * s, brass)
      oval(x, 0.869 + s * 0.328, 0.407 + s * 0.221, 0.07 * s, 0.062 * s, 0.016 * s, gold)
    }
    select('матрёшка', -0.942, 1.286, 0.405, 0.509, 0.843, 0.537, -0.921, 1.754)
    select('матрёшка', -0.424, 1.194, 0.405, 0.427, 0.724, 0.437, -0.422, 1.754)
    select('игрушка', 0.586, 1.172, 0.411, 1.431, 0.58, 0.42, 0.582, 1.755)
  }
  function serverRack() {
    barrier(0, 0.489, 2.66, 1.035)
    for (let i = -1; i <= 1; i++) {
      const x = i * 0.888
      box(x, 1.382, 0.469, 0.871, 2.762, 0.866, iron)
      box(x, 1.385, 0.897, 0.789, 2.669, 0.083, dark)
      for (let j = 0; j < 15; j++) {
        const y = 0.198 + 0.166 * j
        box(x, y, 0.967, 0.721, 0.133, 0.104, navy)
        for (let k = 0; k < 4; k++)
          box(x - 0.271 + k * 0.061, y, 1.032, 0.038, 0.07, 0.041, k + j === 6 ? gold : 0x5be4be, 'lit')
        for (let k = 0; k < 7; k++) box(x + 0.023 + 0.045 * k, y, 1.028, 0.027, 0.078, 0.027, iron)
      }
    }
    select('сервер', 0, 1.33, 0.958, 2.485, 2.451, 0.195, 0, 1.954)
    letters('ВЫЧИСЛИТЕЛЬНЫЙ ЦЕНТР', 0, 3.114, 0.141, 3.378, 0.432, navy)
  }
  function circuit() {
    barrier(0, 0.532, 2.829, 1.024)
    box(0, 0.16, 0.507, 2.849, 0.331, 1.041, iron)
    for (let i of sides) {
      drum(i * 0.923, 1.259, 0.532, 0.38, 1.787, tin)
      oval(i * 0.923, 2.154, 0.532, 0.379, 0.234, 0.376, tin)
      for (let j of [0.617, 1.277, 1.962]) drum(i * 0.923, j, 0.528, 0.394, 0.091, i > 0 ? red : blue)
      drum(0.925 * i, 2.686, 0.518, 0.064, 0.714, i > 0 ? red : blue)
      drum(0.482 * i, 3.071, 0.519, 0.07, 0.93, i > 0 ? red : blue, 0.07, 0, Q)
      clock(i * 0.926, 1.571, 0.928, 0.17)
    }
    box(0, 1.228, 0.521, 0.706, 1.437, 0.638, teal)
    for (let i = 0; i < 8; i++) box(0, 0.631 + 0.165 * i, 0.871, 0.65, 0.064, 0.112, brass)
    select('теплообменник', 0, 1.188, 0.629, 0.798, 1.55, 0.729, 0, 1.941)
    select('бак', -0.941, 1.227, 0.565, 0.807, 2.071, 0.782, -0.927, 1.951)
    select('давление', 0.926, 1.575, 0.989, 0.422, 0.437, 0.244, 0.909, 1.943)
    select('труба', 0.374, 3.06, 0.523, 1.571, 0.201, 0.191, 0, 2.079)
  }
  function office() {
    desk(0, 0.566, 2.847, 1, 0.836, trim, true)
    monitor(0, 0.836, 0.433, true)
    penJar(1.07, 0.842, 0.712)
    for (let i = 0; i < 3; i++) box(-1.029, 0.86 + i * 0.072, 0.592, 0.437, 0.07, 0.57, colors[i])
    select('папка', -1.024, 0.996, 0.606, 0.486, 0.281, 0.586, -1.02, 1.85)
    select('экран', 0, 1.358, 0.461, 1.25, 0.798, 0.131, 0, 1.94)
    select('клавиатура', 0, 0.873, 0.715, 0.614, 0.096, 0.243, 0, 1.91)
  }
  function grandfather() {
    barrier(0, 0.419, 1.187, 0.918)
    box(0, 1.435, 0.431, 1.112, 2.875, 0.718, walnut)
    box(0, 1.007, 0.819, 0.821, 1.58, 0.089, 0x251827)
    for (let y of [0.171, 1.822, 2.901]) box(0, y, 0.437, 1.253, 0.147, 0.941, oak)
    for (let x of [-0.458, 0.458]) drum(x, 1.493, 0.812, 0.063, 2.762, brass)
    clock(0, 2.346, 0.848, 0.444)
    const pendulum = moving(
      0,
      1.741,
      0.92,
      new T.CylinderGeometry(0.021, 0.021, 1.12, 8).translate(0, -0.54, 0),
      brass,
    )
    const weight = new T.Mesh(new T.CylinderGeometry(0.158, 0.158, 0.061, 18), pendulum.material)
    weight.rotation.x = Q
    weight.position.y = -1.08
    pendulum.add(weight)
    animate.push((t) => (pendulum.rotation.z = 0.196 * sin(3.091 * t)))
    select('часы', 0, 2.322, 0.868, 1.051, 1.067, 0.314, 0, 1.916)
    select('маятник', 0, 1.039, 0.926, 0.743, 1.419, 0.213, 0, 1.921)
    for (const s of sides) clock(s * 1.534, 2.08, 0.147, 0.563)
  }
  function bell() {
    barrier(0, 0.494, 2.499, 0.904)
    for (let x of [-1, 1]) box(x, 1.238, 0.469, 0.177, 2.48, 0.343, walnut)
    box(0, 2.414, 0.478, 2.479, 0.219, 0.496, oak)
    drum(0, 1.991, 0.476, 0.056, 0.646, iron)
    drum(0, 1.328, 0.473, 0.282, 0.921, brass, 0.618)
    drum(0, 0.886, 0.472, 0.682, 0.106, brass)
    drum(0, 0.813, 0.471, 0.051, 0.521, iron)
    oval(0, 0.607, 0.471, 0.119, 0.133, 0.117, dark)
    select('колокол', 0, 1.345, 0.484, 1.407, 1.494, 1.21, 0, 2.067)
  }
  function piano() {
    barrier(0, 0.532, 2.229, 0.938)
    box(0, 0.689, 0.379, 2.18, 1.382, 0.623, dark)
    box(0, 1.399, 0.41, 2.275, 0.101, 0.734, walnut)
    box(0, 0.791, 0.737, 2.164, 0.139, 0.505, walnut)
    for (let i = -17; i <= 17; i++) {
      box(0.056 * i, 0.908, 0.835, 0.053, 0.079, 0.32, white)
      if (i < 17 && ![2, 6].includes((i + 17) % 7)) box(0.056 * i + 0.029, 0.956, 0.765, 0.034, 0.063, 0.199, dark)
    }
    for (const s of sides) box(0.229 * s, 0.102, 0.823, 0.086, 0.031, 0.216, brass)
    box(0, 1.221, 0.722, 0.772, 0.371, 0.025, cream)
    for (let j = -2; j <= 2; j++) box(0, 1.215 + j * 0.027, 0.746, 0.658, 0.006, 0.009, iron)
    for (let i = -4; i <= 4; i++) oval(i * 0.07, 1.214 + 0.042 * cos(i * 2.12), 0.756, 0.024, 0.017, 0.012, iron)
    select('пианино', 0, 0.533, 0.653, 2.22, 0.974, 0.811, 0, 1.829)
    select('ноты', 0, 1.224, 0.738, 0.805, 0.438, 0.113, 0, 1.877)
  }
  function artStudio() {
    barrier(0, 0.509, 1.886, 1.012)
    for (const s of sides) box(0.449 * s, 1.258, 0.524, 0.124, 2.637, 0.123, oak, 'solid', 0, 0, 0.233 * s)
    box(0, 1.272, 0.546, 0.127, 2.722, 0.148, oak)
    box(0, 1.028, 0.638, 1.941, 0.126, 0.333, walnut)
    pictureFrame(0, 1.68, 0.717, 1.567, 1.113)
    select('мольберт', 0, 0.547, 0.507, 1.826, 0.991, 0.363, 0, 1.917)
    select('полотно', 0, 1.704, 0.774, 1.679, 1.188, 0.175, 0, 1.947)
    desk(-1.937, 0.504, 1.315, 0.845, 0.794, trim)
    oval(-2.073, 0.824, 0.549, 0.369, 0.034, 0.265, cream)
    for (let i = -2; i <= 2; i++)
      oval(-2.07 + 0.118 * i, 0.854, 0.567 + 0.061 * cos(i * 1.54), 0.051, 0.023, 0.068, colors[2 + i])
    select('палитра', -2.067, 0.847, 0.572, 0.752, 0.141, 0.561, -2.14, 1.779)
    drum(-1.475, 0.921, 0.486, 0.101, 0.226, blue)
    for (let i = -1; i <= 1; i++) {
      drum(-1.47 + 0.05 * i, 1.139, 0.487, 0.019, 0.523, oak, 0.019, 0, -i * 0.173)
      oval(-1.47 + i * 0.099, 1.429, 0.486, 0.036, 0.077, 0.033, walnut)
    }
    select('кисть', -1.473, 1.24, 0.486, 0.249, 0.568, 0.144, -1.48, 1.776)
  }
  function sixStrings() {
    barrier(0, 0.49, 2.412, 0.997)
    oval(-0.425, 0.68, 0.497, 0.361, 0.427, 0.145, 0xe39e4d)
    oval(-0.425, 1.044, 0.497, 0.266, 0.316, 0.144, 0xe39e4d)
    drum(-0.425, 0.917, 0.645, 0.112, 0.04, dark, 0.112, Q)
    box(-0.425, 1.593, 0.523, 0.129, 1.023, 0.145, walnut)
    box(-0.425, 2.118, 0.522, 0.192, 0.377, 0.133, oak)
    box(-0.425, 0.571, 0.642, 0.259, 0.081, 0.046, walnut)
    for (let i = 0; i < 6; i++) box(-0.467 + 0.0165 * i, 1.333, 0.689, 0.006, 1.564, 0.011, tin)
    select('гитара', -0.427, 1.277, 0.523, 0.726, 2.06, 0.347, -0.426, 1.87)
    for (let i = 0; i < 3; i++)
      drum(0.576 + 0.248 * cos(2.094 * i), 0.35, 0.49 + 0.236 * sin(2.094 * i), 0.023, 0.7, tin)
    drum(0.574, 0.797, 0.496, 0.339, 0.344, red)
    drum(0.574, 0.972, 0.496, 0.348, 0.041, cream)
    for (let j = 0; j < 10; j++)
      drum(0.574 + 0.337 * cos(j * 0.628), 0.793, 0.495 + 0.337 * sin(j * 0.628), 0.018, 0.331, tin)
    select('барабан', 0.567, 0.813, 0.512, 0.734, 0.421, 0.714, 0.574, 1.832)
  }
  function gardenTools() {
    barrier(0, 0.36, 2.741, 0.673)
    box(0, 1.394, 0.062, 2.746, 0.196, 0.08, oak)
    for (let i = -1; i <= 1; i++) {
      const x = 0.823 * i
      drum(x, 1.198, 0.274, 0.038, 1.609, oak)
      if (i === -1) {
        box(x, 1.979, 0.285, 0.669, 0.089, 0.104, tin)
        for (let j = -3; j <= 3; j++) box(x + 0.098 * j, 1.912, 0.349, 0.036, 0.179, 0.048, tin)
      } else if (!i) {
        box(x, 0.343, 0.295, 0.385, 0.49, 0.054, tin)
        box(x, 2.018, 0.273, 0.208, 0.061, 0.078, trim)
      } else drum(x, 0.304, 0.276, 0.087, 0.517, 0xc48b4b, 0.26)
      select(['грабли', 'лопата', 'метла'][i + 1], x, 1.078, 0.301, 0.635, 2.036, 0.296, x, 1.367)
    }
  }
  function dairy() {
    desk(0, 0.542, 2.74, 1.031, 0.77, trim, true)
    for (const i of [-1, 0, 1]) {
      const x = 0.835 * i
      if (i < 0) {
        for (let j = -1; j <= 1; j++) bottle(x + j * 0.232, 0.773, 0.528, white, 1.184)
      } else if (!i) {
        drum(x, 1.113, 0.479, 0.208, 0.664, tin, 0.26)
        drum(x, 1.486, 0.48, 0.247, 0.086, iron)
        for (const j of sides) box(0.266 * j, 1.321, 0.482, 0.121, 0.111, 0.077, tin)
      } else {
        for (let j = 0; j <= 1; j++) drum(x, 0.867 + j * 0.184, 0.496, 0.328, 0.187, gold)
        for (let j = -1; j <= 1; j++) oval(x + j * 0.156, 1.014, 0.777, 0.042, 0.033, 0.041, oak)
      }
      select(['молоко', 'бак', 'сыр'][i + 1], x, 1.142, 0.489, 0.759, 0.79, 0.694, x, 1.898)
    }
    letters('МОЛОКО', 0, 2.089, 0.065, 1.619, 0.348, pine)
  }
  function hayloft() {
    barrier(0, 0.682, 2.767, 1.274)
    for (let i = 0; i < 3; i++) {
      const x = -0.412 + 0.813 * (i % 2),
        y = 0.413 + 0.778 * Math.floor(i / 2)
      box(x, y, 0.661, 0.756, 0.766, 1.093, 0xc99641)
      for (let j = -5; j <= 5; j++)
        box(x, y + 0.066 * j, 1.211, 0.716 + rnd() * 0.052, 0.032, 0.032, j % 2 ? gold : 0xaa6d31)
      for (let s of sides) box(x + 0.213 * s, y, 0.668, 0.053, 0.788, 1.141, cream)
    }
    for (const s of sides) {
      drum(1.167, 0.262, 0.696, 0.272, 0.513, oak, 0.249)
      drum(1.167, 0.742, 0.696, 0.246, 0.459, oak, 0.281)
      drum(1.167, 0.469 + s * 0.277, 0.696, 0.288, 0.076, iron)
    }
    select('сено', -0.071, 0.719, 0.67, 1.621, 1.364, 1.175, -0.049, 2.071)
    select('бочка', 1.183, 0.509, 0.69, 0.549, 0.963, 0.589, 0.984, 2.003)
  }
  function hotelDesk() {
    box(0, 1.487, 0.011, 3.028, 1.691, 0.118, walnut)
    for (let j = -1; j <= 1; j++)
      for (let i = -3; i <= 3; i++) {
        const x = 0.412 * i,
          y = 1.482 + 0.53 * j
        box(x, y, 0.081, 0.354, 0.471, 0.071, accent)
        drum(x, y + 0.073, 0.127, 0.049, 0.063, brass, 0.049, Q)
        box(x, y - 0.024, 0.13, 0.033, 0.168, 0.033, brass)
        box(x + 0.028, y - 0.092, 0.132, 0.068, 0.044, 0.033, brass)
        box(x, y - 0.167, 0.12, 0.135, 0.05, 0.021, cream)
      }
    select('ключ', 0, 1.483, 0.126, 2.942, 1.573, 0.162, 0, 1.177)
    clock(0, 2.776, 0.116, 0.319)
    select('часы', 0, 2.799, 0.139, 0.639, 0.656, 0.146, 0, 1.569)
  }
  function luggage() {
    barrier(0, 0.507, 2.737, 1.081)
    for (let i = -1; i <= 1; i++) {
      const x = 0.736 * i,
        h = 0.724 + 0.217 * (1 - (i % 2))
      box(x, h / 2 + 0.081, 0.496, 0.693, h, 0.486, [red, teal, oak][i + 1])
      for (const s of sides) {
        box(x + s * 0.211, h / 2 + 0.083, 0.496, 0.06, h + 0.02, 0.508, trim)
        drum(x + s * 0.187, 0.084, 0.512, 0.083, 0.052, dark, 0.083, Q)
        box(x + s * 0.098, h + 0.228, 0.506, 0.038, 0.281, 0.033, brass)
      }
      box(x, h + 0.348, 0.512, 0.247, 0.056, 0.071, trim)
    }
    select('чемодан', 0, 0.657, 0.484, 2.203, 1.292, 0.535, 0, 1.753)
  }
  function instruments() {
    barrier(0, 0.59, 2.67, 0.91)
    box(0, 1.226, 0.419, 2.549, 2.449, 0.559, tin)
    for (const i of sides) {
      const x = 0.626 * i
      box(x, 1.248, 0.719, 1.185, 2.317, 0.065, navy)
      clock(x, 1.828, 0.785, 0.322)
      for (let j = -2; j < 3; j++) drum(x + 0.171 * j, 1.184, 0.793, 0.057, 0.103, j === 0 ? red : green, 0.057, Q)
      for (let j = 0; j < 4; j++) box(x, 0.437 + j * 0.12, 0.776, 0.91, 0.058, 0.075, iron)
    }
    select('счётчик', -0.614, 1.86, 0.813, 0.784, 0.79, 0.187, -0.631, 1.671)
    select('выключатель', 0.65, 1.173, 0.803, 1.061, 0.302, 0.162, 0.662, 1.74)
    select('напряжение', 0.616, 1.838, 0.853, 0.751, 0.769, 0.279, 0.635, 1.712)
  }
  function dais() {
    barrier(0, 0.811, 5.122, 1.594)
    box(0, 0.229, 0.82, 5.103, 0.476, 1.617, 0xffffff, 'wood')
    for (const y of [0.037, 0.386]) box(0, y, 1.645, 5.122, 0.049, 0.051, brass)
    pictureFrame(0, 1.898, 0.139, 4.714, 2.884)
    for (const s of sides) {
      for (let j = 0; j < 12; j++)
        drum(
          s * (2.773 - j * 0.109),
          2.44,
          0.571 + 0.063 * (j % 2),
          0.116,
          4.09,
          j % 2 ? 0x84242c : 0x581526,
          0.076,
          0,
          s * 0.111,
        )
      box(2.213 * s, 2.103, 0.742, 1.383, 0.13, 0.088, brass)
      select('занавес', 2.226 * s, 2.271, 0.635, 1.229, 3.709, 0.324, 1.886 * s, 2.283)
    }
    for (let i = -5; i <= 5; i++) oval(0.486 * i, 4.127, 0.916, 0.443, 0.448, 0.221, accent)
    select('сцена', 0, 0.349, 1.591, 4.67, 0.553, 0.156, 0, 2.584)
    for (let i = -6; i <= 6; i++) drum(0.346 * i, 0.512, 1.471, 0.067, 0.11, gold, 0.067, Q, 0, 'lit')
  }
  function poster() {
    box(0, 1.77, 0.039, 1.517, 2.312, 0.145, brass)
    box(0, 1.77, 0.134, 1.423, 2.22, 0.066, accent)
    letters('ПРЕМЬЕРА', 0, 2.598, 0.188, 1.232, 0.303, accent)
    letters('МЕТЕЛЬ', 0, 1.249, 0.188, 1.2, 0.314, cream, accent)
    letters('19:00', 0, 0.879, 0.183, 0.703, 0.204, accent)
    print(0, 1.911, 0.174, 1.196, 0.789, 'view')
    select('афиша', 0, 1.709, 0.161, 1.558, 2.279, 0.216, 0, 1.432)
  }
  function altar() {
    barrier(0, 0.377, 4.729, 0.619)
    for (let i = -2; i <= 2; i++) {
      const x = 0.915 * i,
        y = i ? 1.914 : 2.247
      box(x, 2.14, 0.117, 0.973, 4.276, 0.26, 0x70452f)
      box(x, y, 0.271, 0.853, 1.717, 0.102, brass)
      box(x, y, 0.329, 0.717, 1.598, 0.077, i % 2 ? red : navy)
      drum(x, y + 0.342, 0.389, 0.276, 0.051, gold, 0.276, Q)
      oval(x, y + 0.335, 0.432, 0.151, 0.21, 0.053, walnut)
      oval(x, y - 0.286, 0.436, 0.286, 0.466, 0.077, teal)
      for (const s of sides) drum(x + s * 0.431, 2.332, 0.376, 0.049, 3.824, brass)
      drum(x, 3.539, 0.476, 0.273, 0.045, brass, 0.273, Q)
      drum(x, 3.54, 0.511, 0.159, 0.039, navy, 0.159, Q)
    }
    box(0, 4.547, 0.276, 0.111, 1.538, 0.123, gold)
    box(0, 4.797, 0.276, 0.892, 0.111, 0.121, gold)
    box(0, 5.118, 0.276, 0.449, 0.086, 0.123, gold)
    box(0, 4.091, 0.276, 0.516, 0.081, 0.121, gold, 'solid', 0, 0, -0.244)
    select('икона', 0, 2.03, 0.439, 4.447, 2.168, 0.187, 0, 1.661)
    select('крест', 0, 4.57, 0.302, 0.946, 1.554, 0.191, 0, 3.042)
  }
  function candles() {
    barrier(0, 0.545, 1.266, 1.099)
    drum(0, 0.131, 0.543, 0.314, 0.251, brass, 0.463)
    drum(0, 0.611, 0.543, 0.124, 0.833, brass, 0.169)
    drum(0, 1.017, 0.545, 0.583, 0.166, brass, 0.289)
    for (let i = 0; i < 12; i++) {
      const a = (i * PI) / 6,
        x = 0.404 * cos(a),
        z = 0.549 + 0.404 * sin(a),
        h = 0.21 + 0.18 * rnd()
      drum(x, 1.092 + h / 2, z, 0.031, h, cream)
      oval(x, 1.13 + h, z, 0.024, 0.068, 0.024, 0xffdc6d, 0, 'lit')
    }
    select('свеча', 0, 1.348, 0.543, 0.939, 0.514, 0.917, 0, 2.007)
  }
  function chandelier() {
    drum(0, (H + 3.914) / 2, 0, 0.043, H - 3.914, brass)
    drum(0, 3.924, 0, 0.782, 0.116, brass, 0.674)
    for (let j = 0; j < 13; j++) {
      const a = (2 * PI * j) / 13,
        x = 0.75 * cos(a),
        z = 0.75 * sin(a)
      drum(x, 4.104, z, 0.035, 0.346, cream)
      oval(x, 4.298, z, 0.058, 0.12, 0.058, 0xffe8ad, 0, 'lit')
      oval(x, 3.794, z, 0.052, 0.124, 0.054, brass)
    }
    select('люстра', 0, 4.044, 0, 1.684, 0.909, 1.603, 0, 2.315)
    point(0, 3.729, 0, 5, 0xffdb86)
  }
  function floralStrip() {
    desk(0, 0.494, 2.682, 0.862, 0.623, oak)
    for (let j = -2; j <= 2; j++)
      foliage(0.526 * j, 0.623, 0.497, 0.963 + 0.201 * cos(4 * j), true, j % 2 ? gold : red)
    select('цветок', 0, 1.039, 0.492, 2.565, 1.062, 0.596, 0, 1.805)
  }
  function openBook() {
    desk(0, 0.573, 2.532, 1.031, 0.812, trim)
    for (let i = 0; i < 4; i++) box(-0.885, 0.851 + i * 0.078, 0.543, 0.492, 0.078, 0.664, colors[i])
    for (const s of sides) {
      box(0.213 * s, 0.868, 0.623, 0.421, 0.08, 0.571, cream, 'solid', 0, 0, 0.103 * s)
      for (let j = -3; j <= 3; j++)
        box(0.216 * s, 0.918, 0.62 + 0.059 * j, 0.294, 0.012, 0.018, iron, 'solid', 0, 0, 0.103 * s)
    }
    box(0.048, 0.932, 0.649, 0.04, 0.014, 0.706, red)
    penJar(0.872, 0.835, 0.489)
    select('страница', 0, 0.939, 0.598, 0.861, 0.131, 0.561, 0, 1.879)
    select('закладка', 0.053, 0.941, 0.968, 0.079, 0.064, 0.144, 0, 1.93)
    select('обложка', -0.878, 1.021, 0.566, 0.55, 0.346, 0.688, -0.89, 1.839)
  }
  function waiting() {
    for (let i = -1; i <= 1; i++) chair(0.768 * i, 0.547, 1, i ? teal : accent)
    select('сиденье', 0, 0.506, 0.54, 2.118, 0.986, 0.632, 0, 1.732)
  }
  function dining() {
    desk(0, 0.79, 1.48, 1.216, 0.796, trim)
    for (const i of sides) {
      barrier(1.062 * i, 0.744, 0.527, 0.704)
      box(1.067 * i, 0.309, 0.744, 0.506, 0.588, 0.705, accent)
      box(1.302 * i, 0.813, 0.744, 0.108, 0.897, 0.709, trim)
      cup(0.392 * i, 0.796, 0.621)
    }
    foliage(0, 0.796, 0.993, 0.69, true)
    select('стол', 0, 0.54, 0.813, 1.482, 0.601, 1.181, 0, 2.189)
    select('стул', 1.078, 0.64, 0.769, 0.593, 0.987, 0.749, 1.082, 1.882)
  }
  function menu() {
    box(0, 1.94, 0.091, 1.767, 1.916, 0.114, oak)
    box(0, 1.943, 0.173, 1.651, 1.794, 0.069, pine)
    const rows = id === 'cafeVillage' ? ['МЕНЮ', 'ЩИ', 'БЛИНЫ', 'ЧАЙ'] : ['МЕНЮ', 'СУП', 'КОФЕ', 'БЛИНЫ']
    rows.forEach((s, j) => letters(s, 0, 2.516 - j * 0.377, 0.223, 1.246, 0.281, pine, j === 0 ? gold : cream))
    select('меню', 0, 1.94, 0.177, 1.694, 1.869, 0.176, 0, 1.358)
  }
  function roomStudy() {
    for (let row = 0; row <= 1; row++) {
      const x = (row ? 1 : -1) * 0.697,
        z = 0.591
      desk(x, z, 1.24, 0.816, 0.727, trim)
      box(x, 0.75, z, 0.371, 0.04, 0.52, teal)
      box(x + 0.31, 0.772, z, 0.073, 0.049, 0.432, brass)
      select(row ? 'линейка' : 'тетрадь', x, 0.769, z, 0.813, 0.088, 0.543, x, 1.756)
    }
    select('парта', 0, 0.373, 0.563, 2.619, 0.707, 0.818, 0, 1.824)
  }
  function travel() {
    desk(0, 0.574, 2.668, 0.94, 0.761, accent, true)
    for (const s of sides) drum(0.763 * s, 1.121, 0.578, 0.319, 0.182, iron, 0.319, Q)
    for (const s of sides) drum(0.763 * s, 1.122, 0.687, 0.199, 0.081, tin, 0.199, Q)
    select('колесо', -0.76, 1.12, 0.583, 0.654, 0.674, 0.276, -0.76, 1.825)
    box(0, 0.793, 0.561, 0.544, 0.058, 0.47, cream)
    for (let i = 0; i < 4; i++) box(0, 0.831, 0.471 + i * 0.055, 0.431, 0.014, 0.02, red)
    select('билет', 0, 0.814, 0.571, 0.544, 0.1, 0.481, 0, 1.791)
    letters('АВТОБУС № 17', 0, 2.133, 0.084, 2.447, 0.444, blue, white)
    select('маршрут', 0, 2.133, 0.086, 2.419, 0.404, 0.146, 0, 1.631)
  }
  const sofa = () => couch(0, 0.665)
  const bread = () => provisions('bread'),
    jars = () => provisions('jars')
  const store = () => library(0, 0.05)
  const sideRooms = {
    bakery: [bread, breadBench, jars, scales],
    shop: [provisions, scales, bread, jars],
    market: [jars, provisions, scales, bread],
    post:
      id === 'cityPost'
        ? [letterDesk, waiting, shelvingForMail, office]
        : [shelvingForMail, letterDesk, office, waiting],
    clinic: [medicalRack, clinicBed, office, waiting],
    pharmacy:
      id === 'cityPharmacy'
        ? [medicalRack, office, medicalRack, waiting]
        : [office, medicalRack, waiting, medicalRack],
    cafe: id === 'cafeVillage' ? [bread, dining, jars, foodTable] : [dining, bread, foodTable, dining],
    energy: [circuit, instruments, serverRack, office],
    school: [store, roomStudy, store, roomStudy],
    clock: [bell, openBook, workshop, office],
    theatre: [poster, waiting, piano, waiting],
    cathedral: [bell, candles, candles, candles],
    hotel: [luggage, waiting, office, sofa],
    workshop: [instruments, office, shelvingForMail, woodBench],
    farm: [hayloft, gardenTools, jars, watering],
    nursery: [gardenTools, watering, greenhouseBench, floralStrip],
    florist: [floralStrip, watering, vaseTable, floralStrip],
    bookshop: [store, sofa, store, openBook],
  }
  function woodBench() {
    desk(0, 0.496, 2.589, 0.971, 0.861, oak)
    for (let j = 0; j < 6; j++)
      drum(((j % 3) - 1) * 0.203, 1.009 + Math.floor(j / 3) * 0.193, 0.556, 0.108, 0.953, oak, 0.108, Q)
    select('полено', 0, 1.141, 0.57, 0.674, 0.459, 0.961, 0, 1.937)
    for (let i = 0; i < 4; i++) box(-0.977, 0.906 + 0.077 * i, 0.543, 0.461, 0.067, 0.817, cream, 'wood')
    select('доска', -0.967, 1.027, 0.541, 0.506, 0.34, 0.866, -0.969, 1.928)
  }
  const feature = {
    shop: jars,
    market: provisions,
    post: office,
    clinic: medicalDesk,
    pharmacy: medicalDesk,
    bakery: () => stove(true),
    cafe: menu,
    energy: serverRack,
    school: lessonDesk,
    clock: grandfather,
    workshop,
    farm: dairy,
    nursery: greenhouseBench,
    florist: () => greenhouseBench(true),
    cathedral: altar,
    theatre: dais,
    hotel: hotelDesk,
    bookshop: store,
  }
  const homes = {
    olga: [artStudio, store, openBook, sofa, foodTable],
    nina: [floralStrip, watering, greenhouseBench, sofa, foodTable],
    pavel: [travel, sofa, luggage, foodTable, office],
    ivan: [piano, sixStrings, sofa, foodTable, jars],
    yuri: [workshop, instruments, foodTable, sofa, woodBench],
    artisan: [() => workshop(true), matryoshka, woodBench, sofa, foodTable],
  }
  const plan = home ? homes[npc] || homes.artisan : [feature[kind], ...sideRooms[kind]]
  back()
  plan[0]()
  for (let j = 0; j < 4; j++) {
    side(j < 2 ? -1 : 1, j % 2)
    plan[1 + j]()
  }
  station()
  if (church || play) chandelier()
  if (home) {
    station(0.106, 1.041)
    desk(0, 0, 1.161, 0.8, 0.449, trim)
    foliage(0.236, 0.45, 0, 0.783, true)
    cup(-0.26, 0.444, -0.046)
    select('стол', 0, 0.283, 0, 1.158, 0.511, 0.79, 0, 1.293)
  }
  station(0, 4.19, PI)
  if (home) {
    // Felt boots by the entrance, low enough to leave the radiator clear.
    barrier(-1.745, 0.491, 1.045, 0.862)
    box(-1.745, 0.092, 0.503, 0.997, 0.133, 0.724, oak)
    for (const i of sides) {
      const x = -1.742 + 0.21 * i
      oval(x, 0.268, 0.604, 0.162, 0.119, 0.257, 0x64626b)
      drum(x, 0.481, 0.441, 0.165, 0.553, 0x898183, 0.114)
      drum(x, 0.756, 0.441, 0.167, 0.046, cream)
      drum(x, 0.781, 0.442, 0.12, 0.009, dark)
    }
    select('валенки', -1.523, 0.442, 0.508, 0.383, 0.679, 0.642, -1.587, 1.654)
    select('башмак', -1.95, 0.443, 0.509, 0.377, 0.683, 0.632, -1.928, 1.654)
  }
  if (kind === 'clinic' || kind === 'pharmacy') {
    box(-1.627, 1.974, 0.204, 0.76, 0.564, 0.32, cream)
    box(-1.627, 1.966, 0.377, 0.376, 0.111, 0.029, red)
    box(-1.627, 1.965, 0.377, 0.117, 0.393, 0.031, red)
    select('аптечка', -1.628, 1.969, 0.263, 0.797, 0.588, 0.365, -1.632, 1.496)
  }
  if (kind === 'bakery' || kind === 'cafe') {
    station(-0.735, 4.19, PI)
    desk(-2.994, 0.521, 2.741, 0.814, 0.673, accent, true)
    for (const i of sides) {
      box(-2.994 + i * 1.329, 0.996, 0.529, 0.051, 0.654, 0.764, brass)
      for (let j = 0; j < 3; j++) {
        const x = -2.994 + i * (0.273 + j * 0.412)
        drum(x, 0.84, 0.529, 0.153, 0.329, i > 0 ? oak : gold)
        for (let y = 0.739; y < 1.024; y += 0.08) drum(x, y, 0.526, 0.156, 0.014, cream)
        if (i > 0) oval(x, 0.986, 0.53, 0.124, 0.046, 0.142, white)
      }
    }
    box(-2.994, 1.321, 0.524, 2.752, 0.075, 0.813, tin)
    letters('ВЫПЕЧКА', -2.994, 0.479, 0.928, 1.393, 0.299, accent)
    select('витрина', -2.992, 0.548, 0.702, 2.695, 0.797, 0.576, -2.997, 1.766)
    select('печенье', -3.677, 0.849, 0.521, 1.156, 0.331, 0.351, -3.539, 1.802)
    select('пряник', -2.308, 0.849, 0.521, 1.142, 0.331, 0.351, -2.228, 1.789)
  }
  if (church) {
    for (let x = -3; x <= 3; x++) {
      const l = 4.568 - 0.088 * x * x
      for (let y = 3.227; y < l; y += 0.198)
        box(x * 0.209, y, 0.215, 0.183, 0.181, 0.032, colors[(x + 3 + Math.floor(y * 5)) % 6], 'lit')
    }
    select('витраж', 0, 3.682, 0.23, 1.41, 1.018, 0.091, 0, 2.97)
  }
  station()
  if (kind === 'nursery' || kind === 'florist') {
    for (const s of sides)
      for (let i = 0; i < 4; i++) {
        const x = s * (2.812 + 0.553 * i)
        const y = H - 0.914 - 0.171 * sin(3.35 * i)
        drum(x, (y + H) / 2, -3.597, 0.016, H - y, trim)
        foliage(x, y - 0.293, -3.596, 0.558, true, i % 2 ? pink : gold)
      }
  }
  if (kind === 'school' || kind === 'bookshop') {
    for (let i = -3; i <= 3; i++) {
      const a = i * 0.453,
        y = H - 0.456 - 0.296 * cos(i * 0.511)
      box(a, y, -2.275, 0.361, 0.378, 0.042, colors[i + 3] || teal, 'solid', 0, 0, i * 0.077)
      letters('АЗБУКА!'[i + 3], a, y, -2.241, 0.307, 0.315, colors[i + 3] || teal, white)
    }
  }
  if (kind === 'nursery' || kind === 'farm')
    for (const x of sides) {
      for (let i = 0; i < 4; i++) foliage(x * (3.072 + i * 0.367), 1.156, -3.945, 0.798, true, i % 2 ? gold : pink)
    }
  for (const [name, b] of batches) {
    if (!b.p.length) continue
    const g = new T.BufferGeometry()
    for (const [attr, data, dim] of [
      ['position', b.p, 3],
      ['color', b.c, 3],
      ['normal', b.n, 3],
      ['uv', b.u, 2],
    ])
      g.setAttribute(attr, new T.Float32BufferAttribute(data, dim))
    g.setIndex(b.ix)
    g.computeBoundingSphere()
    const m = new T.Mesh(g, b.mat)
    m.name = id + ' / ' + name
    group.add(m)
    b.p = b.c = b.u = b.n = b.ix = null
  }
  function update(t, night = 0) {
    sun.intensity = 0.978 - 0.739 * night
    ambient.intensity = 1.443 - night * 0.163
    sky.color.setScalar(1 - 0.703 * night)
    for (const f of animate) f(t)
  }
  update(0)
  return { items, boxes, spawn, update }
}
