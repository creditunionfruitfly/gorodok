// Real-time chapter sequences. All tracks are sampled from elapsed seconds,
// so dropped frames or a backgrounded tab cannot leave half a set on screen.
import {buildProp} from './props.js'

const {PI, sin, cos, atan2} = Math
const E = PI/2, W = -E
const mix = (a,b,u) => a+(b-a)*u
const phase = (t,a,b) => Math.max(0,Math.min(1,(t-a)/(b-a)))
const ease = u => u*u*(3-2*u)
const between = (t,a,b) => ease(phase(t,a,b))
const linear = (a,b,u) => a.map((v,i)=>mix(v,b[i],u))
const stages = new WeakMap()

// A closed stage beyond the tree line. The old rig stays in its seated
// performance while the external desk microphone and tape transport move.
const labX=112
function laboratory(T,root,mesh,block) {
  const room=new T.Group()
  room.name='Архивная запись'
  room.position.x=labX
  root.add(room)
  const ink=0x222c40, steel=0x697485, face=0x8795a4, oak=0x925b3e
  const metal=0x3a4455, paper=0xf5dcad, copper=0xc8804e, red=0xb63320
  // Batch the fixed furniture, instrument cases and record shelves.
  const solids=[]
  const box=(x,y,z,w,h,d,c)=>solids.push([x,y,z,w,h,d,c])
  function lit(x,y,z,w,h,d,color) {
    return mesh(room,new T.BoxGeometry(w,h,d),new T.MeshBasicMaterial({color}),x,y,z)
  }
  function drum(x,y,z,r,h,c,rx=0,rz=0) {
    const m=mesh(room,new T.CylinderGeometry(r,r,h,20),new T.MeshPhongMaterial({color:c}),x,y,z)
    m.rotation.set(rx,0,rz)
    return m
  }
  function torus(x,y,z,r,d,c) {
    return mesh(room,new T.TorusGeometry(r,d,6,22),new T.MeshPhongMaterial({color:c}),x,y,z)
  }
  function prop(id,x,y,z,yaw) {
    const item=buildProp(T,id)
    room.add(item)
    item.position.set(x,y,z)
    item.rotation.y=yaw
  }
  box(0,-.061,1.1,6.9,.12,6.42,metal)
  box(0,3.19,1.1,6.9,.16,6.42,ink)
  box(0,1.58,-2,6.9,3.23,.14,0x46546a)
  box(0,1.58,4.21,6.9,3.23,.14,0x46546a)
  for(const s of [-1,1])box(s*3.39,1.58,1.1,.16,3.23,6.4,0x515c6e)
  for(let i=-3;i<=3;i++){
    box(i,1.53,-1.922,.024,3.07,.03,metal)
    box(i,.001,1,.009,.003,6,ink)
    box(0,.001,i+1,6.54,.003,.009,ink)
  }
  // Copper water main and the familiar wheel on the steel bulkhead.
  drum(-.13,2.63,-1.73,.069,6.2,copper,0,E)
  drum(-.95,1.29,-1.73,.054,2.67,copper)
  for(let y of [.48,1.89,2.52])drum(-.95,y,-1.73,.087,.072,metal)
  for(let x of [-2.81,-1.58,-.91,.12,1.14,2.14])drum(x,2.63,-1.73,.092,.092,ink,0,E)
  box(-1.98,1.1,-1.79,1.48,2.27,.17,ink)
  box(-1.98,1.1,-1.688,1.28,2.14,.09,steel)
  for(let s of [-1,1])for(let i=0;i<7;i++)box(-1.98+s*.57,.22+i*.297,-1.628,.048,.048,.051,metal)
  torus(-1.98,1.13,-1.545,.245,.032,ink)
  drum(-1.98,1.13,-1.55,.069,.172,copper,E)
  for(let i=0;i<3;i++)block(room,-1.98,1.13,-1.546,.026,.48,.021,ink).rotation.z=i*PI/3
  // Folders with paper spine labels and an analog control cabinet.
  for(let s of [-1,1])box(.69+s*.55,1.14,-1.53,.065,2.28,.51,ink)
  for(let j=0;j<5;j++){
    box(.69,.17+j*.485,-1.53,1.1,.048,.53,metal)
    for(let i=0;i<8&&j<4;i++){
      const h=.265+.046*((i*5+j*7)%4)
      const x=.241+.124*i,y=.197+.485*j
      box(x,y+h/2,-1.49,.117,h,.35,[0x6a3e38,0x977859,0x693a33,0xb48253,0x274758][(i+j)%5])
      box(x,y+h*.65,-1.313,.082,.047,.006,paper)
    }
  }
  for(let j=0;j<2;j++){
    const x=1.76+j*.81
    box(x,1.14,-1.57,.805,2.27,.55,ink)
    for(let k=0;k<3;k++){
      const y=.41+k*.733
      box(x,y,-1.285,.763,.693,.036,steel)
      box(x,y+.098,-1.238,.546,.307,.062,metal)
      lit(x,y+.109,-1.196,.468,.235,.014,0xe6bb81)
      block(room,x,y+.098,-1.181,.01,.16,.013,ink).rotation.z=(j-k+.5)*.49
      for(let i=-2;i<=2;i++)box(x+i*.127,y-.184,-1.229,.076,.085,.091,ink)
      lit(x+.249,y-.184,-1.18,.034,.036,.015,0xff8d25)
    }
  }
  // Recording bench and stool.
  box(0,.577,.479,2.52,.064,.901,oak)
  for(let s of [-1,1])for(let z of [.102,.861])box(s*1.18,.27,z,.076,.55,.076,ink)
  drum(0,.413,-.323,.23,.077,oak)
  drum(0,.211,-.323,.035,.413,metal)
  prop('радио',.882,.611,.39,-.315)
  prop('портфель',.68,.009,-1.04,-.21)
  for(let i=0;i<5;i++)box(.47+i*.004,.614+.005*i,.414,.325,.005,.425,paper)
  box(.51,.642,.387,.015,.013,.247,0x362625)
  // Portable recorder. The red lever sinks before the capstan spins up.
  box(-.179,.646,.36,.351,.075,.352,ink)
  box(-.179,.688,.36,.331,.014,.333,face)
  box(-.179,.698,.346,.286,.012,.186,ink)
  box(-.179,.705,.346,.267,.008,.163,paper)
  box(-.179,.711,.343,.243,.007,.091,metal)
  for(let j=0;j<7;j++)box(-.179,.698,.453+.009*j,.268,.006,.004,ink)
  for(let i=-2;i<=2;i++)if(i!==0)box(-.165+i*.05,.646,.157,.042,.041,.048,steel)
  const button=block(room,-.165,.651,.157,.047,.026,.048,red)
  button.name='Кнопка записи'
  const lamp=lit(-.319,.701,.224,.021,.008,.023,0x552727)
  // A backlit tape counter sits between the hubs.
  lit(-.179,.716,.343,.061,.004,.039,0xdd985f)
  for(let i=-2;i<=2;i++)box(-.179+i*.012,.72,.331,.0018,.002,i%2?.005:.009,ink)
  const needle=new T.Group()
  room.add(needle)
  needle.position.set(-.179,.722,.361)
  block(needle,0,0,-.017,.0028,.002,.032,red)
  for(let s of [-1,1]){
    box(-.179,.711,.343+s*.06,.235,.002,.005,red)
    for(let k of [-1,1])drum(-.179+k*.125,.71,.346+s*.071,.004,.003,ink)
  }
  const reels=[]
  for(let s of [-1,1]){
    const x=-.179+s*.075
    drum(x,.717,.343,.043,.008,ink)
    drum(x,.721,.343,.033,.003,steel)
    drum(x,.722,.343,.025,.003,ink)
    drum(x,.728,.343,.009,.004,ink)
    const spool=new T.Group()
    room.add(spool)
    spool.position.set(x,.724,.343)
    spool.name='Катушка'
    for(let i=0;i<3;i++)block(spool,0,0,0,.007,.004,.05,paper).rotation.y=i*PI/3
    reels.push(spool)
  }
  const mic=new T.Group()
  room.add(mic)
  mic.position.set(-.41,.61,.194)
  drum(-.41,.623,.194,.089,.026,metal)
  block(mic,0,.192,0,.021,.369,.027,steel)
  block(mic,0,.399,0,.096,.124,.073,ink)
  for(let i=0;i<6;i++)block(mic,0,.352+i*.018,.04,.087,.007,.009,face)
  // Cathode-ray trace with a dim green phosphor grid.
  box(-.886,.883,.424,.602,.544,.447,steel)
  box(-.886,.924,.66,.505,.347,.055,ink)
  box(-.886,.924,.691,.449,.297,.017,0x102c34)
  for(let j=0;j<3;j++)drum(-1.04+j*.157,.698,.664,.038,.065,ink,E)
  for(let i=-3;i<4;i++)box(-.886+i*.056,.924,.701,.002,.284,.002,0x386155)
  for(let j=-2;j<=2;j++)box(-.886,.924+j*.052,.701,.429,.002,.002,0x386155)
  const strip=new T.BufferGeometry()
  const trace=new T.Float32BufferAttribute(new Float32Array(128*3),3)
  strip.setAttribute('position',trace)
  const line=new T.Line(strip,new T.LineBasicMaterial({color:0xadffad}))
  line.frustumCulled=false
  line.position.set(-.886,.924,.706)
  room.add(line)
  // A swinging lamp. The practical lights move with their shades.
  const pendant=new T.Group()
  room.add(pendant);pendant.position.set(-.43,3.1,.557)
  block(pendant,0,-.49,0,.018,.994,.018,ink)
  mesh(pendant,new T.CylinderGeometry(.096,.295,.181,18),new T.MeshPhongMaterial({color:ink}),0,-1.013,0)
  mesh(pendant,new T.CylinderGeometry(.27,.279,.022,18),new T.MeshBasicMaterial({color:0xffe4b5}),0,-1.11,0)
  const key=new T.PointLight(0xffc27e,3.65,4.42)
  key.position.set(0,-1.17,0)
  pendant.add(key)
  const rim=new T.PointLight(0x84caff,2.55,3.85)
  rim.position.set(.95,1.88,-.952)
  room.add(rim)
  const furniture=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshLambertMaterial(),solids.length)
  const temp=new T.Object3D()
  solids.forEach(([x,y,z,w,h,d,c],i)=>{
    temp.position.set(x,y,z)
    temp.scale.set(w,h,d)
    temp.updateMatrix()
    furniture.setMatrixAt(i,temp.matrix)
    furniture.setColorAt(i,new T.Color(c))
  })
  room.add(furniture)
  return t=>{
    const rec=between(t,2.75,3.06)-between(t,9.4,9.69)
    button.position.y=.651-.013*rec
    lamp.material.color.set(rec>.5?0xff4538:0x552727)
    needle.rotation.y=.7-rec*(.69+.36*sin(11*t)+.19*cos(17*t))
    for(const spool of reels)spool.rotation.y=-4.7*Math.max(0,Math.min(6.5,t-2.91))
    mic.rotation.x=-.223-.29*between(t,.12,2.34)+.03*sin(2.21*t)
    pendant.rotation.z=.048*sin(2.28*t)
    for(let i=0;i<trace.count;i++){
      const f=i/127
      const amp=.012+rec*(.061+.03*sin(8.7*t))
      trace.setXYZ(i,(f-.5)*.42,amp*sin(f*PI*4.62-t*4.4)+.008*cos(t*3+11*f),0)
    }
    trace.needsUpdate=true
  }
}

