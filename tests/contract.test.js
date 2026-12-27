import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync, readdirSync} from 'node:fs'

const path = name => new URL('../' + name, import.meta.url)
const read = name => JSON.parse(readFileSync(path(name), 'utf8'))
const data = file => read('src/data/' + file + '.json')
const words = data('vocab')
const chapters = data('chapters')
const cast = data('schedules')
const zones = data('zones')
const scripts = read('tools/script.json')
const people = Object.keys(cast)
const dialogue = Object.fromEntries(people.map(id => [id, data('dialogue/' + id)]))
const places = new Set([...Object.keys(zones), ...Object.values(zones).flatMap(z => Object.keys(z.landmarks))])
const acute = '\u0301'

function passage({ru, en}) {
  assert.match(ru, /[а-яё]/iu)
  assert.match(en, /[a-z]/i)
  assert.equal(ru, ru.normalize('NFC'))
  for (const word of ru.match(/[а-яё\u0301]+/giu)) {
    if (word === 'ИИ') continue
    const vowels = word.match(/[аеёиоуыэюя]/giu)?.length || 0
    const marks = word.match(/[ё\u0301]/giu)?.length || 0
    assert.ok(marks <= 1 && (vowels < 2 || marks === 1), 'Check stress in ' + word)
    if (word.includes(acute)) assert.match(word, /[аеиоуыэюя]\u0301/iu)
  }
}

test('The curriculum has distinct bilingual words and complete regional coverage at every level', () => {
  assert.ok(words.length > 1000)
  const lexemes = new Set()
  const stages = chapters.map(() => new Set())
  for (const [i, w] of words.entries()) {
    passage(w)
    assert.equal(w.plain, w.ru.replaceAll(acute, ''))
    assert.match(w.plain, /^[а-яё-]+$/u)
    const spelling = w.plain.replaceAll('ё','е')
    assert.ok(!lexemes.has(spelling), w.plain + ' appears twice')
    lexemes.add(spelling)
    assert.equal(w.wordId, 'w' + String(i+1).padStart(4, '0'))
    assert.equal(w.clipKey, w.wordId)
    assert.equal(w.audioBank, 'zone_' + String(Math.floor(i / 75)).padStart(2, '0'))
    assert.ok(w.level >= 1 && w.level <= stages.length && Number.isInteger(w.level))
    assert.match(w.topic, /[а-яё]/iu)
    stages[w.level-1].add(w.zoneId)
  }
  for (const covered of stages) assert.deepEqual(covered, new Set(Object.keys(zones)))
})

test('Every recycling stream has an example with distinct inspection and action prompts', () => {
  const streams = new Set()
  for (const w of words) {
    if (w.waste) {
      streams.add(w.waste)
      assert.ok(w.forms, w.wordId)
    }
    if (!w.forms) continue
    passage(w.forms.inspect)
    passage(w.forms.action)
    assert.notEqual(w.forms.inspect.ru, w.forms.action.ru)
  }
  assert.deepEqual(streams, new Set(['Пластик', 'Металл', 'Стекло', 'Бумага', 'Органика']))
  const byName = new Map(words.map(w => [w.plain,w]))
  for (const noun of ['газета','бутылка','банка','огрызок','стекло','скамейка','клумба','граффити','водосток']) {
    assert.ok(byName.get(noun)?.forms, noun + ' needs a case pair')
  }
})

test('Each bank has a 5×15 lossless WebP atlas with room for every label', () => {
  for (const name of new Set(words.map(w => w.audioBank))) {
    const b = readFileSync(path('public/art/words/' + name + '.webp'))
    assert.equal(b.toString('ascii', 0, 4), 'RIFF')
    assert.equal(b.readUInt32LE(4), b.length-8)
    assert.equal(b.toString('ascii', 8, 16), 'WEBPVP8L')
    assert.equal(b[20], 0x2f)
    const header = b.readUInt32LE(21)
    assert.equal(1 + (header & 0x3fff), 5 * 400)
    assert.equal(1 + ((header >>> 14) & 0x3fff), 15 * 80)
    assert.equal((header >>> 28) & 1, 1, 'Expected a transparent background')
  }
})

test('Daily routes start at midnight and point to real districts or landmarks', () => {
  for (const z of Object.values(zones)) {
    for (const point of [z.center, ...Object.values(z.landmarks)]) {
      assert.equal(point.length, 3)
      assert.ok(point.every(Number.isFinite))
    }
  }
  assert.ok(people.length >= 13)
  const files = readdirSync(path('src/data/dialogue/')).filter(f => f.endsWith('.json'))
  assert.deepEqual(files.sort(), people.map(p => p + '.json').sort())
  for (const [id, npc] of Object.entries(cast)) {
    assert.equal(id, npc.id)
    passage(npc.name)
    passage(npc.role)
    assert.match(npc.voice, /\S/)
    assert.equal(npc.route[0].time, 0)
    let prev = -1
    for (const {time, zoneId, anim} of npc.route) {
      assert.ok(Number.isInteger(time) && time > prev && time < 1440, id)
      assert.ok(places.has(zoneId), id + ' has no destination ' + zoneId)
      assert.ok(['Idle','Walk','Sit','Talk','PickUp','Sweep','Water'].includes(anim), anim)
      prev = time
    }
  }
})

