import assert from 'node:assert/strict'
import test from 'node:test'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {film, endFilm} from '../src/world/cinema.js'

// The director uses real Three cameras, lights, meshes and textures. Only
// canvas painting is stubbed here, since the Node runner has no browser.
function withCanvas(t) {
  const previous=globalThis.document
  const noop=()=>{}
  const context={
    fillRect:noop, fillText:noop, strokeRect:noop, beginPath:noop, moveTo:noop,
    lineTo:noop, stroke:noop, ellipse:noop, translate:noop, rotate:noop,
    createRadialGradient:()=>({addColorStop:noop})
  }
  globalThis.document={createElement(type) {
    assert.equal(type,'canvas')
    return {getContext:()=>context}
  }}
  t.after(()=>{
    if(previous===undefined)delete globalThis.document
    else globalThis.document=previous
  })
}

function castIn(scene) {
  const cast=JSON.parse(readFileSync(new URL('../src/data/schedules.json',import.meta.url),'utf8'))
  return Object.fromEntries(Object.keys(cast).map(id=>{
    const root=new T.Group()
    root.name=id
    scene.add(root)
    const bytes=readFileSync(new URL('../public/models/characters/'+id+'.glb',import.meta.url))
    const doc=JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12)))
    const clips=new Set(doc.animations.map(clip=>clip.name))
    return [id,{root,play(clip,speed=1) {
      assert.ok(clips.has(clip),id+' cannot play '+clip)
      assert.ok(speed>0 && speed<2.2)
      this.current=clip
    }}]
  }))
}

// World-space focus points include the sign, lock, blueprint and joined
// gloves. These inserts deliberately frame objects instead of hero faces.
const beats=[
  [[0,'aleksei'],[2.8,'aleksei'],[4.62,'maria'],[7.3,'aleksei'],[9.6,'maria']],
  [[1,'aleksei'],[5.2,'maria'],[9.4,'aleksei']],
  [[.4,[23.39,.35,-27.57]],[4.68,'aleksei'],[7.42,[21.7,.01,-28.7]],[9.3,'aleksei']],
  [[1,[-26.1,4.01,-30.17]],[4.66,'sveta'],[7.4,[-26.08,.915,-26.08]],[9.65,'aleksei']],
  [[1.7,[-21.388,1.71,30.634]],[4.15,'aleksei'],[7.01,'yuri'],[9.62,'aleksei']],
  [[1.32,[30.239,1.25,-24]],[4.81,'aleksei'],[6.82,[29.41,.825,-24]],[8.97,'maria']],
  [[1.31,'aleksei'],[5.62,'aleksei'],[7.38,'maria'],[9.43,'sveta']],
  [[2.23,'elena'],[5.85,'maria'],[9.82,'aleksei']],
  [[1.42,'father'],[3.42,[111.821,.724,.343]],[6.9,'father'],[9.7,[111.821,.724,.343]]]
]

test('All nine films frame their actors and inserts on desktop and portrait phones',t=>{
  withCanvas(t)
  const scene=new T.Scene()
  const actors=castIn(scene)
  for(const aspect of [16/9,9/16]) {
    const camera=new T.PerspectiveCamera(56,aspect,.035,155)
    for(const [index,cues] of beats.entries()) {
      for(const [elapsed,target] of cues) {
        film(T,scene,camera,actors,index,elapsed)
        camera.updateMatrixWorld()
        const person=typeof target==='string'?actors[target]:null
        if(person)assert.ok(person.root.visible)
        const aim=person?person.root.position.clone().add(new T.Vector3(0,index===8?1.24:1.5,0)):new T.Vector3(...target)
        const {x,y,z}=aim.project(camera)
        assert.ok(z>=-1 && z<=1 && Math.abs(x)<.99 && y<.86 && y>-.8,
          'Shot '+index+' at '+elapsed+'s loses '+target+' at '+aspect+' ('+x+', '+y+', '+z+')')
        assert.equal(actors.father.root.visible,index===8)
        if(index===2)assert.equal(actors.sergey.root.visible,false)
      }
      endFilm(scene)
      assert.equal(camera.fov,56)
      assert.equal(scene.children.length,Object.keys(actors).length)
    }
  }
})

test('Skipping, switching chapters and replaying a film releases props and restores the street',t=>{
  withCanvas(t)
  const scene=new T.Scene()
  const camera=new T.PerspectiveCamera(51,16/9,.04,170)
  const actors=castIn(scene)
  const bin=new T.Group(),sign=new T.Group()
  bin.name='урна'
  bin.position.set(-3.2,0,27)
  sign.name='знак'
  sign.position.set(-24,0,0)
  sign.visible=false
  scene.add(bin,sign)
  const residents=[...scene.children]
  film(T,scene,camera,actors,0,.01)
  assert.equal(bin.visible,false)
  for(const i of [6,3,4,2,1,5,8,7,7]){
    film(T,scene,camera,actors,i,0)
    assert.equal(bin.visible,true)
    assert.equal(sign.visible,false)
    const props=scene.children.find(o=>!residents.includes(o))
    assert.ok(props)
    const resources=new Set()
    props.traverse(obj=>{
      for(const resource of [obj.material,obj.geometry,obj.material?.map]){
        if(!resource)continue
        resources.add(resource)
        resource.addEventListener('dispose',()=>resources.delete(resource))
      }
    })
    for(let step=1;step<=40;step++){
      film(T,scene,camera,actors,i,step*.25)
      assert.equal(scene.children.length,residents.length+1)
      assert.ok(camera.position.toArray().every(Number.isFinite))
      assert.ok(camera.quaternion.toArray().every(Number.isFinite))
      for(const a of Object.values(actors))if(a.root.visible) {
        assert.ok(a.root.position.toArray().every(Number.isFinite))
        assert.ok(Number.isFinite(a.root.rotation.y))
      }
    }
    endFilm(scene)
    endFilm(scene)
    assert.equal(resources.size,0)
    assert.deepEqual(scene.children,residents)
    assert.equal(camera.fov,51)
  }
})


test('Skipping the cassette flashback mid-recording returns the cast to the village',t=>{
  withCanvas(t)
  const scene=new T.Scene()
  const camera=new T.PerspectiveCamera(63,9/16,.07,190)
  const actors=castIn(scene)
  actors.father.root.visible=false
  actors.aleksei.root.position.set(28.4,0,-24)
  const count=scene.children.length
  film(T,scene,camera,actors,8,1.3)
  const reel=scene.getObjectByName('Катушка')
  const button=scene.getObjectByName('Кнопка записи')
  const initial=button.position.y
  assert.equal(actors.father.current,'Sit')
  assert.equal(actors.aleksei.root.visible,false)
  assert.ok(actors.father.root.position.x>90)
  film(T,scene,camera,actors,8,4.13)
  assert.ok(button.position.y<initial)
  assert.ok(Math.abs(reel.rotation.y)>1)
  endFilm(scene)
  assert.equal(camera.fov,63)
  assert.equal(actors.father.root.visible,false)
  assert.equal(actors.father.root.position.x,0)
  assert.equal(actors.aleksei.root.visible,true)
  assert.deepEqual(actors.aleksei.root.position.toArray(),[28.4,0,-24])
  assert.equal(scene.getObjectByName('Катушка'),undefined)
  assert.equal(scene.children.length,count)
})
