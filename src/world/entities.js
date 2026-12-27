import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js'
import { placement, villageFurniture } from './placement.js'
import { busLocations } from './addresses.js'
import { buildProp, buildTool } from './props.js'
import { S, zones, on } from '../core/state.js'
import { whereabouts, people } from './occupancy.js'
import { center, step, lex, district } from '../narrative/story.js'
import { dist, angle, turn } from './paths.js'
export const trash = ['бутылка', 'банка', 'газета', 'стекло', 'огрызок']
const offsets = {
  maria: [0.85, -1.22],
  ivan: [-0.8, -2],
  sergey: [0.6, -2],
  elena: [1.3, 1.6],
  olga: [2, 0.1],
  pavel: [-2.6, -0.45],
  boris: [-2, -2.9],
  anya: [-2.8, 1.8],
  nina: [1, 2.5],
  sveta: [1.3, 0.25],
  yuri: [-0.65, 1],
}
// The same wrist basis is used by the Blender pose solver and the tools.
// Both props stay in the hand through every frame of their respective clips.
function breakfast(hand, shades) {
  const grip = new T.Group()
  grip.quaternion.set(-0.98718, -0.05313, -0.05313, 0.1408).normalize()
  hand.add(grip)
  const props = {}
  for (const action of ['Eat', 'Drink']) {
    const item = (props[action] = new T.Group())
    item.visible = false
    item.name = action === 'Drink' ? 'Tea' : 'Sandwich'
    item.position.set(0.067, -0.069, 0.021)
    item.rotation.x = Math.PI / 2
    grip.add(item)
    function part(geometry, color, x = 0, y = 0, z = 0) {
      const piece = new T.Mesh(geometry, new T.MeshToonMaterial({ color, gradientMap: shades }))
      piece.position.set(x, y, z)
      piece.castShadow = true
      item.add(piece)
      return piece
    }
    if (action === 'Drink') {
      const enamel = 0xd6eee3,
        rim = 0x185664
      part(new T.CylinderGeometry(0.044, 0.037, 0.105, 28, 1, true), enamel)
      part(new T.CylinderGeometry(0.038, 0.037, 0.005, 28), rim, 0, -0.05)
      part(new T.CylinderGeometry(0.043, 0.043, 0.004, 28), 0x814221, 0, 0.048)
      part(new T.TorusGeometry(0.043, 0.0031, 8, 28), rim, 0, 0.052).rotation.x = Math.PI / 2
      part(new T.TorusGeometry(0.042, 0.0025, 6, 28), rim, 0, 0.016).rotation.x = Math.PI / 2
      part(new T.TorusGeometry(0.03, 0.007, 8, 22), rim, -0.043).scale.y = 1.12
    } else {
      for (const [y, color, w, h, d] of [
        [-0.023, 0x98552d, 0.103, 0.02, 0.12],
        [-0.009, 0x6e9539, 0.105, 0.009, 0.124],
        [0, 0xc85b3c, 0.102, 0.01, 0.117],
        [0.008, 0xf3b745, 0.106, 0.006, 0.121],
        [0.021, 0xb36835, 0.103, 0.019, 0.12],
        [0.031, 0xf7d494, 0.091, 0.003, 0.107],
      ]) {
        part(new T.BoxGeometry(w, h, d), color, 0, y)
      }
    }
  }
  return props
}

