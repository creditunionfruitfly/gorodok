// No native media tools or network access are needed to run these checks.
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync, readdirSync, copyFileSync, mkdtempSync, rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {createRequire} from 'node:module'

const path = file => new URL('../'+file, import.meta.url)
const read = file => readFileSync(path(file))
const json = file => JSON.parse(read(file))
const cast = json('src/data/schedules.json')
const words = json('src/data/vocab.json')
const script = json('tools/script.json')
const expected = new Map()

function cue(bank, key) {
  if (!expected.has(bank)) expected.set(bank, new Set())
  const names = expected.get(bank)
  assert.ok(!names.has(key), 'Duplicate cue ' + bank + '/' + key)
  names.add(key)
}
for (const w of words) {
  cue(w.audioBank, w.clipKey)
  for (const kind of Object.keys(w.forms || {})) cue('zone_'+kind,w.wordId)
}
for (const [id,lines] of Object.entries(script)) {
  for (const line of lines) cue('npc_'+id, line.clipKey)
}

for (const file of ['asides','gathering']) for (const [key,line] of Object.entries(json('src/data/'+file+'.json'))) {
  assert.ok(line.ru && line.en && line.clipKey === key)
  cue(line.audioBank, line.clipKey)
}
const staff = json('src/data/staff.json')
for (const [id,person] of Object.entries(staff)) {
  for (const key of ['hello','again','tip',...(person.walk ? ['walk'] : [])]) {
    const line = person[key]
    assert.ok(line.ru && line.en && line.clipKey === id+'_'+key)
    cue(line.audioBank, line.clipKey)
  }
}

function position(bytes, marker, file) {
  const i = bytes.indexOf(marker)
  assert.ok(i >= 0, 'Missing container header in ' + file)
  return i
}

// Ogg granules are measured at 48 kHz even when the input voice rate is 24 kHz.
// The WebM and M4A readers use the time bases in our FFmpeg sprite exports.
function duration(file, speech=true) {
  const b = read('public/audio/'+file)
  assert.ok(b.length > 1000 && b.length < 1_200_000, file + ' size ' + b.length)
  if (file.endsWith('.m4a')) {
    assert.equal(b.toString('ascii',4,8),'ftyp',file)
    const moov = position(b,'moov',file)
    assert.equal(moov-4+b.readUInt32BE(moov-4), b.length, file)
    const mvhd = position(b,'mvhd',file)
    assert.equal(b[mvhd+4],0,file)
    const mp4a = position(b,'mp4a',file)
    if (speech) {
      assert.equal(b.readUInt16BE(mp4a+20),1,file)
      assert.equal(b.readUInt16BE(mp4a+28),24000,file)
    }
    return 1000*b.readUInt32BE(mvhd+20)/b.readUInt32BE(mvhd+16)
  }
  const head = position(b,'OpusHead',file)
  if (speech) {
    assert.equal(b[head+9],1,file)
    assert.equal(b.readUInt32LE(head+12),24000,file)
  }
  if (file.endsWith('.ogg')) {
    assert.equal(b.toString('ascii',0,4),'OggS',file)
    const last = b.lastIndexOf('OggS')
    assert.ok(b[last+5] & 4, file + ' has no end-of-stream flag')
    const lengths = b.subarray(last+27, last+27+b[last+26])
    assert.equal(last+27+lengths.length+lengths.reduce((a,n)=>a+n,0),b.length,file)
    return (Number(b.readBigUInt64LE(last+6))-b.readUInt16LE(head+10))/48
  }
  assert.equal(b.readUInt32BE(),0x1a45dfa3,file)
  position(b,'webm',file)
  const segment = position(b,Buffer.from('18538067','hex'),file)
  const bytes = Number(b.readBigUInt64BE(segment+4) & ((1n<<56n)-1n))
  assert.equal(segment+12+bytes,b.length,file)
  const scale = position(b,Buffer.from('2ad7b183','hex'),file)
  const time = position(b,Buffer.from('448988','hex'),file)
  return b.readDoubleBE(time+3)*b.readUIntBE(scale+4,3)/1e6
}