test('All seven chapters resolve to dialogue and offer a path without a mastery gate', () => {
  assert.equal(chapters.length, 7)
  const steps = new Map(), flags = new Set(), art = new Set()
  const targets = new Set([...people, ...places, 'repair', 'sort', 'old'])
  let gated = 0
  for (const [i, chapter] of chapters.entries()) {
    passage(chapter.title)
    passage(chapter.opening)
    art.add(chapter.art)
    assert.ok(places.has(chapter.place))
    assert.ok(chapter.actors.includes('aleksei'))
    for (const id of chapter.actors) assert.ok(cast[id], id)
    assert.ok(chapter.steps.length)
    for (const [j, {key, task, target, art: backdrop, speaker}] of chapter.steps.entries()) {
      assert.equal(key, 'q' + (i+1) + '_' + j)
      assert.ok(targets.has(target), target)
      if (backdrop) art.add(backdrop)
      passage(task)
      steps.set(key,speaker)
      const node = dialogue[speaker]?.[key]
      assert.ok(node, key + ' missing from ' + speaker)
      passage(node.line)
      if (speaker !== 'aleksei') {
        assert.equal(target, speaker)
        assert.ok(node.choices.length >= 2, key)
        assert.ok(node.choices.some(c => !c.gate), key + ' has no open branch')
      }
      for (const c of node.choices) {
        passage(c.text)
        passage(c.reply)
        assert.ok(c.flag && !flags.has(c.flag), 'Missing or repeated flag in ' + key)
        flags.add(c.flag)
        if (!c.gate) continue
        gated++
        for (const [field, limit] of Object.entries(c.gate)) {
          if(field==='flag'){assert.ok(flags.has(limit)&&limit!==c.flag);continue}
          if(field==='zone'){assert.ok(zones[limit]);assert.ok([25,50,75,100].includes(c.gate.atLeast));continue}
          assert.ok(['practiced', 'chores', 'atLeast'].includes(field), field)
          assert.ok(Number.isInteger(limit) && limit > 0)
          if (field === 'practiced') assert.ok(limit <= words.filter(w => w.level <= i+1).length)
        }
      }
    }
  }
  assert.ok(gated > 0)
  for (const [id, tree] of Object.entries(dialogue)) {
    passage(tree.hello)
    for (const [key, node] of Object.entries(tree)) {
      if (node.line) assert.equal(steps.get(key), id, 'Orphan dialogue ' + key)
      else passage(node)
    }
  }
  for (let i=1;i<=14;i++) assert.ok(art.has(String(i).padStart(2,'0')), 'Missing backdrop ' + i)
  for (const file of art) {
    const bytes = readFileSync(path('public/art/' + file + '.webp'))
    assert.equal(bytes.toString('ascii',8,12), 'WEBP')
  }
})

test('Each spoken cue matches its line, speaker and time window in the compiled script', () => {
  const cues = new Map()
  for (const [voice, rows] of Object.entries(scripts)) {
    const speaker = voice.replace(/[23]$/,'')
    let last = 0
    for (const row of rows) {
      assert.equal(row.delivery, cast[speaker].voice)
      const [start,end] = row.window
      assert.ok(start >= last && end > start, voice + ' ' + row.clipKey)
      last = end
      const key = voice + '/' + row.clipKey
      assert.ok(!cues.has(key), key)
      cues.set(key, row.ru)
    }
  }
  function check(line, id) {
    if (id === 'father' && !scripts.father && !line.audioBank) return
    const key = id + '/' + line.clipKey
    assert.equal(line.audioBank, 'npc_' + id)
    assert.equal(cues.get(key), line.ru, key)
    cues.delete(key)
  }
  for (const chapter of chapters) check(chapter.opening, 'aleksei')
  for (const [id, tree] of Object.entries(dialogue)) {
    for (const node of Object.values(tree)) {
      check(node.line || node, node.expansion ? 'aleksei3' : id)
      for (const c of node.choices || []) {
        check(c.text, 'aleksei2')
        check(c.reply, id)
      }
    }
  }
  for (const [id,lines] of Object.entries(data('neighbors'))) for(const line of lines) {
    passage(line)
    check(line,id+'2')
  }
  assert.deepEqual([...cues.keys()], [])
})