export async function actorsFor(scene, progress) {
  const draco = new DRACOLoader().setDecoderPath('./draco/').setWorkerLimit(2)
  const loader = new GLTFLoader().setDRACOLoader(draco)
  const actors = {}
  const bodies = []
  const shades = new T.DataTexture(new Uint8Array([132, 176, 232, 255]), 4, 1, T.RedFormat)
  shades.minFilter = shades.magFilter = T.NearestFilter
  shades.needsUpdate = true
  const mat = new T.MeshToonMaterial({ vertexColors: true, gradientMap: shades })
  // Ink the grazing angles in the same pass as the cel shading, without
  // rendering an inverted copy of each skinned character.
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `float facing = abs(dot(normal, normalize(vViewPosition)));
       outgoingLight *= mix(vec3(.24, .18, .24), vec3(1.), smoothstep(.04, .31, facing));
       #include <opaque_fragment>`,
    )
  }
  await Promise.all(
    Object.keys(people).map(async (id) => {
      const gltf = await loader.loadAsync('./models/characters/' + id + '.glb')
      const root = gltf.scene
      root.traverse((o) => {
        if (o.isMesh) {
          o.material = mat
          o.castShadow = true
          // Covers all standing, sitting and lying poses, in local space.
          o.frustumCulled = true
          o.boundingSphere = new T.Sphere(new T.Vector3(0, 0.83, 0), id === 'aleksei' ? 1.55 : 1.23)
          bodies.push(o)
        }
      })
      scene.add(root)
      const mixer = new T.AnimationMixer(root)
      const clips = Object.fromEntries(gltf.animations.map((clip) => [clip.name, mixer.clipAction(clip)]))
      const pack = root.getObjectByName('Pack')
      const meals = id === 'aleksei' ? breakfast(root.getObjectByName('HandR'), shades) : null
      const actor = (actors[id] = {
        id,
        root,
        mixer,
        pos: [0, 0],
        type: 'npc',
        height: 2.08,
        // Each rig has its own stature. Use the head rest pose, not jaw motion, to frame dialogue.
        eyeHeight: root.getObjectByName('Head').getWorldPosition(new T.Vector3()).y * (1613 / 1516),
        name: people[id].name,
        clips,
        setIndoor(inside) {
          pack?.scale.setScalar(inside ? 0.001 : 1)
        },
        play(name, speed = 1) {
          const a = clips[name] || clips.Idle
          if (this.act === a) {
            a.timeScale = speed
            return
          }
          if (meals) {
            meals.Eat.visible = name === 'Eat'
            meals.Drink.visible = name === 'Drink'
          }
          this.act?.fadeOut(0.16)
          this.act = a
          a.reset().fadeIn(0.15).play()
          a.timeScale = speed
          if (name === 'Idle') a.time = Math.random() * 1.4
        },
      })
      actor.play('Idle')
      progress(Object.keys(actors).length / Object.keys(people).length)
    }),
  )
  draco.dispose()
  // Hide the skinned body only. NPCs keep walking their routes and are still
  // valid quest targets. Run after camera updates so hard cuts need no warmup.
  const frustum = new T.Frustum()
  const projection = new T.Matrix4()
  const eye = new T.Vector3()
  const bounds = new T.Sphere()
  const previous = scene.onBeforeRender
  scene.onBeforeRender = function (renderer, world, camera, target) {
    previous.call(this, renderer, world, camera, target)
    eye.setFromMatrixPosition(camera.matrixWorld)
    projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    frustum.setFromProjectionMatrix(projection)
    for (const mesh of bodies) {
      bounds.copy(mesh.boundingSphere).applyMatrix4(mesh.matrixWorld)
      const d2 = eye.distanceToSquared(bounds.center)
      // Near actors can cast shadows into the frame from just off screen.
      mesh.castShadow = d2 < 14 ** 2
      mesh.visible = d2 < 30 ** 2 && (d2 < 6 ** 2 || frustum.intersectsSphere(bounds))
    }
  }
  return actors
}
export function sceneObjects(scene, actors, nav) {
  const all = [],
    items = {},
    creatures = [],
    player = actors.aleksei
  const clones = {},
    site = placement(nav)
  function mesh(type, fixed) {
    const key = type + fixed
    clones[key] ??= buildProp(T, type, fixed)
    return clones[key].clone()
  }
  function add(id, type, zone, pos, word, shape = word, more = {}) {
    const fixedSite = ['wait', 'study', 'water', 'repair', 'sweep'].includes(type)
    const [x, z] = fixedSite ? site(pos, shape) : nav.openAt(pos, 0.48)
    const item = {
      id,
      type,
      zone,
      pos: [x, z],
      word: lex[word],
      shape,
      height: type === 'sort' ? 0.48 : 1.32,
      ...more,
    }
    items[id] = item
    all.push(item)
    if (shape) {
      item.root = mesh(shape, !!item.fixed)
      item.root.position.set(x, 0, z)
      scene.add(item.root)
    }
    return item
  }
  for (const a of Object.values(actors))
    if (offsets[a.id]) {
      all.push(a)
      items[a.id] = a
    }
  const landmarks = [
    ['lake', 29, 24, 'озеро', 'вода', 'lake'],
    ['garden', 18, -28, 'дерево', 'почтовый', '10'],
    ['market', -24, 0, 'площадь', 'знак', '05'],
    ['bus', ...busLocations.bus, 'автобус', 'знак', '01'],
  ]
  for (const [id, x, z, w, m, art] of landmarks) add(id, 'site', district([x, z]), [x, z], w, m, { art })
  for (const fixture of villageFurniture(zones, center, trash)) add(...fixture)
  for (const zone of zones) {
    const [x, z] = center(zone)
    for (const [i, name] of ['птица', 'белка', 'бабочка'].entries()) {
      const animal = mesh(name)
      scene.add(animal)
      creatures.push({ animal, zone, i, x, z })
    }
  }
  const hand = player.root.getObjectByName('HandR'),
    tools = {}
  for (const name of ['water', 'pick', 'repair', 'sweep']) {
    const tool = (tools[name] = buildTool(T, name))
    tool.position.set(0.014, 0.08, -0.0085)
    tool.quaternion.set(-0.98718, -0.05313, -0.05313, 0.1408)
    hand?.add(tool)
    tool.visible = false
  }
  function equip(name) {
    for (const k in tools) tools[k].visible = k === name
  }
  function refresh() {
    for (const e of all) {
      if (e.type === 'npc' || e.type === 'door') continue
      const done = !!S.done[e.id]
      if (e.type !== 'sort' && done !== !!e.repaired && ['water', 'repair', 'sweep'].includes(e.type)) {
        scene.remove(e.root)
        e.root = mesh(e.shape, done)
        e.root.position.set(e.pos[0], 0, e.pos[1])
        scene.add(e.root)
        e.repaired = done
      }
      e.root.visible = !(done && e.type === 'sort') && (e.id !== 'father' || S.flags.q6_0)
    }
  }
  function routine(snap = false, dt = 0) {
    actors.father.root.visible = false
    for (const id in offsets) {
      const a = actors[id],
        stop = whereabouts(id, S),
        z = stop?.zoneId
      const appeared = !a.root.visible
      a.root.visible = stop?.area === 'village'
      if (!a.root.visible) continue
      if (a.zone !== z || a.pin !== stop.pos || snap || appeared) {
        const [x, y] = center(z),
          [u, v] = offsets[id],
          p = nav.openAt(
            stop.pos ??
              (id === 'anya' && z === 'market'
                ? [-44, 1.56]
                : id === 'boris' && z === 'market'
                  ? [-45, 24.7]
                  : id === 'nina' && z === 'market'
                    ? [-43, -24.5]
                    : [x + u, y + v]),
          )
        a.zone = z
        a.pin = stop.pos
        if (snap || appeared || stop.pos) {
          a.pos = p
          a.route = []
          a.root.rotation.y = Math.atan2(-u, -v)
        } else a.route = nav.path(a.pos, p)
      }
      if (a.route?.length) {
        const p = a.route[0],
          r = angle(a.pos, p),
          s = Math.min(dt * 1.4, dist(a.pos, p))
        a.pos = [a.pos[0] + s * Math.sin(r), a.pos[1] + s * Math.cos(r)]
        a.root.rotation.y = turn(a.root.rotation.y, r, 0.12)
        if (dist(a.pos, p) < 0.02) a.route.shift()
        a.play('Walk')
      } else {
        a.play(stop.anim)
        if (dist(a.pos, S.pos) < 3)
          a.root.rotation.y = turn(a.root.rotation.y, angle(a.pos, S.pos), snap ? 1 : 0.09)
      }
      a.root.position.set(a.pos[0], 0, a.pos[1])
    }
  }
  function wildlife(t) {
    for (const { animal, zone, i, x, z } of creatures) {
      animal.visible = S.clean[zone] >= [25, 50, 75][i] && dist(S.pos, [x, z]) < 26
      if (!animal.visible) continue
      const p = t * (0.63 + 0.24 * i) + x
      animal.position.set(
        x + 3 * Math.cos(p),
        i === 1 ? 0.07 * Math.abs(Math.sin(9 * t)) : 1.35 + 0.52 * Math.sin(2 * p),
        z + 2.8 * Math.sin(p),
      )
      animal.rotation.y = -p
    }
  }
  function goal() {
    const id = step()?.target
    if (!id) return
    if (id === 'sort')
      return (
        all
          .filter((e) => e.type === 'sort' && !S.done[e.id])
          .sort((a, b) => dist(S.pos, a.pos) - dist(S.pos, b.pos))[0] || items['station-bench']
      )
    if (id === 'repair') return items['workshop-maintain']
    return items[id]
  }
  function nearest() {
    let best = null,
      score = Infinity
    for (const a of all) {
      const d = dist(S.pos, a.pos)
      if (!a.root.visible || d > 2.6 || !nav.clear(S.pos, a.pos)) continue
      if (a.type === 'door' && d > 1.95) continue
      const v = d - 0.8 * Math.cos(angle(S.pos, a.pos) - S.heading) - (a === goal() ? 3 : 0)
      if (v < score) {
        score = v
        best = a
      }
    }
    return best
  }
  on('newday', refresh)
  on('restored', refresh)
  refresh()
  routine(true)
  return { items, all, refresh, routine, goal, nearest, equip, wildlife }
}