test('Every voice bank has the expected sprite keys, silence intervals and encoded duration', () => {
  for (const id of Object.keys(cast)) {
    // Nikolai appears in an archival transcript. Validate his bank if voiced.
    if (id !== 'father') assert.ok(expected.has('npc_'+id),id)
  }
  const banks = readdirSync(path('public/audio/')).filter(f => /^(zone|npc|staff)_.*\.json$/.test(f))
  assert.deepEqual(new Set(banks), new Set([...expected.keys()].map(b => b+'.json')))
  for (const [name,keys] of expected) {
    const {sprite} = json('public/audio/'+name+'.json')
    assert.deepEqual(new Set(Object.keys(sprite)),keys,name)
    assert.ok(keys.size > 0 && keys.size <= 100,name)
    let end = 0
    for (const [key,[start,len]] of Object.entries(sprite).sort((a,b)=>a[1][0]-b[1][0])) {
      assert.ok(Number.isFinite(start) && Number.isFinite(len) && len > 100, name+'/'+key)
      assert.ok(Math.abs(start-end-100) < .03,name+'/'+key+' padding')
      end = start + len
    }
    for (const ext of ['ogg','webm','m4a']) {
      const file = name+'.'+ext
      const actual = duration(file)
      // Account for Opus codec delay and the rounded MP4 movie timescale.
      assert.ok(Math.abs(actual-end-100) < 12, file+' ends at '+actual+' ms, expected '+(end+100))
    }
  }
})

test('Music, foley and ambient tracks have matching Ogg and M4A lengths', () => {
  for (const track of ['music','nature','foley','houseFX','radio']) {
    const a = duration(track+'.ogg',false)
    const b = duration(track+'.m4a',false)
    assert.ok(a > 1000 && Math.abs(a-b) < 12,track)
  }
})

// Load the exact decoder and WASM binary distributed to browsers. Emscripten's
// wrapper exposes CommonJS in Node, while the game package uses ES modules.
async function loadDraco() {
  const temp = mkdtempSync(join(tmpdir(), 'gorodok-glb-'))
  try {
    const wrapper = join(temp,'draco.cjs')
    copyFileSync(path('public/draco/draco_wasm_wrapper.js'),wrapper)
    const create = createRequire(import.meta.url)(wrapper)
    return await create({wasmBinary:read('public/draco/draco_decoder.wasm')})
  } finally {
    rmSync(temp,{recursive:true,force:true})
  }
}

function checkMesh(D, model, bin, name) {
  const primitive = model.meshes[0].primitives[0]
  const ext = primitive.extensions.KHR_draco_mesh_compression
  const {byteOffset, byteLength} = model.bufferViews[ext.bufferView]
  const decoder = new D.Decoder(), mesh = new D.Mesh(), data = new D.DracoFloat32Array()
  try {
    const status = decoder.DecodeArrayToMesh(bin.subarray(byteOffset,byteOffset+byteLength),byteLength,mesh)
    assert.ok(status.ok(), name + ' ' + status.error_msg())
    assert.equal(mesh.num_faces()*3,model.accessors[primitive.indices].count,name)
    assert.ok(mesh.num_faces() > 8000 && mesh.num_faces() < 24000,name)
    for (const attr of ['POSITION','NORMAL','COLOR_0','JOINTS_0','WEIGHTS_0']) {
      const tag = name + ' ' + attr
      assert.equal(model.accessors[primitive.attributes[attr]].count, mesh.num_points(), tag)
      const a = decoder.GetAttributeByUniqueId(mesh,ext.attributes[attr])
      assert.ok(decoder.GetAttributeFloatForAllPoints(mesh,a,data),tag)
      assert.equal(data.size(),mesh.num_points()*a.num_components(),tag)
      let sum = 0
      for (let i=0;i<data.size();i++) {
        const value = data.GetValue(i)
        assert.ok(Number.isFinite(value),tag)
        if (attr==='JOINTS_0') assert.ok(Number.isInteger(value) && value>=0 && value<model.skins[0].joints.length,tag)
        if (attr==='WEIGHTS_0') {
          sum += value
          if (i%4===3) {
            assert.ok(Math.abs(sum-1)<.001,tag)
            sum=0
          }
        }
      }
    }
  } finally {
    for (const item of [data,mesh,decoder]) D.destroy(item)
  }
}