// Each shot specifies its end time, lens, start and end camera position,
// and two points of interest. Hard cuts are intentional changes of angle.
const shots = [
  [ // Arrival. Track from the bus to the cleared lane.
    [3.25,40, [1.69,2.64,32.12], [1.44,1.41,28.25], [-3.51,1.25,26.43], [-.66,1.24,25.12]],
    [5.75,33, [-.99,1.57,25.94],[-.58,1.52,25.73],[1.18,1.27,23.75],[.68,1.42,24.03]],
    [8.15,31, [.68,1.65,24.95],[.41,1.61,24.72],[-.64,1.57,25.12],[-.64,1.58,25.12]],
    [10,38, [1.41,1.51,26.59],[1.97,1.64,27.3],[.08,1.38,24.63],[.04,1.27,24.42]]
  ],
  [ // The pier. Look back toward the town, then turn to face the water.
    [3.68,37, [33.82,1.49,30.12],[36.78,1.6,28.12],[32.17,1.22,24],[35.82,1.36,24]],
    [6.45,32, [35.17,1.82,24.21],[35.13,1.76,23.86],[36.43,1.62,24.39],[36.43,1.63,24.37]],
    [10,39, [33.7,1.77,24.1],[32.1,2.68,24.86],[36.38,1.52,24],[36.74,1.45,24]]
  ],
  [ // Old house. The warm pipe near the footprints, then a watcher.
    [3.8,35, [25.07,.78,-26.14],[24.4,.69,-26.64],[23.21,.6,-27.26],[23.31,.45,-27.69]],
    [6.25,36, [24.88,2.63,-23.85],[24.56,2.02,-24.81],[22.59,1.72,-28.7],[22.6,1.21,-27.74]],
    [8.5,33, [22.82,1.58,-27.05],[22.56,1.61,-27.32],[21.4,1.51,-29.08],[21.55,1.55,-28.51]],
    [10,31, [21.58,1.5,-28.02],[21.7,1.49,-28.08],[22.73,1.57,-27.78],[22.73,1.56,-27.78]]
  ],
  [ // Heat exchange. Crane down to the engineers' drafting table.
    [3.55,46, [-20.54,7.75,-16.44],[-23.26,2.89,-21.42],[-27.6,5.52,-32.25],[-26.26,1.43,-26.87]],
    [6.44,34, [-27.26,1.83,-27.06],[-26.99,1.86,-26.97],[-25.5,1.49,-26.07],[-25.59,1.42,-26.08]],
    [8.03,40, [-26.06,2.05,-25.69],[-26.24,1.97,-25.68],[-26.06,.913,-26.06],[-26.25,.914,-26.06]],
    [10,32, [-25.52,1.39,-25.25],[-25.85,1.44,-25.28],[-26.64,1.47,-26.05],[-26.64,1.5,-26.08]]
  ],
  [ // Sabotage. Follow the red stamp to the two witnesses.
    [2.95,34, [-21.16,1.88,29.34],[-21.42,1.71,29.67],[-21.38,1.71,30.54],[-21.38,1.69,30.54]],
    [6.33,39, [-23.31,1.59,28.75],[-24.29,1.61,27.94],[-21.31,1.46,29.71],[-21.48,1.38,28.64]],
    [8.44,31, [-22.09,1.48,28.95],[-21.97,1.57,28.92],[-20.77,1.51,27.83],[-20.77,1.51,27.83]],
    [10,34, [-20.46,1.57,28.22],[-20.63,1.63,28.23],[-21.62,1.56,29.44],[-21.62,1.52,29.44]]
  ],
  [ // Underground. Follow the turning lock, then the two gloved hands.
    [2.7,37, [28.86,1.54,-23.72],[29.38,1.3,-24.08],[30.31,1.34,-24],[30.32,1.26,-24]],
    [5.64,36, [26.39,1.92,-22.8],[26.91,1.75,-23.21],[29.86,1.45,-24.18],[29.97,1.37,-24]],
    [7.72,34, [30.08,1.12,-23.97],[29.95,.87,-24.03],[29.32,.86,-23.99],[29.41,.82,-24]],
    [10,34, [27.01,1.54,-24.18],[27.83,1.84,-24.01],[29.98,1.37,-24],[30.31,1.49,-24]]
  ],
  [ // The public hearing. A quiet look, then the crowd beyond it.
    [3.82,41, [-21.18,5.36,5.21],[-22.55,2.62,3.92],[-24,1.2,-.11],[-24,1.44,-1.26]],
    [6.43,31, [-23.75,1.52,-.9],[-24.26,1.65,-1.18],[-24,1.54,-2.39],[-24,1.55,-2.39]],
    [8.3,36, [-24.96,1.71,-2.99],[-24.67,1.62,-2.92],[-23.07,1.48,-.62],[-23.04,1.46,-.58]],
    [10,41, [-24.34,2.1,-3.88],[-23.93,2.83,-4.32],[-24,1.33,-.04],[-24,1.26,-.22]]
  ],
  [ // A home for two. The reunion, the promise, and a final bird's-eye view.
    [3.38,36, [23.57,1.68,-22.51],[22.77,1.57,-24.62],[23.12,1.32,-26.57],[23.06,1.4,-26.53]],
    [6.46,32, [38.32,1.67,23.54],[38.06,1.68,24.35],[36.37,1.64,24],[36.37,1.61,24]],
    [10,40, [33.73,1.64,24.29],[30.19,3.54,25.78],[36.58,1.42,24],[36.73,1.55,24.25]]
  ],
  [ // The cassette. A tape starts rolling in an earlier winter.
    [2.43,40, [labX+1.56,1.65,3.52],[labX+.26,1.19,2.28],[labX,1.18,.02],[labX,1.03,.05]],
    [4.85,37, [labX-.09,1.21,.673],[labX-.211,1.045,.555],[labX-.173,.687,.293],[labX-.179,.711,.324]],
    [8.18,31, [labX-.68,1.278,.946],[labX+.06,1.193,.714],[labX-.03,1.188,-.154],[labX,1.222,-.188]],
    [10,36, [labX-.415,1.183,.648],[labX-.218,1.12,.526],[labX-.191,.692,.331],[labX-.178,.696,.311]]
  ]
]

