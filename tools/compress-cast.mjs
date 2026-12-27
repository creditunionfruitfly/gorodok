// Compress the single-primitive Blender exports in place. The Three.js
// dependency includes a glTF-specific Draco build, even on systems where
// Blender was compiled without libextern_draco.
import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createRequire } from 'node:module'
import assert from 'node:assert/strict'

const require = createRequire(import.meta.url)
const stage = mkdtempSync(join(tmpdir(), 'gorodok-'))
let D, decoderModule
try {
  const bundled = require.resolve('three/examples/jsm/libs/draco/gltf/draco_encoder.js')
  const modulePath = join(stage, 'encoder.cjs')
  copyFileSync(bundled, modulePath)
  D = require(modulePath)()
  const decoder = join(stage, 'decoder.cjs')
  copyFileSync(new URL('../public/draco/draco_wasm_wrapper.js', import.meta.url), decoder)
  decoderModule = await require(decoder)({
    wasmBinary: readFileSync(new URL('../public/draco/draco_decoder.wasm', import.meta.url)),
  })
} finally {
  rmSync(stage, { recursive: true })
}

const extension = 'KHR_draco_mesh_compression'
const types = { 5121: Uint8Array, 5123: Uint16Array, 5126: Float32Array }
const dimensions = { VEC3: 3, VEC4: 4, SCALAR: 1 }
const semantics = { POSITION: D.POSITION, NORMAL: D.NORMAL, COLOR_0: D.COLOR, JOINTS_0: D.GENERIC, WEIGHTS_0: D.GENERIC }

// The encoder can merge coincident vertices, even in sequential mode.
// Obtain accessor counts from the stream that GLTFLoader will actually decode.
function countPoints(bytes, triangles) {
  const decoder = new decoderModule.Decoder()
  const mesh = new decoderModule.Mesh()
  try {
    const status = decoder.DecodeArrayToMesh(bytes, bytes.length, mesh)
    assert.ok(status.ok(), status.error_msg())
    assert.equal(mesh.num_faces(), triangles)
    return mesh.num_points()
  } finally {
    decoderModule.destroy(mesh)
    decoderModule.destroy(decoder)
  }
}

function compress(doc, array) {
  const primitive = doc.meshes[0].primitives[0]
  const position = doc.accessors[primitive.attributes.POSITION]
  const indices = doc.accessors[primitive.indices]
  const mesh = new D.Mesh()
  const builder = new D.MeshBuilder()
  const encoder = new D.Encoder()
  const output = new D.DracoInt8Array()
  try {
    const attributes = {}
    for (const [name, index] of Object.entries(primitive.attributes)) {
      const attr = doc.accessors[index]
      assert.equal(attr.count, position.count)
      const method = name === 'JOINTS_0' ? 'AddUInt8Attribute' : 'AddFloatAttribute'
      const id = builder[method](mesh, semantics[name], attr.count, dimensions[attr.type], array(index))
      assert.ok(id >= 0)
      attributes[name] = id
      delete attr.bufferView
    }
    assert.ok(builder.AddFacesToMesh(mesh, indices.count / 3, new Uint32Array(array(primitive.indices))))
    delete indices.bufferView
    // Preserve vertex order and integer joint indices. 15-bit positions keep
    // the raised eyewear, hems and fine stitched details distinct.
    encoder.SetEncodingMethod(D.MESH_SEQUENTIAL_ENCODING)
    encoder.SetSpeedOptions(5, 5)
    encoder.SetAttributeQuantization(D.POSITION, 15)
    encoder.SetAttributeQuantization(D.NORMAL, 11)
    encoder.SetAttributeQuantization(D.COLOR, 12)
    encoder.SetAttributeQuantization(D.GENERIC, 12)
    const size = encoder.EncodeMeshToDracoBuffer(mesh, output)
    assert.ok(size > 0)
    const bytes = Buffer.alloc(size)
    for (let i = 0; i < size; i++) bytes[i] = output.GetValue(i)
    const count = countPoints(bytes, indices.count / 3)
    for (const index of Object.values(primitive.attributes)) doc.accessors[index].count = count
    primitive.extensions = { [extension]: { bufferView: 0, attributes } }
    doc.extensionsUsed = [extension]
    doc.extensionsRequired = [extension]
    return bytes
  } finally {
    for (const x of [output, encoder, builder, mesh]) D.destroy(x)
  }
}

