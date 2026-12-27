import { Howl, Howler } from 'howler'
import { S, on } from '../core/state.js'
const src = (id) => ['ogg', 'm4a'].map((ext) => './audio/' + id + '.' + ext)
const scene = {},
  banks = new Map()
let speech,
  started = false,
  quiet = false,
  night = -1,
  byLake = false
export const muted = () => quiet
export function mute() {
  quiet = !quiet
  Howler.mute(quiet)
  if (quiet) stopVoice()
  return quiet
}
export function start() {
  if (started) {
    Howler.ctx?.resume()
    return
  }
  started = true
  scene.music = new Howl({ src: src('music'), loop: true, volume: 0.18 })
  scene.foley = new Howl({
    src: src('foley'),
    sprite: {
      step: [0, 820],
      pick: [2050, 1480],
      metal: [4050, 1500],
      paper: [6030, 1550],
      glass: [8000, 1650],
      water: [10010, 1730],
      sweep: [12010, 1630],
      repair: [14010, 1680],
      door: [16020, 1520],
    },
    volume: 0.6,
  })
  scene.air = new Howl({
    src: src('nature'),
    sprite: { day: [250, 14100, true], lake: [15200, 14100, true], night: [30200, 14100, true] },
    volume: 0.52,
  })
  scene.music.play()
  Howler.ctx?.resume()
}
export function foley(key, x, z, vol = 0.7) {
  if (!started || quiet) return
  const id = scene.foley.play(key)
  if (Number.isFinite(x)) scene.foley.pos(x, 1, z, id)
  scene.foley.volume(vol, id)
}
export function ambient(pos, yaw, dark) {
  if (!started) return
  Howler.pos(pos[0], 1.5, pos[1])
  Howler.orientation(-Math.sin(yaw), 0, -Math.cos(yaw), 0, 1, 0)
  if (night !== dark) {
    night = dark
    if (scene.wind) scene.air.stop(scene.wind)
    scene.wind = scene.air.play(dark ? 'night' : 'day')
  }
  let near = S.area === 'village' && Math.hypot(pos[0] - 30, pos[1] - 24) < 16
  if (near !== byLake) {
    byLake = near
    if (near) {
      scene.lake = scene.air.play('lake')
      scene.air.pos(30, 1, 24, scene.lake)
      scene.air.pannerAttr({ refDistance: 5, rolloffFactor: 1 }, scene.lake)
    } else scene.air.stop(scene.lake)
  }
}
let generation = 0
export function stopVoice() {
  generation++
  speech?.stop()
  globalThis.speechSynthesis?.cancel()
}
function fallback(str, person, speed) {
  if (!globalThis.speechSynthesis || quiet) return
  const u = new SpeechSynthesisUtterance(str.replaceAll('́', ''))
  const voices = speechSynthesis.getVoices().filter((v) => v.lang.startsWith('ru'))
  const f = ['maria', 'nina', 'olga', 'anya', 'elena', 'sveta', 'guide'].includes(person)
  u.lang = 'ru-RU'
  u.rate = speed * (/nina|olga|father|sergey/.test(person) ? 0.87 : 0.98)
  u.pitch = f ? 1.07 : 0.91
  const v = voices.find((v) => /Milu|Katya|Irina|Svet|Anna|Tat/.test(v.name) === f) || voices[0]
  if (v) u.voice = v
  speechSynthesis.speak(u)
}
async function bank(name) {
  if (!banks.has(name)) {
    const record = fetch('./audio/' + name + '.json')
      .then((r) => r.json())
      .then(
        (m) =>
          new Howl({
            src: ['ogg', 'webm', 'm4a'].map((e) => './audio/' + name + '.' + e),
            sprite: m.sprite || m,
            volume: 1,
          }),
      )
      .catch(() => null)
    banks.set(name, record)
    if (banks.size > 5) {
      const [id, b] = banks.entries().next().value
      b.then((a) => a?.unload())
      banks.delete(id)
    }
  }
  return banks.get(name)
}
export async function speak(item, speed = 1, person = 'guide', pos) {
  if (!item || quiet || person === 'father') return
  stopVoice()
  const token = generation
  if (!item.audioBank) return fallback(item.ru, person, speed)
  const h = await bank(item.audioBank)
  if (token !== generation) return
  if (!h) return fallback(item.ru, person, speed)
  speech = h
  const id = h.play(item.clipKey)
  h.rate(speed, id)
  if (pos) {
    h.pos(pos[0], 1.5, pos[1], id)
    h.pannerAttr({ refDistance: 3 }, id)
  }
  h.once(
    'loaderror',
    () => {
      if (token === generation) fallback(item.ru, person, speed)
    },
    id,
  )
}
on('mode', () => {
  if (scene.music) scene.music.volume(S.mode === 'DIALOGUE' ? 0.08 : 0.18)
})

export function domestic(key) {
  if (!started || quiet) return
  scene.house ??= new Howl({
    src: src('houseFX'),
    sprite: {
      bus: [0, 7760],
      cook: [11100, 4440],
      laundry: [16120, 3520],
      open: [20600, 1550],
      end: [8620, 1900],
    },
    volume: 0.41,
  })
  if (key === 'stop') scene.house.stop()
  else if (['bus', 'cook', 'laundry', 'open', 'end'].includes(key)) scene.house.play(key)
  else foley(key, ...S.pos, 0.51)
}
let previousRoom
export function soundscape(room) {
  if (!started) return
  const id = room === 'home' && S.life.radio ? 'radio' : room
  if (id === previousRoom) return
  previousRoom = id
  if (id === 'radio') {
    scene.radio ??= new Howl({ src: src('radio'), volume: 0.58, loop: true })
    scene.radio.play()
    scene.music.pause()
  } else {
    scene.radio?.pause()
    if (!scene.music.playing()) scene.music.play()
  }
  scene.air.volume(room === 'village' ? 0.52 : room === 'tomsk' ? 0.29 : 0.055)
}