function checkAnimations(model,bin,name) {
  const skin = model.skins[0]
  assert.ok(model.nodes.some(n=>n.skin===0 && n.mesh===0),name)
  assert.equal(skin.joints.length,model.accessors[skin.inverseBindMatrices].count,name)
  const clips = new Set(model.animations.map(clip=>clip.name))
  assert.equal(clips.size,model.animations.length,name)
  for (const key of ['Idle','Walk','Talk','Sit','Water','PickUp','Sweep']) {
    assert.ok(clips.has(key),name + ' needs ' + key)
  }
  const joints = new Map(skin.joints.map(index => [model.nodes[index].name,index]))
  for (const key of ['Eye.L','Eye.R','Brow.L','Brow.R','Jaw','Hand.R']) {
    assert.ok(joints.has(key),name + ' needs ' + key)
    assert.ok(model.animations.some(a=>a.channels.some(c=>c.target.node === joints.get(key))),name + ' animates ' + key)
  }
  if (name === 'aleksei') {
    for (const key of ['Eat','Drink','Sleep','Stir','Scrub','Type','Reach','Rinse','Fold','Read','Stow']) assert.ok(clips.has(key),name + ' needs ' + key)
  }
  if (name === 'aleksei' || name === 'maria') {
    assert.ok(joints.has('Pack'))
    assert.ok(model.animations.every(a=>a.channels.every(c=>c.target.node !== joints.get('Pack'))),
      'Indoor visibility must remain independent of animation')
  }
  function floats(index,n) {
    const accessor = model.accessors[index]
    const view = model.bufferViews[accessor.bufferView]
    assert.equal(accessor.componentType,5126)
    assert.equal(view.byteLength,accessor.count*n*4)
    const values = new Float32Array(bin.buffer,bin.byteOffset + view.byteOffset,accessor.count*n)
    assert.ok(values.every(Number.isFinite))
    return values
  }
  floats(skin.inverseBindMatrices,16)
  for (const clip of model.animations) {
    const tag = name + ' ' + clip.name
    let moves = false
    for (const {target,sampler} of clip.channels) {
      assert.ok(skin.joints.includes(target.node),tag)
      const {input,output} = clip.samplers[sampler]
      const time = floats(input,1)
      assert.ok(time.length > 1 && time.every((v,i) => i===0 ? v>=0 : v>time[i-1]),tag)
      const n = target.path==='rotation' ? 4 : 3
      const values = floats(output,n)
      assert.equal(values.length,time.length*n,tag)
      if (values.some((v,i)=>Math.abs(v-values[i%n])>1e-5)) moves=true
    }
    assert.ok(moves,tag + ' has no motion')
  }
}

test('The cast decodes, has normalized skin weights and contains playable animation clips', async () => {
  const D = await loadDraco()
  for (const id of [...Object.keys(cast), ...Object.keys(staff)]) {
    const b = read('public/models/characters/'+id+'.glb')
    assert.equal(b.toString('ascii',0,4),'glTF',id)
    assert.equal(b.readUInt32LE(4),2,id)
    assert.equal(b.readUInt32LE(8),b.length,id)
    const end = 20+b.readUInt32LE(12)
    assert.equal(b.toString('ascii',16,20),'JSON',id)
    const model = JSON.parse(b.toString('utf8',20,end))
    assert.equal(b.toString('ascii',end+4,end+8),'BIN\0',id)
    const bin = b.subarray(end+8)
    assert.equal(b.readUInt32LE(end),bin.length,id)
    assert.equal(model.buffers[0].byteLength,bin.length,id)
    checkMesh(D,model,bin,id)
    checkAnimations(model,bin,id)
  }
})