function processRig(file) {
  const original = readFileSync(file)
  assert.equal(original.toString('ascii', 0, 4), 'glTF')
  const end = 20 + original.readUInt32LE(12)
  const doc = JSON.parse(original.toString('utf8', 20, end))
  if (doc.extensionsRequired?.includes(extension)) return
  const bytes = original.subarray(end + 8)
  assert.equal(doc.meshes.length, 1)
  assert.equal(doc.meshes[0].primitives.length, 1)
  function array(i) {
    const attr = doc.accessors[i]
    const view = doc.bufferViews[attr.bufferView]
    assert.ok(!view.byteStride)
    return new types[attr.componentType](bytes.buffer, bytes.byteOffset + (view.byteOffset || 0) + (attr.byteOffset || 0), attr.count * dimensions[attr.type])
  }
  const draco = compress(doc, array)
  // Blender authors every transform on every bone. Omit constant tracks
  // that describe the bind pose and let Three restore the original value.
  const defaults = { rotation: [0, 0, 0, 1], translation: [0, 0, 0], scale: [1, 1, 1] }
  const live = new Set([...Object.values(doc.meshes[0].primitives[0].attributes), doc.meshes[0].primitives[0].indices])
  for (const skin of doc.skins) live.add(skin.inverseBindMatrices)
  for (const clip of doc.animations) {
    const samplers = []
    clip.channels = clip.channels.filter(channel => {
      const { node, path } = channel.target
      const sampler = clip.samplers[channel.sampler]
      const bind = doc.nodes[node][path] || defaults[path]
      const values = array(sampler.output)
      assert.equal(sampler.interpolation, 'LINEAR')
      if (values.every((v, i) => Math.abs(v - bind[i % bind.length]) < 1e-5)) return false
      live.add(sampler.output)
      live.add(sampler.input)
      channel.sampler = samplers.push(sampler) - 1
      return true
    })
    clip.samplers = samplers
  }
  const views = []
  const chunks = []
  let length = 0
  function add(buffer) {
    const padding = (4 - buffer.length % 4) % 4
    chunks.push(buffer, Buffer.alloc(padding))
    views.push({ buffer: 0, byteLength: buffer.length, byteOffset: length })
    length += buffer.length + padding
    return views.length - 1
  }
  add(draco)
  const newIndex = new Map()
  const remapView = new Map()
  const accessors = []
  doc.accessors.forEach((attr, i) => {
    if (!live.has(i)) return
    newIndex.set(i, accessors.push(attr) - 1)
    const id = attr.bufferView
    if (id == null) return
    if (!remapView.has(id)) {
      const { byteOffset = 0, byteLength } = doc.bufferViews[id]
      remapView.set(id, add(bytes.subarray(byteOffset, byteOffset + byteLength)))
    }
    attr.bufferView = remapView.get(id)
  })
  const primitive = doc.meshes[0].primitives[0]
  primitive.indices = newIndex.get(primitive.indices)
  for (const key of Object.keys(primitive.attributes)) primitive.attributes[key] = newIndex.get(primitive.attributes[key])
  for (const skin of doc.skins) skin.inverseBindMatrices = newIndex.get(skin.inverseBindMatrices)
  for (const clip of doc.animations) for (const s of clip.samplers) {
    s.input = newIndex.get(s.input)
    s.output = newIndex.get(s.output)
  }
  doc.accessors = accessors
  doc.bufferViews = views
  doc.buffers = [{ byteLength: length }]
  const source = Buffer.from(JSON.stringify(doc))
  const encoded = Buffer.concat([source, Buffer.alloc((4 - source.length % 4) % 4, 32)])
  const header = Buffer.from(original.subarray(0, 20))
  const bin = Buffer.from(original.subarray(end, end + 8))
  header.writeUInt32LE(28 + encoded.length + length, 8)
  header.writeUInt32LE(encoded.length, 12)
  bin.writeUInt32LE(length)
  writeFileSync(file, Buffer.concat([header, encoded, bin, ...chunks]))
  console.log(file, original.length, '→', header.readUInt32LE(8))
}
for (const file of process.argv.slice(2)) processRig(file)