function moveCamera(camera,index,t) {
  const list=shots[index]
  const i=list.findIndex(([end])=>t<=end)
  const [end,lens,from,to,look,follow]=list[i]
  const u=phase(t,i?list[i-1][0]:0,end)
  const progress=mix(u,ease(u),.35)
  const fov=Math.min(70,lens*Math.max(1,1.15/camera.aspect))
  if(camera.fov!==fov){camera.fov=fov;camera.updateProjectionMatrix()}
  camera.position.set(...linear(from,to,progress))
  camera.lookAt(...linear(look,follow,progress))
}

function setup(T,scene,camera,index) {
  const root=new T.Group()
  root.name='Кино'
  scene.add(root)
  const state={index,root,camera,fov:camera.fov,update:()=>{}}
  stages.set(scene,state)
  // Set dressing near the lens must not obscure the staged action.
  // Remember the visible objects so skipping a shot never changes a chore.
  state.hidden=scene.children.filter(o=>o.visible && (
    index===0&&o.name==='урна'&&o.position.distanceToSquared(new T.Vector3(-3.2,0,27))<1 ||
    index===6&&o.name==='знак'&&o.position.distanceToSquared(new T.Vector3(-24,0,0))<1 ||
    index===5&&o.name==='портфель'&&o.position.distanceToSquared(new T.Vector3(29,0,-24))<1 ||
    index===2&&o.name==='портфель'&&o.position.distanceToSquared(new T.Vector3(24,0,-29))<1
  ))
  for(const object of state.hidden)object.visible=false
  const disc=document.createElement('canvas')
  disc.width=disc.height=64
  const ink=disc.getContext('2d')
  const fog=ink.createRadialGradient(32,32,0,32,32,32)
  fog.addColorStop(0,'#132539bb');fog.addColorStop(.45,'#13253988');fog.addColorStop(1,'#13253900')
  ink.fillStyle=fog;ink.fillRect(0,0,64,64)
  const contact=new T.InstancedMesh(new T.PlaneGeometry(1.11,.69).rotateX(-E),
    new T.MeshBasicMaterial({transparent:true,map:new T.CanvasTexture(disc),opacity:.69,depthWrite:false}),13)
  contact.frustumCulled=false
  root.add(contact)
  const shadow=new T.Object3D()
  state.shadows=actors=>{
    contact.count=0
    for(const actor of Object.values(actors))if(actor.root.visible){
      shadow.position.copy(actor.root.position)
      shadow.position.y+=.009
      shadow.rotation.y=actor.root.rotation.y
      shadow.updateMatrix()
      contact.setMatrixAt(contact.count++,shadow.matrix)
    }
    contact.instanceMatrix.needsUpdate=true
  }
  function mesh(parent,geometry,material,x,y,z) {
    const object=new T.Mesh(geometry,material)
    object.position.set(x,y,z)
    parent.add(object)
    return object
  }
  function block(parent,x,y,z,w,h,d,c) {
    return mesh(parent,new T.BoxGeometry(w,h,d),new T.MeshLambertMaterial({color:c}),x,y,z)
  }
  function paper(w,h,draw) {
    const c=document.createElement('canvas')
    c.width=768
    c.height=512
    draw(c.getContext('2d'))
    const map=new T.CanvasTexture(c)
    map.colorSpace=T.SRGBColorSpace
    return mesh(root,new T.PlaneGeometry(w,h,1,16),new T.MeshBasicMaterial({map,side:T.DoubleSide}),0,0,0)
  }
  const iron=0x304453, oak=0x835132, copper=0xbe6d35
  if(index===1 || index===7) {
    // A bullfinch reappears at the same post in the epilogue.
    const finch=buildProp(T,'птица')
    root.add(finch)
    const wings=[-1,1].map(side=>{
      const g=new T.BufferGeometry()
      const points=[.04,.16,.07, .31,.20,-.114, .12,.16,-.123]
      for(let i=0;i<9;i+=3)points[i]*=side
      g.setAttribute('position',new T.Float32BufferAttribute(points,3))
      g.computeVertexNormals()
      g.translate(0,-.15,0)
      return mesh(finch,g,new T.MeshLambertMaterial({color:iron,side:T.DoubleSide}),0,.15,0)
    })
    const rings=[0,1].map(()=>mesh(root,new T.RingGeometry(.96,1,32),
      new T.MeshBasicMaterial({color:0xd4edf4,transparent:true,depthWrite:false}),38.82,.04,24.38))
    state.update=t=>{
      const p=phase(t,6.56,10)
      finch.position.set(36.99+p*8,.975+Math.sqrt(p)*1.38+p*1.63+.08*sin(19*p),25.204-p*3.52)
      finch.rotation.y=mix(W,E+.4,between(t,6.04,6.79))
      for(let i=0;i<2;i++){
        const wing=wings[i]
        wing.visible=p>0
        wing.rotation.z=(i*2-1)*sin(32*t)*.86
        const v=(t*.53+i*.5)%1
        rings[i].rotation.x=-E
        rings[i].material.opacity=.56*(1-v)
        rings[i].scale.setScalar(.18+v*.95)
      }
    }
  }
  if(index===2) {
    for(let i=0;i<12;i++) {
      const foot=mesh(root,new T.CircleGeometry(1,8),new T.MeshLambertMaterial({color:0x9baec6}),
        23.79-.199*i+(i%2?.096:-.096),.009,-24.25-.44*i)
      foot.scale.set(.071,.155,1)
      foot.rotation.set(-E,0,-.46+(i%2?.129:-.119))
    }
    const pipe=new T.CatmullRomCurve3([[23.03,-.17,-27.57],[23.03,.25,-27.57],[23.31,.353,-27.57],[24.01,.353,-27.57],
      [24.75,.354,-27.57],[24.97,.27,-27.57],[24.97,-.17,-27.57]].map(v=>new T.Vector3(...v)))
    mesh(root,new T.TubeGeometry(pipe,20,.079,9,false),new T.MeshPhongMaterial({color:copper}),0,0,0)
    for(let x of [23.34,23.42,24.61]) {
      const ring=mesh(root,new T.CylinderGeometry(.105,.105,.055,12),new T.MeshLambertMaterial({color:iron}),x,.353,-27.57)
      ring.rotation.z=E
    }
    const vapour=[]
    for(let i=0;i<6;i++)vapour.push(mesh(root,new T.IcosahedronGeometry(1),
      new T.MeshBasicMaterial({color:0xfcfdff,transparent:true,depthWrite:false}),0,0,0))
    state.update=t=>vapour.forEach((p,i)=>{
      const u=(t*.83+i/6)%1
      p.position.set(23.39+.095*u*sin(10*u),.433+u*.68,-27.57+.07*u)
      p.scale.setScalar(.016+u*.096)
      p.material.opacity=.49*(1-u)**2
    })
  }
  if(index===3) {
    const x=-26.08,z=-26.08
    block(root,x,.873,z,.94,.067,1.39,oak)
    for(let i of [-1,1])for(let j of [-1,1])block(root,x+i*.383,.43,z+j*.61,.058,.86,.058,iron)
    const plan=paper(.882,.66,ctx=>{
      ctx.fillStyle='#1c4761';ctx.fillRect(0,0,768,512)
      ctx.strokeStyle='#33627d';ctx.lineWidth=1
      for(let i=0;i<768;i+=24){
        ctx.beginPath();ctx.moveTo(i,0);ctx.lineTo(i,512);ctx.moveTo(0,i);ctx.lineTo(768,i);ctx.stroke()
      }
      ctx.strokeStyle='#d6eeee';ctx.lineWidth=3;ctx.strokeRect(21,21,726,470)
      ctx.font='bold 30px monospace';ctx.fillStyle='#d6eeee'
      ctx.fillText('ТЕПЛОВАЯ СЕТЬ   /   04',53,73)
      ctx.beginPath();ctx.ellipse(156,261,86,119,-.42,0,2*PI);ctx.stroke()
      ctx.fillText('ОЗЕРО',108,270);ctx.fillText('ЦЕНТР',529,394)
      ctx.strokeRect(468,136,211,203)
      for(let i=0;i<4;i++)ctx.strokeRect(486+i*47,156,34,159)
      for(const [offset,color] of [[0,'#e1a15a'],[24,'#81e2ef']]){
        ctx.strokeStyle=color;ctx.lineWidth=10
        ctx.beginPath();ctx.moveTo(468,236+offset);ctx.lineTo(360+offset,236+offset)
        ctx.lineTo(360+offset,399+offset);ctx.lineTo(197,399+offset);ctx.lineTo(197,357);ctx.stroke()
      }
    })
    plan.position.set(x,.915,z)
    plan.rotation.x=-E
    for(let dz of [-.57,.55])block(root,x,.925,z+dz,.77,.043,.041,iron)
  }
  if(index===4) {
    const notice=paper(.77,.513,ctx=>{
      ctx.fillStyle='#fff2d9';ctx.fillRect(0,0,768,512)
      ctx.fillStyle='#213445';ctx.font='bold 74px serif';ctx.textAlign='center'
      ctx.fillText('СОБРАНИЕ',384,131)
      ctx.fillRect(71,166,627,6)
      for(let i=0;i<6;i++)ctx.fillRect(71,221+i*38,i===5?366:624,6)
      ctx.translate(375,314);ctx.rotate(-.199)
      ctx.fillStyle='#ffe6bf';ctx.fillRect(-290,-64,580,128)
      ctx.lineWidth=12;ctx.strokeStyle=ctx.fillStyle='#ac3728';ctx.strokeRect(-295,-66,590,132)
      ctx.font='bold 86px sans-serif';ctx.fillText('ОТМЕНЕНО',0,31)
    })
    notice.rotation.y=PI
    notice.position.set(-21.388,1.71,30.634)
    for(let dx of [-.32,.32])block(root,-21.388+dx,1.92,30.61,.025,.025,.046,iron)
    const p=notice.geometry.attributes.position
    state.update=t=>{
      for(let i=0;i<p.count;i++){
        const v=(.257-p.getY(i))/.514
        p.setZ(i,.001+.056*v*v*(1+sin(t*5+v*3+p.getX(i)*5)))
      }
      p.needsUpdate=true
    }
  }
  if(index===5) {
    // A short false tunnel on the sealed bunker front. Its leaves part
    // independently of the persistent collision geometry.
    const portal=new T.Group()
    root.add(portal);portal.position.set(30.469,0,-24);portal.rotation.y=W
    block(portal,0,1.33,0,3.08,2.67,.024,0x091824)
    for(let i=0;i<3;i++){
      const w=1.27-.289*i,h=2.42-.374*i
      const col=[0x263743,0x1b2e39,0x142634][i]
      block(portal,0,h,.035-i*.006,w*2,.093,.014,col)
      for(let s of [-1,1])block(portal,s*w,h*.5,.035-i*.006,.095,h,.014,col)
    }
    const doors=[-1,1].map(s=>{
      const panel=new T.Group()
      portal.add(panel)
      block(panel,0,1.304,.085,1.54,2.607,.08,0x627074)
      for(let y of [.195,1.249,2.407])block(panel,0,y,.145,1.49,.109,.061,iron)
      for(let i of [-1,1])block(panel,i*.71,1.308,.145,.044,2.54,.044,iron)
      return panel
    })
    const wheel=new T.Group();doors[0].add(wheel);wheel.position.set(.739,1.25,.23)
    mesh(wheel,new T.TorusGeometry(.218,.026,6,20),new T.MeshPhongMaterial({color:copper}),0,0,0)
    for(let i=0;i<3;i++)block(wheel,0,0,0,.019,.424,.026,copper).rotation.z=i*PI/3
    block(wheel,0,0,0,.09,.09,.115,iron)
    const lamp=mesh(portal,new T.BoxGeometry(.35,.055,.015),new T.MeshBasicMaterial({color:0xcf4231}),0,2.12,.052)
    const spill=new T.PointLight(0x79e1f1,0,3.81)
    spill.position.set(29.98,1.65,-24);root.add(spill)
    state.update=t=>{
      const opening=between(t,2.82,6.02)
      wheel.rotation.z=-PI*1.333*between(t,.45,2.52)
      for(let i=0;i<2;i++)doors[i].position.x=(2*i-1)*(.77+1.36*opening)
      lamp.material.color.set(t<3?0xcf4231:0x8ef6ff)
      spill.intensity=opening*2.42
    }
  }
  if(index===8)state.update=laboratory(T,root,mesh,block)
  return state
}

