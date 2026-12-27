import * as T from 'three'
import { S, emit, on, save, tick } from '../core/state.js'
import { step, lex, district } from '../narrative/story.js'
import { createVillage } from './village.js'
import { actorsFor, sceneObjects } from './entities.js'
import { navigation, turn, dist, angle, clamp } from './paths.js'
import { film, endFilm } from './cinema.js'
import { ambient, foley } from '../audio/mix.js'

const V = T.Vector3,
  C = T.Color
export async function createWorld(canvas, progress) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  })
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(52, 1, 0.07, 190)
  const mobile = matchMedia('(pointer:coarse)').matches
  renderer.shadowMap.enabled = devicePixelRatio >= 0.7
  renderer.shadowMap.type = T.PCFSoftShadowMap
  function resize() {
    renderer.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.25 : 1.6))
    renderer.setSize(innerWidth, innerHeight, false)
    camera.aspect = innerWidth / innerHeight
    camera.fov = camera.aspect < 1 ? 63 : 52
    camera.updateProjectionMatrix()
  }
  resize()
  addEventListener('resize', resize)
  const hemi = new T.HemisphereLight(0xfffaff, 0xb8b8d8, 1.55),
    sun = new T.DirectionalLight(0xffdeb5, 2.05)
  sun.castShadow = true
  sun.shadow.mapSize.setScalar(mobile ? 1024 : 2048)
  sun.shadow.bias = -0.0003
  sun.shadow.normalBias = 0.032
  Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 0.1, far: 120 })
  sun.shadow.camera.updateProjectionMatrix()
  scene.add(hemi, sun, sun.target)
  scene.fog = new T.FogExp2(0xc4d7e5, 0.014)
  const sky = new T.Mesh(
    new T.SphereGeometry(130, 32, 24),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: { above: { value: new C() }, below: { value: scene.fog.color }, moon: { value: new V() } },
      vertexShader:
        'varying vec3 p; void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 p;uniform vec3 above;uniform vec3 below;uniform vec3 moon;
      void main(){vec3 n=normalize(p);float d=max(dot(n,moon),0.);vec3 color=mix(below,above,smoothstep(-.025,.64,n.y));
        gl_FragColor=vec4(color+vec3(1.,.84,.61)*(pow(d,90.)*.25+smoothstep(.9992,.9994,d)),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    }),
  )
  scene.add(sky)
  const snowGeo = new T.BufferGeometry(),
    snowData = new Float32Array(3 * 650)
  for (let i = 0; i < snowData.length; i++) snowData[i] = Math.random() * 32 - 16
  snowGeo.setAttribute('position', new T.BufferAttribute(snowData, 3))
  const snow = new T.Points(
    snowGeo,
    new T.PointsMaterial({ color: 0xfffaf4, size: 0.036, transparent: true, opacity: 0.8, depthWrite: false }),
  )
  snow.frustumCulled = false
  scene.add(snow)
  const village = createVillage(T, scene),
    nav = navigation(village.boxes)
  const actors = await actorsFor(scene, progress),
    hero = actors.aleksei,
    world = sceneObjects(scene, actors, nav)
  const aim = new V(),
    ray = new T.Raycaster()
  const keys = new Set(),
    axes = { x: 0, y: 0 }
  let t = 0,
    pitch = 0.235,
    dest = null,
    focus = null,
    moving = false,
    cine = null,
    lastStep = 0,
    grab = null,
    action = null,
    camSnap = true,
    walkSave = 0
  const target = new V(),
    look = new V()
  function lighting(dt) {
    const min =
      cine?.index === 8
        ? 1320
        : cine
          ? [1, 7].includes(cine.index)
            ? 1000
            : [3, 5].includes(cine.index)
              ? 1060
              : S.time
          : S.time
    const h = (min / 1440) * Math.PI * 2 - Math.PI / 2,
      day = clamp(Math.sin(h) * 3 + 0.3, 0, 1),
      night = 1 - day
    const golden = Math.max(0, 1 - Math.abs(Math.sin(h) - 0.18) * 3.5)
    sun.position.set(Math.cos(h) * -43, Math.max(11, Math.sin(h) * 49), 26)
    sky.material.uniforms.moon.value.copy(sun.position).normalize()
    sun.target.position.set(S.pos[0], 0, S.pos[1])
    sun.position.add(sun.target.position)
    sun.intensity = 0.42 + day * 1.66
    hemi.intensity = 0.69 + day * 0.82
    hemi.color.set(0x9ab6ff).lerp(new C(0xfffaff), day)
    hemi.groundColor.set(0x77749e).lerp(new C(0xb8b8d8), day)
    sun.color.set(0x98bdff).lerp(new C(0xffe3c1), day).lerp(new C(0xffa067), golden)
    sky.material.uniforms.above.value.set(0x101732).lerp(new C(0x699ecb), day).lerp(new C(0x8484bd), golden)
    scene.fog.color.set(0x354771).lerp(new C(0xd2e4f0), day).lerp(new C(0xffc4a5), golden)
    scene.fog.density = S.weather === 'mist' ? 0.031 : 0.013 + night * 0.005
    sky.position.copy(camera.position)
    snow.position.copy(camera.position)
    snow.visible = S.weather === 'snow' && cine?.index !== 8
    if (snow.visible) {
      for (let i = 0; i < snowData.length; i += 3) {
        snowData[i] += dt * 0.42 * Math.sin(t + i)
        snowData[i + 1] -= dt * (0.86 + 0.03 * (i % 17))
        if (snowData[i + 1] < -6) snowData[i + 1] += 18
      }
      snowGeo.attributes.position.needsUpdate = true
    }
    village.update(t, night, S.clean, camera, min, actors)
    world.wildlife(t)
    ambient(S.pos, S.yaw, night > 0.45)
  }
  function reset() {
    cancel()
    hero.root.visible = true
    world.refresh()
    world.routine(true)
    hero.root.position.set(S.pos[0], S.pos[0] > 29.74 && Math.abs(S.pos[1] - 24) < 1.19 ? 0.162 : 0, S.pos[1])
    hero.root.rotation.y = S.heading
    hero.play('Idle')
    camSnap = true
  }
  function cancel() {
    keys.clear()
    dest = null
    axes.x = axes.y = 0
    moving = false
    focus = null
    grab = null
  }
  function travel(e) {
    if (!e) return
    if (dist(e.pos, S.pos) <= 2.6 && nav.clear(S.pos, e.pos)) {
      emit('use', e)
      return
    }
    let path = nav.path(S.pos, e.pos)
    if (!path.length) {
      emit('blocked')
      return
    }
    dest = { id: e.id, e, path, goal: e.pos.slice() }
    emit('walking', true)
  }
  function simulate(dt) {
    if (S.mode !== 'EXPLORE') return
    tick(dt * 2.2)
    world.routine(false, dt)
    if (t - walkSave > 9) {
      save()
      walkSave = t
    }
    if (action) {
      if (t < action.expire) return
      world.equip()
      hero.play('Idle')
      const pending = action
      action = null
      pending.cb()
      return
    }
    let strafe = Number(keys.has('KeyD')) - Number(keys.has('KeyA')) + axes.x,
      forward =
        Number(keys.has('KeyW') || keys.has('ArrowUp')) -
        Number(keys.has('KeyS') || keys.has('ArrowDown')) +
        axes.y
    S.yaw += dt * 2.1 * (Number(keys.has('ArrowLeft')) - Number(keys.has('ArrowRight')))
    let mag = Math.min(1, Math.hypot(strafe, forward)),
      r = S.yaw + Math.atan2(strafe, -forward)
    if (mag > 0.06 || keys.has('ArrowLeft') || keys.has('ArrowRight')) dest = null
    if (dest) {
      const e = dest.e
      if (dist(e.pos, S.pos) <= 1.7 && nav.clear(S.pos, e.pos)) {
        S.heading = angle(S.pos, e.pos)
        S.yaw = S.heading - Math.PI
        dest = null
        emit('walking', false)
        emit('use', e)
        return
      }
      if (dist(e.pos, dest.goal) > 1.5) {
        travel(e)
        return
      }
      while (dest.path.length && dist(S.pos, dest.path[0]) < 0.001) dest.path.shift()
      if (dest.path.length) {
        r = angle(S.pos, dest.path[0])
        S.yaw = turn(S.yaw, r - Math.PI, 0.08)
        mag = 1
      } else dest = null
    }
    moving = mag > 0.06
    const speed = (keys.has('ShiftLeft') || dest ? 4.7 : 2.94) * mag
    if (moving) {
      S.heading = turn(S.heading, r, 0.21)
      const stride = dest ? Math.min(dt * speed, dist(S.pos, dest.path[0])) : dt * speed
      const x = S.pos[0] + Math.sin(r) * stride,
        z = S.pos[1] + Math.cos(r) * stride
      if (dest) {
        S.pos = [x, z]
      } else if (!nav.blocked([x, S.pos[1]])) S.pos[0] = x
      if (!dest && !nav.blocked([S.pos[0], z])) S.pos[1] = z
      if (t - lastStep > 0.92 / speed) {
        lastStep = t
        foley('step', ...S.pos, 0.14)
      }
    }
    hero.root.position.set(S.pos[0], S.pos[0] > 29.74 && Math.abs(S.pos[1] - 24) < 1.19 ? 0.162 : 0, S.pos[1])
    hero.root.rotation.y = S.heading
    hero.play(moving ? 'Walk' : 'Idle', moving ? Math.min(speed / 1.5, 2.35) : 1)
  }
  function cameraRig(dt) {
    const [x, z] = S.pos
    if (S.mode === 'DIALOGUE' && focus?.type === 'npc') {
      const a = angle(S.pos, focus.pos)
      hero.root.rotation.y = turn(hero.root.rotation.y, a, 0.13)
      focus.root.rotation.y = turn(focus.root.rotation.y, a + Math.PI, 0.13)
      const d = innerWidth < 650 ? 1.3 : 1
      target.set(
        x - d * (1.15 * Math.sin(a) + 1.16 * Math.cos(a)),
        1.64,
        z - d * (1.15 * Math.cos(a) - 1.16 * Math.sin(a)),
      )
      look.set(focus.pos[0] - 0.12 * Math.sin(a), 1.41, focus.pos[1] - 0.12 * Math.cos(a))
    } else {
      let l = innerWidth < 650 ? 4.1 : 3.86
      const u = Math.sin(S.yaw) * Math.cos(pitch),
        v = Math.cos(S.yaw) * Math.cos(pitch)
      while (l > 0.78 && !nav.clear(S.pos, [x + u * l, z + v * l], 0.1)) l -= 0.14
      target.set(x + u * l, 1.49 + Math.sin(pitch) * l, z + v * l)
      look.set(x, 1.31, z)
    }
    const f = camSnap ? 1 : 1 - Math.exp(-dt * 10)
    camera.position.lerp(target, f)
    aim.lerp(look, f)
    camera.lookAt(aim)
    camSnap = false
  }
  function cut(index) {
    cancel()
    world.equip()
    action = null
    cine = { index, start: t }
    emit('cinema', index)
  }
  function finish() {
    if (!cine) return
    const i = cine.index
    cine = null
    endFilm(scene)
    resize()
    reset()
    emit('endFilm', i)
  }
  function project(item) {
    if (!item) return null
    const p = new V(item.pos[0], item.height || 1, item.pos[1]).project(camera)
    return {
      x: ((p.x + 1) * innerWidth) / 2,
      y: ((1 - p.y) * innerHeight) / 2,
      behind: p.z > 1 || p.z < -1,
      d: dist(S.pos, item.pos),
    }
  }
  function click(x, y) {
    if (S.mode !== 'EXPLORE' || action) return
    ray.setFromCamera({ x: (x / innerWidth) * 2 - 1, y: 1 - (y / innerHeight) * 2 }, camera)
    let hit = null,
      near = 26
    const box = new T.Box3(),
      p = new V()
    for (const e of world.all) {
      if (!e.root.visible) continue
      const [a, b] = e.pos,
        r = e.type === 'npc' ? 0.38 : e.type === 'sort' ? 0.28 : 0.54
      box.min.set(a - r, 0.01, b - r)
      box.max.set(a + r, e.height, b + r)
      if (ray.ray.intersectBox(box, p) && camera.position.distanceTo(p) < near) {
        near = camera.position.distanceTo(p)
        hit = e
      }
    }
    const arch = village.scan?.(ray.ray)
    if (hit && (!arch || near < arch.distance + 0.4)) {
      if (hit.word) emit('hear', hit.word)
      if (dist(hit.pos, S.pos) <= 2.6) emit('use', hit)
      else if (hit.type === 'npc' || hit === world.goal()) travel(hit)
      else emit('inspect', hit)
    } else if (arch && lex[arch.word]) {
      emit('hear', lex[arch.word])
      emit('inspect', { ...arch, word: lex[arch.word], type: 'scenery' })
    }
  }
  canvas.onpointerdown = (e) => {
    if (S.mode === 'EXPLORE') {
      grab = { x: e.clientX, y: e.clientY, start: S.yaw, p: pitch }
      canvas.setPointerCapture(e.pointerId)
    }
  }
  canvas.onpointermove = (e) => {
    if (grab && S.mode === 'EXPLORE') {
      S.yaw = grab.start - (e.clientX - grab.x) * 0.006
      pitch = clamp(grab.p + (e.clientY - grab.y) * 0.004, -0.08, 0.94)
    }
  }
  canvas.onpointerup = (e) => {
    if (grab && Math.hypot(e.clientX - grab.x, e.clientY - grab.y) < 6) click(e.clientX, e.clientY)
    grab = null
  }
  canvas.onpointercancel = () => (grab = null)
  addEventListener('keydown', (e) => {
    if (S.mode === 'EXPLORE') keys.add(e.code)
  })
  addEventListener('keyup', (e) => keys.delete(e.code))
  addEventListener('blur', cancel)
  on('mode', () => {
    cancel()
    if (S.mode !== 'EXPLORE') hero.play('Idle')
  })
  let last = performance.now(),
    acc = 0,
    slow = 0
  function frame(now) {
    const dt = Math.min(0.12, (now - last) / 1000)
    last = now
    if (S.mode !== 'TITLE' && !document.hidden) {
      if (dt > 0.085 && ++slow === 22 && renderer.getPixelRatio() > 0.8) {
        renderer.setPixelRatio(0.79)
        renderer.shadowMap.enabled = false
      }
      t += dt
      acc += dt
      while (acc >= 1 / 60) {
        simulate(1 / 60)
        acc -= 1 / 60
      }
      if (cine) {
        const elapsed = t - cine.start
        film(T, scene, camera, actors, cine.index, elapsed)
        emit('filmTime', elapsed)
        if (elapsed >= 10) finish()
      } else cameraRig(dt)
      for (const a of Object.values(actors)) if (a.root.visible) a.mixer.update(dt)
      lighting(dt)
      renderer.render(scene, camera)
      if (S.mode === 'EXPLORE') {
        const n = world.nearest(),
          g = world.goal()
        emit('render', {
          nearest: n,
          goal: g,
          project,
          walking: !!dest,
          acting: !!action,
          triangles: renderer.info.render.triangles,
        })
      }
    }
    requestAnimationFrame(frame)
  }
  reset()
  requestAnimationFrame(frame)
  return {
    world,
    actors,
    reset,
    axes,
    cut,
    finish,
    travel,
    cancel,
    nav,
    renderer,
    face(e) {
      focus = e
      if (e.type === 'npc') {
        e.play('Talk')
        S.heading = angle(S.pos, e.pos)
      }
    },
    perform(e, cb) {
      const k = e.type === 'sort' ? 'pick' : e.type
      S.heading = angle(S.pos, e.pos)
      hero.root.rotation.y = S.heading
      hero.play({ sweep: 'Sweep', repair: 'Sweep', water: 'Water', pick: 'PickUp', wait: 'Sit' }[k] || 'Idle')
      world.equip(k)
      action = { expire: t + (k === 'pick' ? 1.12 : 1.55), cb }
    },
  }
}
