import zones from '../data/zones.json' with {type:'json'}
import {villageDoors, villageBounds, lanes} from './villagePlan.js'

// Metric coordinates, +Z faces south. Detail is batched spatially so the street
// furniture and fretwork behind the player do not cost one draw call per board.
export function createVillage(T, scene) {
  const {PI, sin, cos, abs, floor, max} = Math, TAU=PI*2, E=PI/2, W=-E
  let seed=42142
  const rnd=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
  const rand=(a,b)=>a+rnd()*(b-a), pick=a=>a[floor(rnd()*a.length)]
  const boxes=[], trees=[[],[],[],[]], halos=[], chimneys=[], shade=[], lod=[]
  boxes.bounds = villageBounds
  const white=0xffffff, snow=0xf8fbff, ice=0xc6d8f2, dark=0x273342, black=0x181d2a, iron=0x35415a
  const cream=0xffedc5, gold=0xe6ae54, cedar=0x8d513c, beamBrown=0x543735, pine=0x2f605c
  const loader=new T.TextureLoader()
  const texture=name=>{
    const t=loader.load('./textures/taiga-'+name+'.webp')
    t.colorSpace=T.SRGBColorSpace
    t.anisotropy=4
    return t
  }
  const ground = new T.Mesh(new T.PlaneGeometry(128,96),
    new T.MeshLambertMaterial({map:texture('road')}))
  ground.name='Снежные улицы'
  ground.rotation.x=-PI/2
  // Fine crystalline noise gives close-up snow and cobbles a separate grain
  // without a second large, world-sized image on mobile GPUs.
  let grain=19
  const detailNoise=Uint8Array.from({length:256*256},()=>{
    grain=(Math.imul(1664525,grain)+1013904223)>>>0
    return grain>>>24
  })
  const grit=new T.DataTexture(detailNoise,256,256,T.RedFormat)
  grit.wrapS=grit.wrapT=T.RepeatWrapping
  grit.magFilter=T.LinearFilter; grit.minFilter=T.LinearMipMapLinearFilter
  grit.generateMipmaps=true; grit.needsUpdate=true
  // One shared albedo sheet. Mirror each tile at its edges to keep the snow,
  // setts and timber continuous without bleeding into adjacent materials.
  const surfaces = texture('detail')
  const tileShader = `
    uniform sampler2D surfaces;
    vec3 surfaceAt(vec2 tile, vec2 coords) {
      vec2 uv = abs(fract(coords * 0.5) * 2.0 - 1.0);
      return texture2D(surfaces, tile + 0.005 + uv * 0.49).rgb;
    }
  `
  ground.material.onBeforeCompile=shader=>{
    shader.uniforms.grit={value:grit}
    shader.uniforms.surfaces={value:surfaces}
    shader.fragmentShader=tileShader+'uniform sampler2D grit;\n'+shader.fragmentShader.replace(
      '#include <map_fragment>', `#include <map_fragment>
        vec2 meters = (vMapUv - 0.5) * vec2(128.,96.);
        vec2 lane = min(abs(meters), abs(abs(meters) - 24.0));
        lane.x = min(lane.x,abs(meters.x+56.0));
        // Continue the worn cobbles west, keeping the same scale as in town.
        vec2 mirrored = vec2(-24.0 + (meters.x+56.0)*.75,meters.y);
        vec2 old = mix(mirrored,meters,step(-24.,meters.x));
        diffuseColor = vec4(texture2D(map,old/96.0+.5).rgb,1.0);
        float edge = min(min(lane.x,lane.y), length(meters + vec2(24.,0.))-4.0);
        float whiteCover = smoothstep(.36,.77,diffuseColor.b);
        float snowDepth = max(whiteCover * .73,smoothstep(1.86,2.85,edge));
        vec3 granite = surfaceAt(vec2(0.,.5),meters * vec2(.45,.60));
        vec3 frost = surfaceAt(vec2(0.),meters * .4);
        vec3 base = diffuseColor.rgb;
        vec3 street = mix(base, granite * (base * .69 + .94),.82);
        vec3 snowy = base * (.29 + .93 * frost);
        // Snow-packed walking paths bordered in granite around each block.
        float walk = smoothstep(2.1,2.3,edge)*(1.-smoothstep(3.85,4.18,edge));
        vec2 foot = lane.x<lane.y?meters.xy:meters.yx;
        float joints = step(.046,fract(foot.y*1.42))*step(.055,fract(edge*1.36));
        float stripe = step(2.14,edge)*(1.-step(2.32,edge));
        vec3 slab = mix(granite,frost,0.49) * (0.78+0.22*joints);
        diffuseColor.rgb = mix(mix(street,snowy,snowDepth),slab,walk*.81) * (.92+.16*texture2D(grit,vMapUv*36.).r);
        diffuseColor.rgb = mix(diffuseColor.rgb, granite*.55, stripe*.88);
      `)
  }
  ground.position.y=-.008
  ground.receiveShadow=true
  scene.add(ground)
  const border=new T.Mesh(new T.PlaneGeometry(410,410),new T.MeshLambertMaterial({color:ice}))
  border.rotation.x=-E
  border.position.y=-.12
  border.receiveShadow=true
  scene.add(border)

  const night={value:0}
  const material=new T.MeshLambertMaterial({map:texture('atlas'),vertexColors:true})
  material.onBeforeCompile=shader=>{
    shader.uniforms.night=night
    shader.uniforms.surfaces={value:surfaces}
    shader.vertexShader='attribute float lit; varying float glow;\n'+
      shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nglow = lit;')
    shader.fragmentShader=tileShader+'uniform float night; varying float glow;\n'+
      shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
        vec2 atlas = vec2(vMapUv.x,1.0-vMapUv.y)*8.0;
        vec2 board = vec2(atlas.x,1.-atlas.y);
        vec3 timber = surfaceAt(vec2(.5,.5),board*vec2(2.0,1.0));
        vec3 masonry = surfaceAt(vec2(.5,0.),board*vec2(2.,1.5));
        if (atlas.y < 1.0 && atlas.x >= 1.0 && atlas.x < 2.0) {
          diffuseColor.rgb *= .31 + 1.07*timber;
        } else if (atlas.y < 1.0 && atlas.x >= 3.0 && atlas.x < 4.0) {
          diffuseColor.rgb *= .54 + 1.30*masonry;
        }
      `).replace('#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * glow * (.18 + night * 1.55);')
  }
  const newBatch=()=>({p:[],c:[],uv:[],lit:[],index:[]})
  const cells=new Map()
  let x0=0,z0=0,ca=1,sa=0,cell,b
  function at(x=0,z=0,angle=0) {
    x0=x; z0=z; ca=cos(angle); sa=sin(angle)
    const key=[Math.round(x/16),Math.round(z/16)].join()
    if(!cells.has(key))cells.set(key,{base:newBatch(),trim:newBatch()})
    cell=cells.get(key)
    b=cell.base
  }
  const detail=()=>{b=cell.trim},base=()=>{b=cell.base}
  const pos=(x,y,z)=>[x0+ca*x+sa*z,y,z0+ca*z-sa*x]
  const block=(x,z,w,d)=>{
    const [wx,,wz]=pos(x,0,z)
    boxes.push({x:wx,z:wz,w:abs(w*ca)+abs(d*sa),d:abs(d*ca)+abs(w*sa)})
  }
  // Word targets share the landmark's local frame. They stay independent of
  // visual detail meshes so scanning a window still works at low detail.
  const labels=[], hit=new T.Vector3(), districts=Object.entries(zones).filter(([id])=>!['home','tomsk'].includes(id))
  function district(x,z){
    let nearest=Infinity,name
    for(const [id,{center:[a,,b]}] of districts){
      const d=(x-a)**2+(z-b)**2
      if(d<nearest){nearest=d;name=id}
    }
    return name
  }
  function label(word,x,y,z,w,h,d,zone){
    const [wx,,wz]=pos(x,y,z)
    const halfX=(abs(ca*w)+abs(sa*d))*.5, halfZ=(abs(ca*d)+abs(sa*w))*.5
    const bounds=new T.Box3(
      new T.Vector3(wx-halfX,y-h/2,wz-halfZ),new T.Vector3(wx+halfX,y+h/2,wz+halfZ))
    labels.push({word,bounds,zone:zone||district(wx,wz)})
  }
  function scan(ray){
    let distance=72,found=null
    for(const {word,bounds,zone} of labels){
      if(!ray.intersectBox(bounds,hit))continue
      const length=ray.origin.distanceTo(hit)
      if(length>=distance)continue
      distance=length
      found={word,zone,pos:[hit.x,hit.z],distance}
    }
    if(ray.direction.y<0){
      const length=-ray.origin.y/ray.direction.y
      if(length>0&&length<distance){
        const {x,z}=ray.at(length,hit)
        if(x>-64&&x<46&&abs(z)<46){
          const street=(v,list)=>Math.min(...list.map(c=>abs(v-c)))
          const plaza=Math.hypot(x+24,z)<6.6
          const word=plaza?'площадь':street(x,lanes.x)<2.61?'дорога':street(z,lanes.z)<2.52?'улица':'снег'
          return {word,zone:district(x,z),pos:[x,z],distance:length}
        }
      }
    }
    return found
  }
  const ao=(x,z,w,d,alpha=.36)=>shade.push([pos(x,0,z),w,d,alpha,ca,sa])
  const rgb=new T.Color()
  const uv=[[0,0],[1,0],[1,1],[0,1]]
  function face(v,col,tex=0,bright=0,ao=1){
    rgb.set(col)
    const start=b.lit.length
    for(let i=0;i<v.length;i++){
      b.p.push(...pos(...v[i]))
      const k=i<2?ao:1
      b.c.push(rgb.r*k,rgb.g*k,rgb.b*k)
      const u=v.length===3&&i===2?.5:uv[i][0]
      b.uv.push(((tex%8)*256+4+248*u)/2048,1-((tex>>3)*256+252-248*uv[i][1])/2048)
      b.lit.push(bright)
    }
    b.index.push(start,start+1,start+2)
    if(v.length===4)b.index.push(start,start+2,start+3)
  }
  // The first four points are the lower corners, beginning at left front.
  function solid([a,b,c,d,e,f,g,h],color,t=0,boost=0,occlusion=.82) {
    face([a,b,f,e],color,t,boost,occlusion); face([b,c,g,f],color,t,boost,occlusion)
    face([c,d,h,g],color,t,boost,occlusion); face([d,a,e,h],color,t,boost,occlusion)
    face([e,f,g,h],color,t,boost); face([d,c,b,a],color,t,boost)
  }
  function box(x,y,z,w,h,d,col,t=0,boost=0){
    const l=x-w/2,r=x+w/2,u=y+h/2,o=y-h/2,f=z+d/2,k=z-d/2
    solid([[l,o,f],[r,o,f],[r,o,k],[l,o,k],[l,u,f],[r,u,f],[r,u,k],[l,u,k]],col,t,boost)
  }
  function card(x,y,z,w,h,t,col=white,boost=0) {
    const l=x-w/2,r=x+w/2,u=y+h/2,o=y-h/2
    face([[l,o,z],[r,o,z],[r,u,z],[l,u,z]],col,t,boost)
  }
  function bar(a,b,w,color,t=0,d=w){
    const axis=new T.Vector3().fromArray(b).sub(new T.Vector3().fromArray(a)).normalize()
    const u=new T.Vector3().crossVectors(axis,abs(axis.z)<.95?new T.Vector3(0,0,1):new T.Vector3(1,0,0)).normalize()
    const v=new T.Vector3().crossVectors(u,axis)
    const end=(p,s,q)=>p.map((e,i)=>e+u.getComponent(i)*s*w/2+v.getComponent(i)*q*d/2)
    solid([a,b].flatMap(p=>[end(p,-1,1),end(p,1,1),end(p,1,-1),end(p,-1,-1)]),color,t)
  }
  function cone(x,y,z,r,R,h,n,color,tex=0,boost=0,angle=0){
    for(let i=0;i<n;i++){
      const a=angle+i*TAU/n,c=a+TAU/n
      const p=(s,dy,t)=>[x+s*sin(t),y+dy,z+s*cos(t)]
      const v=[p(r,0,a),p(r,0,c),p(R,h,c)]
      if(R>0)v.push(p(R,h,a))
      face(v,color,tex,boost,.84)
      if(R>0)face([p(R,h,a),p(R,h,c),[x,y+h,z]],color,tex,boost)
    }
  }
  function plaque(x,y,z,w,h,t) {
    label(t===16?'городок':(t>=26&&t<=38)?'знак':'вывеска',x,y,z,w+.06,h+.06,.11)
    box(x,y,z,w+.06,h+.06,.065,beamBrown)
    card(x,y,z+.037,w,h,t,white,.16)
    box(x,y+h/2+.052,z,w+.07,.06,.105,snow)
  }
  function glow(x,y,z,size){ halos.push([...pos(x,y,z),size]) }
  function chimney(x,y,z){
    label('труба',x,y-.47,z,.6,2.51,.62)
    label('дым',x+.48,y+2,z,1.3,2.481,.71)
    box(x,y-.52,z,.52,2.46,.56,0xae6952,3)
    box(x,y+.53,z,.64,.19,.68,beamBrown,3)
    box(x,y+.72,z,.72,.10,.76,snow)
    box(x,y+.79,z,.34,.07,.38,dark)
    chimneys.push(pos(x,y+.82,z))
  }
  function roof(y,z,w,d,rise,col=iron,fret=cream){
    const q=w/2,p=d/2,u=rise/q
    for(const s of [-1,1]){
      for(const [i,j,h,c] of [[0,.16,.01,col],[.16,.35,.045,snow]]){
        const l=s===1?0:-q,r=s===1?q:0
        const v=(x,dz,dy)=>[x,y+rise-u*abs(x)+dy,z+dz]
        solid([v(l,p+h,i),v(r,p+h,i),v(r,-p-h,i),v(l,-p-h,i),
          v(l,p+h,j),v(r,p+h,j),v(r,-p-h,j),v(l,-p-h,j)],c,c===snow?4:0)
      }
      bar([0,y+rise+.04,z+p+.04],[s*q,y+.04,z+p+.04],.13,fret)
      box(s*q,y+.05,z,.13,.23,d+.1,fret)
    }
  }
  function windowFrame(x,y,z,trim,t,ornate=true){
    label('окно',x,y,z+.045,1.12,1.56,.184)
    box(x,y,z,.99,1.49,.09,dark)
    card(x,y,z+.052,.96,1.45,t,white,t===5?.94:.12)
    detail()
    for(let s of [-1,1]){
      box(x+s*.525,y-.01,z+.048,.1,1.63,.145,trim)
      if(ornate){
        box(x+s*.45,y-.844,z+.07,.115,.21,.15,trim)
        bar([x,y+1.042,z+.104],[x+s*.57,y+.766,z+.104],.08,trim)
      }
    }
    box(x,y+.774,z+.082,1.24,.12,.18,trim)
    box(x,y-.755,z+.105,1.27,.105,.25,trim)
    box(x,y-.682,z+.112,1.24,.06,.26,ice)
    if(ornate)face([[x-.38,y+.834,z+.07],[x+.38,y+.834,z+.07],[x,y+.987,z+.07]],trim)
    base()
  }
  // A small shared glyph sheet for public signs and enamel street numbers.
  // All sign quads are batched. The lettering stays sharp when approached.
  const boardSheet=document.createElement('canvas')
  boardSheet.width=1024;boardSheet.height=1024
  const lettering=boardSheet.getContext('2d'), boards=newBatch()
  let boardCount=0
  function enamel(text,x,y,z,w,h,color='#194976',ink='#fff4dc'){
    const n=boardCount++,l=n%2*512,t=floor(n/2)*80
    lettering.fillStyle=color
    lettering.fillRect(l,t,512,80)
    lettering.strokeStyle=ink
    lettering.lineWidth=2
    lettering.strokeRect(l+5,t+5,502,70)
    lettering.fillStyle=ink
    lettering.textAlign='center'
    lettering.textBaseline='middle'
    lettering.font='bold 55px sans-serif'
    const scale=Math.min(1.87,6.4*h/w)
    lettering.save()
    lettering.translate(l+256,t+42)
    lettering.scale(scale,1)
    lettering.fillText(text,0,0,469/scale)
    lettering.restore()
    const start=boards.lit.length
    for(let [du,dv] of uv) {
      boards.p.push(...pos(x+w*(du-.5),y+h*(dv-.5),z))
      boards.uv.push((l+2+508*du)/1024,1-(t+2+76*(1-dv))/1024)
      boards.lit.push(.24)
      boards.c.push(1,1,1)
    }
    boards.index.push(start,start+1,start+2,start,start+2,start+3)
    box(x,y,z-.064,w+.06,h+.07,.11,iron)
    box(x,y+h/2+.056,z-.05,w+.13,.066,.163,snow)
    label('вывеска',x,y,z,w,h,.16)
  }
  function house({id,wood,word}){
    const {x,z,a,color,w,d,sign,trim,old,tall}=wood
    at(x,z,a)
    const f=d/2,h=tall?6.1:3.74,rise=tall?1.95:rand(1.83,2.43)
    label(word,0,h*.5,0,w,h,d,sign===18?'park':undefined)
    for(let k=0;k<4;k++){
      const step=w/4
      label('крыша',0,h-.136+(k+.5)*rise/4,0,w+.8-step*k,rise/4+.13,d+.07)
    }
    label('чердак',0,h+.77,f+.063,.9,.927,.144)
    block(0,0,w,d);ao(0,0,w*1.72,d*1.72,.55)
    box(0,.32,0,w+.15,.68,d+.12,0x795d5d,3)
    box(0,h/2+.29,0,w,h-.57,d,color,1)
    box(0,.666,0,w+.15,.1,d+.11,beamBrown)
    for(const s of [-1,1]){
      face([[-s*w/2,h-.04,s*f],[s*w/2,h-.04,s*f],[0,h+rise,s*f]],color,2)
      for(const t of [-1,1])box(s*(w/2-.054),h/2+.22,t*(f-.045),.21,h-.41,.202,old?beamBrown:trim,2)
    }
    roof(h-.22,0,w+.94,d+.77,rise+.25,old?beamBrown:dark,trim)
    box(0,h-.06,f+.01,w+.12,.16,.16,trim)
    box(0,h+.77,f+.024,.89,.92,.12,trim)
    card(0,h+.77,f+.09,.75,.79,old?7:6)
    chimney(w*.265,h+rise-.37,-1.35)
    const n=w>8?4:3,door=-w/2+w/(2*n)
    label('дверь',door,1.52,f+.075,1.32,2.44,.184)
    label('крыльцо',door,.23,f+.614,1.921,.47,1.164)
    const glass=()=>old?7:pick([5,5,6])
    for(let i=0;i<n;i++){
      const p=-w/2+w/n*(i+.5)
      if(i>0)windowFrame(p,1.83,f+.044,trim,old&&i===1?5:glass())
      if(tall)windowFrame(p,4.44,f+.044,trim,glass(),false)
    }
    box(door,1.52,f+.075,1.37,2.44,.12,trim)
    card(door,1.48,f+.142,1.15,2.31,8)
    const porch=old?.627:1
    for(let s=0;s<3;s++)box(door,.08+s*.13,f+(.65-s*.18)*porch,1.91-s*.08,.18,(1.05-s*.27)*porch,old?beamBrown:cedar,1)
    box(door,2.84,f+.44,1.83,.14,.89,beamBrown)
    box(door,2.93,f+.44,1.88,.10,.95,snow)
    for(let s of [-1,1])bar([door+s*.72,2.32,f+.14],[door+s*.72,2.81,f+.74],.1,trim)
    if(typeof sign==='number' && sign)plaque(.54,3.185,f+.158,sign===19?2.51:3.49,.577,sign)
    if(typeof sign==='string' && sign.length>1){
      const paint={clinic:'#943235',bakery:'#8c3a24',farm:'#30635b',cafeVillage:'#195958',pharmacy:'#286e52',school:'#773448'}
      enamel(sign,.47,3.136,f+.164,Math.min(4.12,sign.length*.328+.663),.618,paint[id])
      if(id==='clinic'||id==='pharmacy'){
        const color=id==='clinic'?0xc73439:0x008551
        box(0,h+.79,f+.24,.803,.803,.085,white,0,.42)
        box(0,h+.79,f+.29,.568,.187,.035,color,0,.57)
        box(0,h+.79,f+.29,.187,.568,.035,color,0,.57)
      }
      if(['bakery','cafeVillage'].includes(id)){
        // Striped shades over the counters. Leave a clear view of the lettering.
        const red=id==='bakery'?0xb94942:0x266663
        for(let i=0;i<11;i++){
          const u=1+(i-5)*.445,c=i%2?cream:red
          face([[u-.224,2.414,f+.86],[u+.224,2.414,f+.86],[u+.224,2.896,f+.03],[u-.224,2.896,f+.03]],c)
          box(u,2.312,f+.865,.447,.226,.066,c)
        }
      }
    }else if(!old)enamel(id==='home'?'ЛЕСНАЯ 7':String(sign),door+1.054,2.21,f+.163,id==='home'?.74:.41,.29)
    // Enamel and brass hardware, a lit porch and carved gable trim.
    detail()
    box(door+.354,1.415,f+.192,.084,.251,.056,gold)
    box(door+.303,1.451,f+.238,.194,.058,.062,gold)
    box(door,2.729,f+.624,.258,.098,.19,0xffcf82,0,1.2)
    glow(door,2.689,f+.702,.624)
    for(const side of [-1,1])for(let j=1;j<6;j++){
      const xx=side*w/12*j
      const yy=h+rise-(rise+.25)*abs(xx)/(w/2+.47)-.26
      const v=.12+.135*(j%2)
      face([[xx-.134,yy,f+.208],[xx,yy-v,f+.208],[xx+.134,yy,f+.208]],trim)
    }
    base()
    for(let s of [-1,1]){
      at(x+ca*s*w/2,z-sa*s*w/2,a+s*E)
      for(let q of [-.214,.214]){
        windowFrame(d*q,1.83,.05,trim,glass(),false)
        if(tall)windowFrame(d*q,4.44,.05,trim,glass(),false)
      }
      at(x,z,a)
    }
    at(x-sa*d/2,z-ca*d/2,a+PI)
    for(let q of [-.25,.25])windowFrame(w*q,1.83,.04,trim,glass(),false)
    at(x,z,a)
    detail()
    if(old){
      // Short front steps leave the storyteller's approach clear.
      for(let s of [-1,1]){
        for(let t of [.134,.784])box(door+s*.896,.412,f+t,.088,.832,.082,trim)
        bar([door+s*.896,.827,f+.809],[door+s*.896,1.081,f+.059],.106,trim)
        bar([door+s*.896,.901,f+.809],[door+s*.896,1.155,f+.059],.055,snow)
      }
      for(let j=0;j<23;j++){
        const px=w*(.447-j*.0379),q=.23+.147*cos(j*.52)+.098*sin(j*3.7)
        cone(px,h-.054-q,f+.102,.009,.047,q,5,ice)
      }
      const px=w/3
      bar([px-.582,1.522,f+.153],[px+.581,1.733,f+.153],.13,beamBrown,1,.056)
      bar([px-.592,2.282,f+.164],[px+.568,2.053,f+.164],.092,cedar,1,.052)
      for(let s of [-1,1]){
        bar([px+s*.658,1.042,f+.086],[px+s*.679,2.552,f+.095],.118,0x746262)
      }
      label('доска',px,1.637,f+.165,1.134,.168,.163)
    }
    for(let i=0;i<8;i++) {
      const px=pick([-1,1])*(w/2+.43),j=rand(-f,f)
      const length=rand(.23,.62)
      cone(px,h-.19-length,j,.005,.055,length,4,ice)
    }
    base()
  }
  // Cream and green PAZ-style rural route bus with split glass and folding door.
  function bus(){
    const x=-7,z=28.8,mint=0x4c8880,paint=0xffdf9d
    at(x,z,E)
    label('автобус',0,1.76,0,2.47,2.568,8.107)
    label('дверь',1.343,1.57,3.28,.148,2.312,1.195)
    label('номер',1.283,1.067,1.632,.09,.37,.39)
    block(0,0,2.68,8.36);ao(0,0,5.5,12,.77)
    box(0,.53,0,2.2,.31,7.7,black)
    box(0,.963,0,2.5,.89,8.08,mint)
    box(0,1.63,0,2.5,.54,8.08,paint)
    box(0,2.26,0,2.44,1.14,7.94,paint)
    box(0,2.89,0,2.54,.19,8.1,paint)
    box(0,2.99,0,2.37,.165,7.97,snow)
    box(0,3.08,-.74,1.74,.113,1.29,snow)
    for(const s of [-1,1]){
      at(x,z,s===1?E:W)
      label('маршрут',0,2.755,4.076,1.414,.239,.116)
      box(0,.47,4.067,2.62,.218,.21,dark)
      for(const t of [-1,1]){
        card(t*.565,2.184,3.977,1.095,1.011,10)
        box(t*.941,.906,4.068,.395,.375,.082,black)
        box(t*.941,.914,4.118,.268,.247,.05,s===1?cream:0xb2322e,0,s===1?.745:.15)
        box(t*.921,1.49,4.065,.233,.113,.08,0xf59d30,0,.5)
        if(s===1){
          bar([t*.19,1.718,4.027],[t*.625,2.078,4.027],.027,black)
          bar([t*.484,1.876,4.027],[t*.769,2.31,4.027],.021,black)
          box(t*1.298,2.534,3.69,.479,.048,.041,black)
          box(t*1.491,2.388,3.69,.164,.33,.08,dark)
        }
      }
      card(0,.986,4.055,.948,.487,11)
      card(0,2.755,3.986,1.414,.229,24)
      box(0,1.375,4.063,2.487,.047,.067,cream)
      at(x,z,E+s*E)
      label('окно',0,2.228,1.244,7.743,.983,.047)
      for(let i=0;i<7;i++){
        const p=1.105*(i-3)
        if(s===1&&i===0)continue
        card(p,2.238,1.228,1.035,.949,10)
        box(p,2.452,1.234,1.038,.031,.038,black)
      }
      box(0,1.37,1.254,8.057,.068,.06,cream)
      box(0,.627,1.253,8.078,.045,.034,iron)
      for(let px of [-2.41,2.41]){
        for(let [z,r,c] of [[1.302,.508,black],[1.319,.344,dark],[1.351,.268,0x929194],[1.387,.107,iron]]){
          const pt=j=>[px+sin(j*TAU/16)*r,.519+cos(j*TAU/16)*r,z]
          for(let j=0;j<16;j++){
            face([pt(j+1),pt(j),[px,.519,z]],c)
            if(c===black)face([pt(j),pt(j+1),[...pt(j+1).slice(0,2),z-.267],[...pt(j).slice(0,2),z-.267]],c)
          }
        }
      }
      if(s===1){
        box(-3.28,1.57,1.262,1.195,2.312,.092,dark)
        for(let t of [-1,1]){
          box(-3.28+t*.274,1.59,1.329,.513,2.21,.081,paint)
          card(-3.28+t*.274,2.168,1.375,.402,.91,10)
          card(-3.28+t*.274,1.121,1.375,.402,.81,10)
        }
        box(-3.28,.428,1.371,1.134,.082,.228,iron)
        card(-1.632,1.069,1.264,.379,.357,31)
      }
    }
    at(6.1,28.98,PI)
    label('остановка',0,1.23,-.937,4.348,2.48,.174)
    label('остановка',0,2.71,0,4.733,.595,2.659)
    label('расписание',-1.174,1.64,-.806,.765,.91,.129)
    label('скамья',0,.647,-.466,3.79,.627,.619)
    for(let s of [-1,1])label('остановка',s*2.11,1.13,0,.15,2.48,1.923)
    block(0,-.57,4.29,.821);ao(0,0,6.5,3.6)
    for(let side of [-1,1])block(side*2.11,.12,.158,1.78)
    box(0,1.22,-.941,4.27,2.53,.113,cedar,2)
    for(let s of [-1,1]){
      box(s*2.11,1.1,0,.109,2.24,1.881,cedar,2)
      for(let t of [-1,1]) {
        box(s*2.13,1.268,t*.946,.16,2.537,.174,0x386781)
        bar([s*2.13,1.922,t*.946],[s*1.56,2.423,t*.946],.135,0x6597a8)
      }
      box(s*1.233,.253,-.444,.12,.509,.4,beamBrown)
    }
    box(0,.488,-.411,3.79,.132,.55,cedar,1)
    box(0,.936,-.735,3.79,.54,.086,cedar,1)
    roof(2.439,0,4.739,2.602,.632,iron,0x71a5b2)
    plaque(0,2.881,1.377,2.413,.455,16)
    box(-1.174,1.64,-.851,.765,.91,.129,cream)
    card(-1.174,1.916,-.783,.659,.178,25)
    for(let j=0;j<7;j++)box(-1.174,1.789-.085*j,-.777,.58,.022,.016,dark)
  }
  const clockHands=new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshBasicMaterial({color:0x201c25}),8)
  clockHands.name='Стрелки часов'
  clockHands.frustumCulled=false
  scene.add(clockHands)
  const hand=new T.Object3D()
  let shown=-1
  function showTime(minutes){
    minutes=floor(minutes)
    if(shown===minutes)return
    shown=minutes
    for(let j=0;j<8;j++){
      const yaw=floor(j*.5)*E, a=minutes*TAU/(j%2?60:720), length=j%2?.996:.682
      const depth=2.357+j%2*.029, tip=length*.423*sin(a)
      hand.position.set(sin(yaw)*depth+cos(yaw)*tip,9.188+length*.423*cos(a),-35+cos(yaw)*depth-sin(yaw)*tip)
      hand.rotation.set(0,yaw,-a,'YXZ')
      hand.scale.set(j%2?.047:.078,length,.02)
      hand.updateMatrix()
      clockHands.setMatrixAt(j,hand.matrix)
    }
    clockHands.instanceMatrix.needsUpdate=true
  }
  function tower(){
    const z=-35,ochre=0xd39958
    at(0,z)
    label('башня',0,5.689,0,5.14,11.378,5.14)
    label('башня',0,14.896,0,3.201,6.973,3.201)
    block(0,0,5.14,5.14);ao(0,0,10,10)
    box(0,3.084,0,5.14,6.24,5.14,ochre,3)
    box(0,8.834,0,4.356,5.368,4.356,0xb86549,3)
    for(const [y,w] of [[.443,5.535],[5.635,5.44],[6.12,5.816],[7.418,4.66],[11.003,4.705],[11.419,5.225]]){
      box(0,y,0,w,.28,w,cream)
      box(0,y+.178,0,w+.083,.115,w+.083,snow)
    }
    for(let s=0;s<4;s++){
      at(0,z,E*s)
      label('часы',0,9.188,2.589,2.989,2.989,.158)
      if(s===0)label('дверь',0,1.257,2.653,1.767,2.513,.261)
      for(let t of [-1,1]){
        box(t*2.308,3.084,2.528,.423,5.86,.332,cream)
        box(t*1.885,8.789,2.144,.305,4.836,.241,cream)
        windowFrame(t*1.041,4.156,2.585,cream,5,false)
      }
      box(0,9.188,2.218,2.968,2.968,.194,cream)
      card(0,9.188,2.321,2.861,2.861,9,white,.76)
      if(s===0){
        box(0,1.257,2.604,1.767,2.513,.259,cream)
        card(0,1.182,2.742,1.517,2.372,8)
      } else windowFrame(0,1.68,2.594,cream,5,false)
    }
    at(0,z)
    cone(0,11.56,0,3.42,1.64,1.764,4,pine,0,0,PI/4)
    cone(0,11.57,0,3.45,2.89,.61,4,snow,4,0,PI/4)
    cone(0,13.27,0,1.714,1.647,.272,8,cream)
    cone(0,13.51,0,1.506,1.433,1.405,8,iron)
    for(let j=0;j<8;j++)box(sin(j*PI/4)*1.44,14.222,cos(j*PI/4)*1.44,.177,1.46,.177,cream)
    for(const [y,r,q,h,c] of [[14.93,1.822,1.424,.478,snow],[15.41,1.333,1.866,.848,pine],[16.26,1.866,1.662,.66,0x467673],[16.92,1.662,.582,1.14,0x548780],[18.06,.582,.057,1.177,gold],[19.22,.283,.283,.369,gold]])cone(0,y,0,r,q,h,12,c)
    box(0,20.07,0,.085,1.327,.085,gold)
    box(0,20.219,0,.855,.082,.085,gold)
  }
  function park(){
    at(-6.94,6.91,PI/8)
    label('парк',0,1.77,0,4.042,3.463,4.04)
    ao(0,0,8,8)
    cone(0,-.07,0,2.96,2.872,.061,8,beamBrown)
    cone(0,-.021,0,2.812,2.73,.036,8,cedar)
    for(let j=0;j<8;j++){
      const p=(i,y)=>[2.452*sin(i*PI/4),y,2.452*cos(i*PI/4)]
      const [x,,z]=p(j,0)
      box(x,1.74,z,.138,2.778,.138,cedar,2)
      block(x,z,.14,.14)
      if(j%2!==1){
        const [u,,v]=p(j+.5,0)
        block(u*.93,v*.93,.97,.97)
        for(let y of [.53,1.26])bar(p(j,y),p(j+1,y),.103,cedar)
        for(let t of [0,.5]){
          bar(p(j+t,.59),p(j+t+.5,1.22),.063,gold)
          bar(p(j+t+.5,.59),p(j+t,1.22),.063,gold)
        }
      }
      bar(p(j,3.061),p(j+1,3.061),.163,gold)
      bar(p(j,2.631),p(j+.268,3.061),.112,cedar)
      bar(p(j,2.631),p(j-.268,3.061),.112,cedar)
      bar(p(j,3.17),[0,4.78,0],.088,cream)
    }
    cone(0,3.13,0,3.101,.069,1.617,8,pine)
    cone(0,3.153,0,3.151,2.483,.39,8,snow)
    cone(0,4.71,0,.158,.061,.306,8,gold)
    box(0,2.844,0,.358,.467,.358,cream,0,1)
    glow(0,2.8,0,2.49)
    at(7.3,5.68,.0)
    label('колодец',0,.523,0,2.061,1.057,1.887)
    label('колодец',0,2.772,0,2.591,.727,2.235)
    label('колодец',0,1.777,0,2.347,.257,.242)
    for(let s of [-1,1])label('колодец',s*.92,1.485,0,.197,2.967,.211)
    block(0,0,2.112,1.847);ao(0,0,3.585,3.451)
    box(0,.471,0,1.973,.977,1.677,cedar,1)
    box(0,.936,0,2.02,.116,1.861,beamBrown)
    box(0,1.025,0,1.715,.031,1.463,black)
    for(let s of [-1,1]){
      box(s*.92,1.485,0,.197,2.967,.211,beamBrown,2)
      box(0,1.027,s*.841,2.046,.116,.139,snow)
    }
    box(.041,1.777,0,2.347,.259,.251,cedar)
    for(let j=0;j<8;j++)box(-.244+j*.077,1.777,0,.043,.29,.285,0xcd9954)
    bar([.12,1.757,0],[.12,1.231,0],.035,cream)
    cone(.12,1.053,0,.137,.17,.242,10,0x6a8f9e)
    cone(.12,1.282,0,.177,.183,.039,10,0xa3bdc5)
    for(let s of [-1,1])bar([.12+s*.161,1.299,0],[.12,1.469,0],.013,dark)
    label('ведро',.12,1.21,0,.37,.347,.375)
    label('верёвка',0,1.777,0,.519,.307,.332)
    bar([1.158,1.757,0],[1.158,1.46,0],.058,iron)
    box(1.311,1.469,0,.328,.069,.064,beamBrown)
    roof(2.386,0,2.591,2.235,.618,beamBrown,cedar)
  }
  function garden(){
    at(16.162,-34.341)
    block(0,0,3.434,3.78)
    label('теплица',0,1.095,0,3.52,2.197,3.902)
    ao(0,0,5.731,5.979)
    box(0,.298,0,3.445,.613,3.875,beamBrown,1)
    box(0,1.161,0,3.331,1.278,3.741,0xbad2d6,10)
    for(let s of [-1,1]){
      for(let j=-2;j<=2;j++){
        box(j*.844,1.188,s*1.89,.064,1.306,.067,0x8d958e)
        box(s*1.698,1.188,j*.951,.064,1.306,.067,0x8d958e)
        bar([0,2.497,j*.963],[s*1.702,1.78,j*.963],.067,iron)
      }
      box(0,1.767,s*1.901,3.471,.113,.112,pine)
      box(s*1.712,1.767,0,.113,.111,3.748,pine)
    }
    roof(1.771,0,3.622,3.977,.68,0x496878,pine)
    box(0,1.051,1.917,.997,2.06,.091,0x576c6e)
    card(0,1.322,1.97,.867,1.399,10)
    label('дверь',0,1.051,1.94,1,2.06,.104)
    at(12.716,-28.47)
    for(let j of [-1,1]){
      box(0,.159,j*.478,2.925,.309,.735,cedar,2)
      box(0,.336,j*.478,2.85,.072,.674,snow,4)
      label('грядка',0,.303,j*.478,2.929,.631,.744)
      for(let k=-3;k<=3;k++){
        const x=k*.393,z=j*.478+.141*cos(k*4)
        const h=.62+.097*sin(k*4)
        bar([x,.372,z],[x+.071,h,z],.027,beamBrown)
        for(let sign of [-1,1])bar([x+.04,h-.106,z],[x+sign*.117,h+.105,z],.015,0x835a30)
      }
    }
    block(0,0,2.921,1.716)
    at(19.951,-31.34)
    label('сад',0,.622,0,1.85,1.179,1.731)
    label('калитка',-.95,.544,1.945,.912,1.054,.338)
    box(-1.601,.699,2.014,.181,1.368,.224,beamBrown)
    for(let j=0;j<5;j++)box(-1.405+j*.184,.549,2.048-j*.069,.135,1.082,.081,cedar)
    bar([-1.46,.829,2.038],[-.62,.829,1.739],.081,beamBrown)
    bar([-1.46,.236,2.038],[-.62,.236,1.739],.081,beamBrown)
    // Stacked cut logs sit along the east wall, under the snow line.
    at(28.779,-33.677,E)
    block(0,0,2.971,1.052)
    label('дрова',0,.639,0,2.991,1.273,1.127)
    for(let j=0;j<4;j++){
      for(let k=0;k<9-j;k++){
        const x=.312*(k-(8-j)/2),y=.151+j*.273
        box(x,y,0,.303,.275,.93,0x643f33,1)
        for(let i=0;i<8;i++){
          const v=n=>[x+.141*sin(n*PI/4),y+.14*cos(n*PI/4),.477]
          face([v(i+1),v(i),[x,y,.477]],j%2?0xce9761:0xbd8058)
        }
      }
    }
    box(0,1.136,0,1.945,.114,1.041,snow)
  }
  function stall(x,z,a,t){
    at(x,z,a)
    label('рынок',0,2.63,0,4.687,.63,2.951)
    label('прилавок',0,.522,.649,4.115,1.045,.829)
    block(0,0,4.482,2.533);ao(0,0,7.04,4.52)
    for(const s of [-1,1])for(const r of [-1,1])box(s*2.086,1.307,r*1.104,.138,2.65,.132,cedar)
    box(0,.495,.637,4.114,1,.771,cedar,2)
    box(0,1.033,.637,4.236,.114,.881,beamBrown)
    box(0,2.63,0,4.679,.486,2.924,white,t)
    box(0,2.911,0,4.76,.125,2.962,snow)
    for(let j=-3;j<4;j++)box(j*.65,2.362,1.407,.638,.203,.104,white,t)
    for(let j=-1;j<2;j++){
      box(j*1.318,1.194,.652,1.243,.22,.732,white,45)
      const fruit=pick([0xc6422e,0xbac45c,0xedaa33])
      label('яблоко',j*1.318,1.361,.651,1.221,.283,.711)
      detail()
      for(let a=-2;a<=2;a++)for(let b of [-1,1]){
        cone(j*1.318+a*.211,1.305,.651+b*.147,.096,.055,rand(.099,.212),5,fruit)
      }
      base()
    }
    if(t===40)plaque(0,2.705,1.49,1.977,.46,20)
    box(-1.532,.377,-.257,1,.718,.992,white,45)
    box(1.52,.399,-.456,.729,.808,.733,white,45)
  }
  function industry(){
    // The glass and steel process hall, heat exchangers and the crane.
    at(-24,-35)
    label('центр',0,2.716,0,16,5.429,9.414)
    label('охлаждение',0,3.948,4.725,15.29,1.317,.073)
    label('вход',0,1.544,4.89,2.231,3.129,.38)
    label('труба',-6.276,3.012,5.361,1.289,6.034,.41)
    block(0,0,16,9.4);ao(0,0,24,17)
    box(0,2.694,0,16,5.408,9.4,0xc9d4e3,15)
    box(0,.452,0,16.202,.911,9.55,iron)
    box(0,5.412,0,16.481,.359,9.73,dark)
    box(0,5.646,0,16.561,.199,9.79,snow)
    for(let j=-3;j<=3;j++){
      const x=j*2.18
      card(x,3.948,4.717,2.187,1.317,13,white,.838)
      if(j!==0){
        label('сервер',x,1.93,4.732,1.878,1.99,.147)
        box(x,1.93,4.719,1.873,1.99,.132,iron)
        card(x,1.933,4.79,1.726,1.849,44,white,.59)
      }
      box(x+1.098,2.855,4.798,.171,4.953,.172,iron)
    }
    box(0,1.544,4.869,2.232,3.122,.331,iron)
    card(0,1.408,5.043,1.969,2.747,10)
    plaque(0,3.496,5.067,4.687,.549,22)
    for(let x of [-4.73,2.57,4.04,5.51]){
      label('вентилятор',x,6.26,1.38,1.439,1.392,2.58)
      box(x,6.259,1.382,1.433,1.382,2.564,0x95a5b8,15)
      card(x,6.259,2.673,1.262,1.26,12)
      box(x,6.964,1.382,1.451,.132,2.596,snow)
    }
    for(let j=0;j<3;j++){
      const x=-6.712+j*.44
      box(x,3.012,5.361,.385,6.02,.385,0xbac5cc)
      box(x,6.06,3.542,.387,.413,4.044,0xbac5cc)
      for(let y of [.611,3.431,5.51])box(x,y,5.363,.418,.141,.412,iron)
    }
    for(let x of [-7.732,7.732]){
      box(x,5.017,4.978,.487,.218,.222,cream,0,1.8)
      glow(x,5.018,5.073,2.839)
    }
    at(-32.86,-36.623)
    label('кран',0,7.211,0,1.17,14.422,.238)
    label('кран',1.782,14.998,0,17.948,1.043,.812)
    let yellow=0xe9a947
    for(let s of [-1,1]){
      box(s*.534,7.211,0,.141,14.422,.198,yellow)
      box(1.782,14.607,s*.352,17.933,.175,.139,yellow)
    }
    for(let j=0;j<13;j++)bar([j%2?.531:-.531,j*1.109,0],[j%2?-.531:.531,(j+1)*1.109,0],.097,yellow)
    box(1.782,15.495,0,17.943,.132,.135,yellow)
    for(let j=0;j<18;j++)bar([j-7.188,j%2?15.435:14.637,0],[j-6.188,j%2?14.637:15.435,0],.09,yellow)
    box(-6.585,14.892,0,1.234,1.211,1.53,iron)
    box(0,16.941,0,.376,3.043,.39,yellow)
    bar([0,18.441,0],[9.771,15.571,0],.057,dark)
    bar([0,18.441,0],[-6.14,15.571,0],.057,dark)
    box(0,18.553,0,.217,.256,.22,0xff5e3a,0,1.1)
    box(7.67,12.132,.04,.04,4.911,.041,dark)
    box(7.67,9.529,.04,.408,.392,.413,yellow)
    at(34.31,-24,W)
    label('бункер',0,1.822,0,7.271,3.669,6.705)
    label('ворота',0,1.413,3.455,3.222,2.848,.601)
    block(0,0,7.117,6.619);ao(0,0,13,11)
    box(0,1.691,0,7.11,3.38,6.62,0x727780,3)
    box(0,3.37,0,7.437,.427,6.826,0x4a5365)
    box(0,3.671,0,7.481,.183,6.987,snow,4)
    box(0,1.413,3.356,3.23,2.84,.55,iron)
    box(0,1.273,3.657,2.973,2.548,.137,0x697276,15)
    card(0,1.819,3.747,1.237,.443,23)
    for(let s of [-1,1]){
      box(s*1.513,2.952,3.576,.217,.271,.215,0xf39143,0,1)
      box(s*.329,1.321,3.756,.391,.075,.116,dark)
      card(s*2.479,1.967,3.319,1.051,.601,11)
    }
    at(-24,34.46,PI)
    label('мастерская',0,2.299,0,11.331,4.586,7.19)
    block(0,0,11.392,7.024);ao(0,0,19,14)
    box(0,2.121,0,11.393,4.27,7.027,0xb69568,3)
    box(0,.376,0,11.493,.746,7.127,0x826c63,3)
    roof(4.115,0,12.179,7.684,1.924,pine)
    for(let s of [-1,1]){
      box(s*2.612,1.662,3.583,4.005,3.371,.218,pine,15)
      card(s*2.612,2.712,3.699,3.683,.695,10)
      for(let j of [1,2,3])box(s*(.613+j),2.712,3.713,.071,.696,.062,iron)
    }
    plaque(0,3.807,3.773,3.756,.691,21)
    chimney(-2.17,5.995,-2)
    for(let j=0;j<3;j++){
      box(5.34,.466,4.561+j*1.121,1,.97,1,white,45)
      label('ящик',5.34,.466,4.561+j*1.121,1,.97,1)
      block(5.34,4.561+j*1.121,1,1)
    }
  }
  function water(){
    at()
    const lakeMaterial=new T.MeshPhongMaterial({color:0x548aa1,shininess:54,specular:0xbbe7ff})
    const waves={value:0}
    lakeMaterial.onBeforeCompile=shader=>{
      shader.uniforms.waves=waves
      shader.vertexShader='varying vec2 ripples;\n'+shader.vertexShader.replace(
        '#include <begin_vertex>', '#include <begin_vertex>\nripples=position.xy;')
      shader.fragmentShader='uniform float waves; varying vec2 ripples;\n'+shader.fragmentShader.replace(
        '#include <color_fragment>', `
        #include <color_fragment>
        float t=waves*.51;
        vec2 p=ripples;
        float phase=sin(16.*p.x+19.*p.y+t)+sin(11.*p.x-7.*p.y-t);
        float ripple=sin(24.*p.y+45.*p.x+t*1.79+phase)+sin(97.*p.x+33.*p.y-t*1.5+phase*.67);
        float wave=sin(244.*p.x+12.*p.y+t+phase+ripple)*sin(173.*p.x-26.*p.y-t*.78+ripple);
        vec3 deep=mix(vec3(.05,.177,.235),diffuseColor.rgb,smoothstep(.2,.836,length(p)));
        diffuseColor.rgb=deep+.011*phase+.032*wave+vec3(.249,.317,.343)*smoothstep(.801,1.,wave+.137*ripple);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.49,.68,.81),smoothstep(.964,1.,length(p)+wave*.016));`)
    }
    const lake=new T.Mesh(new T.CircleGeometry(1,42),lakeMaterial)
    lake.rotation.x=-E
    lake.position.set(46,.017,24);lake.scale.set(15.44,13.47,1)
    lake.receiveShadow=true
    lake.name='Озеро'
    scene.add(lake)
    label('пристань',33.57,.099,24,7.655,.174,2.373,'lake')
    for(let j=0;j<12;j++){
      const z=(j-5.5)*2.24,width=30.88*Math.sqrt(1-(z/13.47)**2)
      label('озеро',46,.01,24+z,width,.023,2.244,'lake')
    }
    block(40.34,19.024,18.73,7.754)
    block(40.34,28.976,18.73,7.754)
    block(40.348,24,6.082,2.642)
    block(42.04,24,16.341,24.681)
    for(let j=0;j<240;j++){
      const a=rnd()*TAU,d=Math.sqrt(rnd())*.977
      const x=46+sin(a)*d*15.37,z=24+cos(a)*d*13.47
      const w=rand(.094,1.92),h=rand(.015,.072)
      face([[x,.025,z],[x+w,.025,z],[x+w-.147,.025,z-h],[x-.147,.025,z-h]],pick([0x99cbe1,0x6eabca,0x5f9cbb]),0,.091)
    }
    for(let j=0;j<65;j++){
      let a=rnd()*TAU
      const x=46+sin(a)*15.427,z=24+cos(a)*13.489
      if(x>38 || abs(z-24)<2.31)continue
      const y=rand(.127,.534)
      label('камень',x,y*.5,z,.966,y,.974,'lake')
      cone(x,0,z,rand(.345,1.499),.302,y,7,0x788594)
      cone(x,y,z,.364,.061,.175,7,snow)
      for(let k=0;k<3;k++){
        let p=x+rand(-.667,.667),q=z+rand(-.496,.496)
        bar([p,0,q],[p+.149,rand(.647,1.337),q],.036,0xc19b64)
      }
    }
    for(let j=0;j<17;j++)box(29.97+j*.45,.091,24,.428,.141,2.351,0x986749,1)
    for(let s of [-1,1])for(let j=0;j<4;j++){
      const x=30.033+2.319*j
      cone(x,0,24+s*1.204,.113,.104,.889,7,beamBrown)
      cone(x,.881,24+s*1.204,.128,.104,.094,7,snow)
      if(j!==3)bar([x,.765,24+s*1.204],[x+2.317,.765,24+s*1.204],.104,cedar)
    }
    at(35.271,20.663,-.213)
    label('лодка',0,.291,0,1.472,.572,3.874,'lake')
    for(let s of [-1,1]){
      const x=s*.644
      bar([x,.329,-1.234],[x,.329,1.329],.213,cedar,1,.441)
      bar([x,.329,1.329],[0,.476,2.074],.182,cedar,1,.395)
      bar([x,.552,-1.234],[x,.552,1.329],.064,cream)
      bar([x,.552,1.329],[0,.666,2.074],.072,cream)
    }
    box(0,.326,-1.227,1.266,.434,.119,beamBrown)
    box(0,.117,0,1.162,.125,2.581,beamBrown,1)
    for(let j of [-1,0,1])box(0,.418,j*.86,1.173,.083,.313,cedar)
    bar([-.511,.514,1.238],[.479,.611,-.918],.046,cream)
    bar([-.429,.523,1.098],[-.579,.514,1.433],.155,cedar,1,.043)
    at()
    bar([35.88,.469,20.492],[35.299,.373,22.13],.028,0xdab976)
    bar([35.299,.373,22.13],[34.661,.721,22.798],.028,0xdab976)
    return waves
  }
  function streetlamp(x,z){
    at(x,z)
    block(0,0,.315,.315)
    label('фонарь',0,1.578,0,.351,3.163,.351)
    label('свет',0,3.612,0,.655,.963,.653)
    ao(0,0,1.53,1.53)
    cone(0,0,0,.243,.171,.526,8,dark)
    cone(0,.45,0,.106,.066,2.638,7,black)
    for(let y of [.51,.719,2.897,3.046])cone(0,y,0,.123,.124,.074,7,iron)
    cone(0,3.095,0,.104,.226,.191,6,dark)
    cone(0,3.283,0,.207,.31,.547,6,0xffd491,0,1.168)
    for(let j=0;j<6;j++){
      const a=j*PI/3
      bar([.21*sin(a),3.276,.21*cos(a)],[.318*sin(a),3.84,.318*cos(a)],.037,dark)
    }
    cone(0,3.834,0,.406,.108,.265,6,dark)
    cone(0,3.938,0,.353,.089,.181,6,snow)
    box(0,4.15,0,.089,.231,.089,iron)
    glow(0,3.567,0,2.47)
  }
  function fence(x,z,w,a=0){
    at(x,z,a)
    label('забор',0,.531,0,w,1.085,.222)
    const n=Math.ceil(w/.358)
    block(0,0,w,.155)
    for(let j=0;j<=n;j++){
      const x=w*(j/n-.5),h=rand(.949,1.158)
      const color=pick([0x956d55,0x865d4f,0x835741,0x734634])
      box(x,h*.49,0,.264,h,.092,color)
      box(x,h+.025,0,.284,.086,.12,snow)
    }
    for(let y of [.26,.757])box(0,y,-.084,w,.106,.1,beamBrown)
  }
  function wires(){
    at()
    const row=[-36,-20,-4,9.15,20.32,35.83],x=4.384
    for(const z of row){
      block(x,z,.228,.228)
      label('электричество',x,3.789,z,.264,7.613,.271)
      box(x,3.789,z,.212,7.602,.228,cedar,2)
      box(x,7.027,z,2.08,.159,.184,cedar)
      for(let s of [-1,1]){
        const px=x+s*.867
        box(px,7.215,z,.118,.324,.131,iron)
        box(px,7.381,z,.21,.11,.212,ice)
        if(z===row[0])continue
        const span=z-row[row.indexOf(z)-1]
        const p=t=>[px,7.314-2.61*t*(1-t),z-span*t]
        label('провод',px,7.014,z-span/2,.125,.774,span)
        for(let k=0;k<8;k++)bar(p(k/8),p((k+1)/8),.026,dark)
      }
    }
  }
  function signs(x,z,a,t,u){
    at(x,z,a)
    box(0,1.201,0,.105,2.416,.107,cedar)
    plaque(0,2.191,.068,1.854,.395,t)
    plaque(0,1.714,.068,1.854,.395,u)
    ao(0,0,1,1)
  }
  function villageDetails(){
    // The marked entrance on one of the two workshop bays shares the exact position of the seal in the sabotage sequence.
    at(-24,34.46,PI)
    label('дверь',-2.612,1.55,3.74,4.12,3.21,.18)
    enamel('ВХОД',-2.612,2.035,3.79,1.313,.37,'#195958')
    // Crosswalks leave sightlines through each junction.
    for(const [x,z,a] of [[-56,-3.15,0],[-56,3.15,0],[-51.6,0,E],
      [-24,-4.37,0],[-24,4.45,0],[-19.55,0,E],[0,19.31,0],
      [0,-4.63,0],[4.21,0,E],[-4.21,0,E],[24,4.21,0],[24,-19.68,0],
      [-38.1,24,E],[-38.1,-24,E],[-24,19.92,0],[24,19.85,0]]){
      at(x,z,a)
      for(let k=-3;k<=3;k++){
        const dx=.515*k
        face([[dx-.142,.001,.715],[dx+.142,.001,.715],[dx+.142,.001,-.715],[dx-.142,.001,-.715]],
          k%2 ? 0xffe7b6 : 0xe4e6eb,4,0,.852)
      }
    }
    // A clear walk connects each stoop to the sidewalk. The walking strip
    // includes the approach marker, without a mailbox or furniture on it.
    for(const site of villageDoors){
      const {at:[x,,z],street:[sx,sz],yaw}=site
      const len=Math.hypot(x-sx,z-sz)-3.57
      at(x,z,yaw)
      const p=site.wood?1.07:.14,n=Math.ceil((len-p)/.71)
      for(let j=0;j<n;j++){
        const l=p+j*(len-p)/n, end=p+(j+1)*(len-p)/n-.019
        face([[-.953,.001,end],[.953,.001,end],[.953,.001,l],[-.953,.001,l]],0xababaa,15,0,.79)
      }
      if(site.wood)block(0,.473,1.874,1.054)
      // Painted low picket fences flank the front gardens.
      if(site.kind==='house'||site.id==='home'){
        const {x,z,a,d,w}=site.wood
        const v=d*.5+2.298
        at(x+sin(a)*v+cos(a)*1.853,z+cos(a)*v-sin(a)*1.853,a)
        fence(x0,z0,w-2.442,a)
      }
    }
    // New street-name posts are set back from the cleared lanes.
    for(const [x,z,a,title] of [[-52.31,4.478,E,'ул. КЕДРОВАЯ'],[-27.86,-4.38,0,'ул. МИРА'],[19.267,4.7,PI,'ул. ЛЕСНАЯ'],[-52.18,-20.493,0,'ул. ЛУГОВАЯ']]){
      at(x,z,a)
      block(0,0,.141,.141)
      box(0,1.207,0,.102,2.422,.102,iron)
      enamel(title,0,2.34,.14,1.92,.373)
    }
    // Small glass cold frames behind the school.
    for(let i=0;i<2;i++){
      at(-36.29,15.11+i*1.762)
      block(0,0,5.054,1.236)
      box(0,.285,0,5.054,.579,1.236,cedar,2)
      for(let j=-2;j<=2;j++){
        box(j,.6,0,.951,.074,1.193,ice,10)
        box(j+.492,.635,0,.064,.116,1.32,cream)
      }
      label('грядка',0,.366,0,5.06,.697,1.246)
    }
    // A public hockey rink with low wooden boards, a wide gap by the road,
    // two red goals and regulation-inspired line markings.
    at(-43,32)
    label('лёд',0,.021,0,20.57,.058,7.01)
    face([[-10.25,.005,3.5],[10.25,.005,3.5],[10.25,.005,-3.5],[-10.25,.005,-3.5]],0xb4d5e0,4)
    for(let x of [-2.84,0,2.84])box(x,.008,0,.083,.008,7,x?0x5080b5:0xa9534f)
    for(const x of [-6.88,0,6.88]){
      for(let j=0;j<30;j++){
        const point=(k,r)=>[x+r*sin(k*TAU/30),.014,r*cos(k*TAU/30)]
        face([point(j,1.54),point(j+1,1.54),point(j+1,1.494),point(j,1.494)],x?0xa9534f:0x5080b5)
      }
    }
    for(const side of [-1,1]){
      const x=side*10.23
      box(x,.462,0,.111,.925,7.11,0xc2dded,1)
      box(x,.947,0,.134,.081,7.119,0xba4933)
      block(x,0,.111,7.11)
      const gx=side*8.62
      block(gx,0,.86,1.892)
      for(const j of [-1,1])box(gx-side*.366,.527,j*.9,.081,1.064,.081,0xcb4037)
      box(gx-side*.366,1.041,0,.081,.081,1.88,0xcb4037)
      for(let j=-7;j<8;j++)bar([gx+side*.365,.037,j*.119],[gx-side*.366,1.038,j*.119],.016,cream)
      for(let j=1;j<7;j++)box(gx+.365*side-side*.122*j,.036+j*.168,0,.016,.016,1.786,cream)
      box(gx+side*.365,.036,0,.064,.07,1.818,0xcb4037)
      label('ворота',gx,.53,0,.843,1.068,1.893)
    }
    for(const [x,z,w] of [[0,3.5,20.45],[-5.975,-3.5,8.5],[5.975,-3.5,8.5]]){
      block(x,z,w,.11)
      box(x,.46,z,w,.92,.11,0xe4e3da,1)
      box(x,.945,z,w,.077,.139,0xba4933)
      for(let i=0;i<Math.floor(w);i+=2)box(x+i-w/2+.69,.39,z,.065,.783,.143,cream)
    }
    at(-39.45,28.49,PI)
    enamel('КАТОК',0,.486,.128,2.172,.569)
    // Bunting and warm lamps above the western commercial street and rink.
    for(const [x,z,length] of [[-46.45,3.17,6.34],[-35.33,3.17,6.34],[-51.77,27.73,7.91]]){
      at(x,z)
      const point=u=>[0,4.137-.53*sin(u*PI),-u*length]
      for(let i=0;i<17;i++){
        const a=point(i/17),c=point((i+1)/17),[,,zz]=a
        bar(a,c,.019,iron)
        if(i%2){
          cone(0,a[1]-.159,zz,.052,.04,.126,5,0xffd692,0,1.55)
          glow(0,a[1]-.107,zz,.54)
        }else if(i){
          const v=[0,a[1]-.328,zz-.19]
          const color=[0xb43632,0x2a7161,0xdb9925][i%3]
          face([a,c,v],color)
          face([v,c,a],color)
        }
      }
    }
  }
  bus()
  tower()
  park()
  industry()
  garden()
  const waves=water()
  stall(-29.91,7.08,PI,40)
  stall(-17.72,7.08,PI,41)
  for(const door of villageDoors)if(door.wood)house(door)
  villageDetails()
  for(const [x,z,w,a] of [
    [13.4,19.95,9],[18.42,12.34,10,E],[18.06,-11.92,12,E],
    [29.42,-18.13,5.34,E],[29.71,11.31,3.6,E],[-17.38,14.5,8,E],
    [-10.65,19.94,10],[29.2,-31.48,3.214,E],[18.659,-33.625,5.592,E],
    [-41.38,-12,12.61,E],[-41.38,12,12.61,E],[-51.73,-12,13,E],[-51.73,12,13,E],
    [-30.38,-11.81,14.119,E],[-36,18.763,7.52],[-30.29,15.491,5.369,E]
  ])fence(x,z,w,a)
  for(const [x,z] of [[-4.28,14.246],[4.26,17.831],[-3.85,4.915],[3.96,4.79],
    [-4.31,-4.819],[4.301,-4.718],[-4.414,-18.21],[4.183,-18.21],
    [-16.98,-4.081],[-28.675,4.534],[17.828,4.392],[28.8,-5.263],
    [-17.541,19.87],[18.842,19.71],[28.512,28.201],[-18.844,-19.521],
    [-46.45,-3.17],[-35.33,-3.17],[-29.05,-5.12],[-46.45,3.17],[-35.33,3.17],
    [-51.782,19.82],[-51.77,27.73],[-32.452,20.01],[-46.554,-20.287],[-37.287,-20.284]
  ])streetlamp(x,z)
  wires()
  signs(-3.684,10.334,.251,32,26)
  signs(3.992,-10.306,-.217,38,28)
  signs(-20.146,4.711,.233,36,29)
  signs(20.639,19.337,-.361,28,26)
  // Drifts flank the cleared streets. A small base radius avoids floating props.
  function drift(x,z,r,h){
    at(x,z)
    const n=7
    for(let j=0;j<n;j++){
      let point=(i,k,y)=>[r*k*sin(i*TAU/n),y,r*.59*k*cos(i*TAU/n)]
      face([point(j,1,-.02),point(j+1,1,-.02),point(j+1,.502,h*.806),point(j,.502,h*.806)],snow,4,0,.777)
      face([point(j,.502,h*.806),point(j+1,.502,h*.806),point(0,0,h)],snow,4)
    }
  }
  function tree(x,z,h,i=0,far=false){
    if(((x-46)/16.6)**2+((z-24)/14.45)**2<1)return
    trees[i].push({x,z,h,turn:rnd()*TAU,far})
    if(far)return
    at(x,z)
    label((['ель','сосна','берёза','дерево'])[i],0,h*.428,0,h*.126,h*.856,h*.126)
    label(i===3?'ягода':i===2?'ветка':'хвоя',0,h*.643,0,h*.31,h*.446,h*.31)
    ao(0,0,h*.66,h*.6,.34)
    drift(x,z,rand(.482,1.151),rand(.133,.49))
    if(i>=2){
      cone(0,.071,0,.158,.071,h*.41,7,i===2?white:beamBrown,i===2?43:2)
    }
    block(0,0,.31,.31)
  }
  function reserved(x,z,pad){
    if((x>29&&z>10) || (x<-29&&x>-57&&z>27))return true
    if(abs(x+24)<6&&abs(z)<5 || abs(z-24)<5&&abs(x)<7)return true
    if(abs(x+24)<7&&z<-21 || x>16&&z<-19)return true
    if(abs(x+24)<5&&z>20||x>22&&z>18)return true
    if(lanes.x.some(v=>abs(x-v)<4.18)||lanes.z.some(v=>abs(z-v)<4.18))return true
    return villageDoors.some(({at:[a,,c],street:[u,v]})=>
      x>Math.min(a,u)-pad&&x<Math.max(a,u)+pad&&z>Math.min(c,v)-pad&&z<Math.max(c,v)+pad)
  }
  function plant(x,z,h,i){
    if(reserved(x,z,1.81)||boxes.some(a=>abs(x-a.x)<a.w/2+.713&&abs(z-a.z)<a.d/2+.713))return
    tree(x,z,h,i)
  }
  for(let v of [[-6.98,19.633,8.334,1],[7.341,19.148,9.6,2],[9.533,29.75,11,0],
    [-5.689,11.23,7.278,3],[-5.199,-12.137,7.77,2],[5.402,-11.126,9.448,2],
    [13.421,4.866,7.668,1],[-12.655,4.991,7.634,3],[-18.544,17.089,7.066,2],
    [16.673,16.643,8.552,2],[19.094,28.515,8.974,0],[17.093,-17.485,11.658,1],
    [-4.685,-29.629,8.349,0],[-29.391,-18.671,6.972,2],[-34,16,7.8,2],[-39,14,6.5,3]])plant(...v)
  for(let i=0;i<240;i++)plant(rand(-60,42),rand(-42,42),rand(4.8,11.7),pick([0,1,2,0,3]))
  for(let i=0;i<485;i++){
    const q=rnd()*TAU,r=rand(44,82)/max(abs(cos(q)),abs(sin(q)))
    let x=r*cos(q),z=r*sin(q)
    if(x<0 && abs(z)<45)x-=21
    tree(x,z,rand(7.2,18.612),pick([0,1,1,0,2]),true)
  }
  for(const lane of lanes.x)for(let side of [-1,1])for(let i=0;i<16;i++){
    const x=lane+side*rand(4.127,4.56),z=rand(-38,38)
    if(!reserved(x,z,1.91))drift(x,z,rand(.412,.844),rand(.081,.314))
  }

  function forest(){
    const map=texture('trees')
    map.anisotropy=1
    const time={value:0}
    const mat=new T.MeshLambertMaterial({map,alphaTest:.46,side:T.DoubleSide})
    mat.onBeforeCompile=shader=>{
      shader.uniforms.breeze=time
      shader.vertexShader='uniform float breeze;\n'+shader.vertexShader.replace(
        '#include <begin_vertex>', '#include <begin_vertex>\ntransformed.x+=.013*uv.y*uv.y*sin(breeze*1.2+instanceMatrix[3].x);')
    }
    // Forest beyond the walking boundary only needs a single inward-facing
    // plane per tree. Nearby trees use three crossed planes and cast shadows.
    for(let k=0;k<4;k++)for(const far of [false,true]){
      const group=trees[k].filter(tree=>tree.far===far)
      if(!group.length)continue
      const cards=far?1:3
      const g=new T.PlaneGeometry(.5,1,1,far?1:2)
      g.translate(0,.499,0)
      const {uv}=g.attributes
      for(let j=0;j<uv.count;j++)uv.setX(j,(k+.009+.982*uv.getX(j))/4)
      const m=new T.InstancedMesh(g,mat,group.length*cards)
      m.name=['Ели','Сосны','Берёзы','Рябины'][k]
      const prop=new T.Object3D()
      let index=0
      for(let {x,z,h,turn} of group){
        for(let s=0;s<cards;s++){
          prop.position.set(x,0,z)
          prop.rotation.y=far?Math.atan2(-x,-z):turn+s*PI/3
          prop.scale.set(h*rand(.91,1.116),h*rand(.937,1.004),h)
          prop.updateMatrix()
          m.setMatrixAt(index++,prop.matrix)
        }
      }
      m.castShadow=!far
      m.renderOrder=far?2:1
      scene.add(m)
    }
    return time
  }
  const wind=forest()
  // Mountain triangles face inwards, with silver highlights along the ridges.
  at()
  const ring=[]
  for(let j=0;j<97;j++){
    const a=j*TAU/96
    const r=rand(100,116),h=rand(15,24)+6*sin(a*5)+4*sin(a*11)
    const p=(d,y)=>[d*sin(a),y,d*cos(a)]
    ring.push([p(r*.7,-1),p(r*.867,h*rand(.48,.821)),p(r,h)])
  }
  ring[96]=ring[0]
  for(let j=0;j<96;j++){
    const [a,b,c]=ring[j],[d,e,f]=ring[j+1]
    face([d,a,b,e],pick([0x58728e,0x6b839d,0x7692ae]))
    face([e,b,c,f],pick([0x93a7bb,0xc4d8e7,0x9eb9ce]))
  }
  function mesh(batch,title,trim,mat=material){
    if(!batch.p.length)return
    const g=new T.BufferGeometry()
    for(const [key,data,size] of [['position',batch.p,3],['color',batch.c,3],['uv',batch.uv,2],['lit',batch.lit,1]]){
      g.setAttribute(key,new T.Float32BufferAttribute(data,size))
    }
    g.setIndex(batch.index)
    g.computeVertexNormals()
    g.computeBoundingSphere()
    const m=new T.Mesh(g,mat)
    m.name=title
    m.castShadow=!trim
    m.receiveShadow=true
    m.matrixAutoUpdate=false
    scene.add(m)
    if(trim)lod.push(m)
  }
  for(let [key,{base,trim}] of cells){
    mesh(base,'Улица '+key,false)
    mesh(trim,'Резьба '+key,true)
  }
  const boardMap=new T.CanvasTexture(boardSheet)
  boardMap.colorSpace=T.SRGBColorSpace
  boardMap.anisotropy=4
  mesh(boards,'Адреса',false,new T.MeshLambertMaterial({map:boardMap,emissiveMap:boardMap,emissive:0x797979}))
  cells.clear()
  // Ground contact and ambient glows remain visible with mobile shadows off.
  function radial(kind) {
    const c=document.createElement('canvas')
    c.width=c.height=64
    const ctx=c.getContext('2d')
    const grad=ctx.createRadialGradient(32,32,0,32,32,32)
    const stops=kind==='glow'?[[0,1],[.15,.67],[.34,.25],[.65,.07],[1,0]]:
      kind==='shade'?[[0,1],[.46,.72],[.79,.145],[1,0]]:[[0,.88],[.47,.64],[.76,.29],[1,0]]
    for(let [j,s] of stops)grad.addColorStop(j,'rgba(255,255,255,'+s+')')
    ctx.fillStyle=grad;ctx.fillRect(0,0,64,64)
    return new T.CanvasTexture(c)
  }
  const soft=radial('shade')
  const dummy=new T.Object3D()
  function patches(data,map,color,strength,add=false){
    const g=new T.PlaneGeometry(1,1)
    g.rotateX(-E)
    const m=new T.InstancedMesh(g,new T.MeshBasicMaterial({
      color,transparent:true,opacity:strength,map,depthWrite:false,
      blending:add?T.AdditiveBlending:T.NormalBlending
    }),data.length)
    m.frustumCulled=false
    m.renderOrder=-3
    m.name=add?'Лужицы света':'Тени на снегу'
    data.forEach(([[x,,z],w,d,k,ca,sa],i)=>{
      dummy.position.set(x,.003,z)
      dummy.rotation.y=Math.atan2(sa,ca)
      dummy.scale.set(w,1,d)
      dummy.updateMatrix()
      m.setMatrixAt(i,dummy.matrix)
    })
    scene.add(m)
    return m
  }
  patches(shade,soft,0x2b3657,.405)
  // Ankle joints drive the dark contact patch in each stride. The larger
  // diffuse silhouette persists while either boot lifts off the snow.
  const contact=new T.InstancedMesh(new T.PlaneGeometry(1,1).rotateX(-E),
    new T.MeshBasicMaterial({map:soft,color:0x17192d,transparent:true,opacity:.51,
      depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}),48)
  contact.name='Тени под ногами'
  contact.frustumCulled=false
  contact.instanceMatrix.setUsage(T.DynamicDrawUsage)
  contact.count=0
  contact.renderOrder=-1
  scene.add(contact)
  const joints=new WeakMap(),pFoot=new T.Vector3()
  function footprints(actors,camera){
    let n=0
    for(const {root} of Object.values(actors)){
      if(!root.visible||n+3>contact.instanceMatrix.count)continue
      const {x,y,z}=root.position,a=root.rotation.y
      if(camera&&root.position.distanceToSquared(camera.position)>1225)continue
      const ground=x>29.74&&x<37.41&&abs(z-24)<1.19?.162:0
      const h=max(y,ground)+.007
      dummy.rotation.set(0,a,0)
      dummy.position.set(x,h,z)
      dummy.scale.set(.891,1,.739)
      dummy.updateMatrix()
      contact.setMatrixAt(n++,dummy.matrix)
      if(!joints.has(root))joints.set(root,['L','R'].map(s=>root.getObjectByName('Foot'+s)))
      for(let joint of joints.get(root)){
        if(!joint)continue
        joint.getWorldPosition(pFoot)
        const size=max(.23,1-max(0,pFoot.y-y-.15)*4.4)
        dummy.position.set(pFoot.x+sin(a)*.047,h,pFoot.z+cos(a)*.047)
        dummy.scale.set(.321*size,1,.456*size)
        dummy.updateMatrix()
        contact.setMatrixAt(n++,dummy.matrix)
      }
    }
    contact.count=n
    contact.instanceMatrix.needsUpdate=true
  }
  const glowMap=radial('glow')
  const pools=patches(halos.map(([x,y,z])=>[[x,0,z],y*2.3,y*2.3,1,1,0]),soft,0xffb263,.25,true)
  function billboards(points,map,color,add=false){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(points.flatMap(p=>p.slice(0,3)),3))
    const m=new T.Points(g,new T.PointsMaterial({
      color,map,size:add?2.62:1.121,sizeAttenuation:true,depthWrite:false,transparent:true,
      opacity:add?.41:.209,blending:add?T.AdditiveBlending:T.NormalBlending
    }))
    m.name=add?'Свет фонарей':'Печной дым'
    m.renderOrder=1
    m.frustumCulled=false
    scene.add(m)
    return m
  }
  const lights=billboards(halos,glowMap,0xffb55d,true)
  const smoke=billboards(chimneys.flatMap(p=>Array(8).fill(p)),radial('smoke'),0xf4e7dd)
  const ash=smoke.geometry.attributes.position
  // Weathered slush recedes at each restoration milestone. Snowdrops and
  // winter berries start to show even while the paths stay covered in snow.
  const recovery=[]
  for(const [id,{center:[x,,z]}] of districts){
    const points=[]
    for(let i=0;i<12;i++){
      const a=rand(0,TAU),r=rand(2.923,4.821)
      points.push([[x+sin(a)*r,0,z+cos(a)*r],rand(1.58,3.84),rand(1.392,2.85),1,1,0])
    }
    const stains=patches(points,soft,0x674833,.224)
    const buds=new T.InstancedMesh(new T.OctahedronGeometry(.067),new T.MeshLambertMaterial(),96)
    buds.name='Первоцветы '+id
    for(let i=0;i<96;i++){
      const [[x,,z]]=points[(i>>3)%12]
      dummy.position.set(x+rand(-.33,.33),.058,z+rand(-.28,.28))
      dummy.rotation.set(rand(-.329,.329),rand(0,TAU),rand(-.287,.287))
      dummy.scale.set(.659,rand(1.58,2.887),.619)
      if(i%3===0){
        dummy.position.y=.203
        dummy.scale.set(.886,.953,.884)
      }
      dummy.updateMatrix()
      buds.setMatrixAt(i,dummy.matrix)
      buds.setColorAt(i,new T.Color(i%3===0?pick([0xffb747,0xff7252,0xfff7cf]):0x64905e))
    }
    buds.frustumCulled=false
    buds.count=0
    scene.add(buds)
    recovery.push({id,stains,buds})
  }
  function update(seconds,night01,cleanliness,camera,timeMinutes=495,actors){
    showTime(timeMinutes)
    if(actors)footprints(actors,camera)
    night.value=night01
    wind.value=seconds
    pools.material.opacity=.009+.383*night01
    lights.material.opacity=.137+.746*night01
    waves.value=seconds
    if(camera)for(let mesh of lod){
      const {center,radius}=mesh.geometry.boundingSphere
      mesh.visible=camera.position.distanceToSquared(center)<(radius+21)**2
    }
    for(let {id,stains,buds} of recovery){
      const k=Math.min(4,max(0,floor((cleanliness?.[id]||0)/25)))
      stains.material.opacity=.205-k*.05125
      stains.visible=k<4
      buds.count=k*24
      buds.visible=k>0
    }
    chimneys.forEach(([x,y,z],i)=>{
      for(let j=0;j<8;j++){
        const u=(seconds*.166+j/8+i*.231)%1
        ash.setXYZ(i*8+j,x+(1.408+sin(seconds*.721+i+u*3.5)*.367)*u,
          y+.072+u*3.406,z+u*.38*cos(i+u*5.366+seconds*.62))
      }
    })
    ash.needsUpdate=true
  }
  update(0,0,{})
  return {boxes,update,scan}
}