function blocking(actors,index,t) {
  for(const person of Object.values(actors)) person.root.visible=false
  function pose(id,x,z,yaw,clip='Idle',height=0,speed=1) {
    const person=actors[id]
    if(!person)return
    person.root.visible=true
    person.root.position.set(x,height,z)
    person.root.rotation.y=yaw
    person.play(clip,speed)
  }
  function walk(id,a,b,start,end,finalYaw,clip='Idle',height=0) {
    const u=phase(t,start,end)
    const [x,z]=linear(a,b,u)
    const travel=atan2(b[0]-a[0],b[1]-a[1])
    const turn=atan2(sin(finalYaw-travel),cos(finalYaw-travel))
    const speed=Math.hypot(b[0]-a[0],b[1]-a[1])/(1.344*(end-start))
    const moving=t>=start&&t<end
    pose(id,x,z,travel+turn*between(t,end-.19,end+.43),moving?'Walk':t<start?'Idle':clip,height,moving?speed:1)
  }
  if(index===0){
    walk('aleksei',[-3.53,27.34],[-.64,25.12],.16,2.93,2.251,t>6.1&&t<8.57?'Talk':'Idle')
    walk('maria',[3.11,22.86],[.68,24.03],1.76,3.65,-.846,t<5.64?'Wave':t>8.11?'Talk':'Idle')
    pose('pavel',-3.64,26.14,1.89)
  }else if(index===1) {
    walk('maria',[33.28,24.39],[36.43,24.39],0,3.21,mix(-2.83,-4.82,between(t,5.68,7.03)),t<5.88?'Talk':'Idle',.162)
    walk('aleksei',[31.04,23.61],[36.15,23.61],.24,4.56,mix(.32,E,between(t,6.38,7.48)),'Idle',.162)
  }else if(index===2) {
    walk('aleksei',[22.93,-23.37],[22.73,-27.78],0,3.56,mix(1.29,4.19,between(t,5.57,6.41)),t<5.72?'Study':'Idle')
    walk('sergey',[21.38,-29.19],[21.55,-28.51],5.91,6.9,1.02,t<9.23?'Talk':'Idle')
  }else if(index===3) {
    pose('sveta',-25.35,-26.08,W,t<3.25?'Talk':'Study')
    pose('aleksei',-26.82,-26.08,E,t>2.73&&t<7.96?'Study':'Idle')
  }else if(index===4) {
    walk('aleksei',[-21.79,27.03],[-21.62,29.44],1.29,3.35,mix(.19,2.64,between(t,4.55,5.64)),t>8.24?'Talk':'Idle')
    walk('yuri',[-19.69,25.53],[-20.77,27.83],3.22,5.4,-.49,'Talk')
  }else if(index===5) {
    const together=t>=4.73?'Together':'Idle'
    if(t>2.7)pose('aleksei',29.22,-24.28,E,together)
    if(t>2.7)walk('maria',[27.25,-23.31],[29.115,-23.705],2.95,4.72,E,together)
    walk('sergey',[25.76,-25.32],[27.49,-25.27],2.7,4.64,1.14)
  }else if(index===6) {
    walk('aleksei',[-25.89,-2.97],[-24,-2.39],.4,2.1,0,t>5.8?'Talk':'Idle')
    const crowd=[
      ['maria',.96,-.62],['sergey',-1.38,-.49],['elena',-2.13,.35],
      ['ivan',2.18,.76],['olga',-.76,1.43],['pavel',-1.91,1.95],
      ['nina',1.57,1.95],['sveta',-.22,.66],['yuri',2.41,2.82],
      ['anya',.49,2.52],['boris',-2.54,3.02]
    ]
    for(const [id,x,z] of crowd)pose(id,-24+x,z,atan2(-x,-2.39-z),id==='maria'&&t>6.33&&t<8.4?'Wave':'Idle')
  }else if(index===7) {
    walk('sergey',[21.34,-26.62],[22.61,-26.62],0,1.46,1.47,t>1.92?'Talk':'Idle')
    walk('elena',[24.73,-26.39],[23.49,-26.43],.08,1.5,-1.76)
    pose('aleksei',36.43,23.72,E,'Together',.162)
    pose('maria',36.325,24.295,E,'Together',.162)
  }else if(index===8) {
    const reach=between(t,1.74,2.96)-between(t,9.44,9.91)
    pose('father',labX,-.066+.067*reach,.08*sin(t*1.68),'Sit',0,.78)
  }
}

export function film(T,scene,camera,actors,index,elapsed) {
  let state=stages.get(scene)
  if(!state||state.index!==index) {
    endFilm(scene)
    state=setup(T,scene,camera,index)
    if(index===8)state.restore=Object.values(actors).map(({root})=>({
      root,position:root.position.clone(),yaw:root.rotation.y,visible:root.visible
    }))
  }
  const t=Math.max(0,Math.min(10,elapsed))
  state.update(t)
  blocking(actors,index,t)
  state.shadows(actors)
  moveCamera(camera,index,t)
}

export function endFilm(scene) {
  const stage=stages.get(scene)
  if(!stage)return
  for(const {root,position,yaw,visible} of stage.restore||[]){
    root.position.copy(position)
    root.rotation.y=yaw
    root.visible=visible
  }
  for(const object of stage.hidden)object.visible=true
  scene.remove(stage.root)
  stage.root.traverse(obj=>{
    obj.geometry?.dispose()
    obj.material?.map?.dispose()
    obj.material?.dispose()
    if(obj.isLight||obj.isInstancedMesh)obj.dispose?.()
  })
  stage.camera.fov=stage.fov
  stage.camera.updateProjectionMatrix()
  stages.delete(scene)
}
