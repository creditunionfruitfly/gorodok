import { cityDoors } from './cityPlan.js'

const sites = Object.fromEntries(cityDoors.map(d => [d.id,d]))

// A compressed walk through Tomsk. The Epiphany Cathedral, university and
// restored wooden townhouses share a pedestrian square by the Tom River.
// All geometry, hit volumes and public stops are in the district's local frame.
export function createTomsk(T,scene){
  const stops={archive:sites.archive.pos,market:sites.cityMarket.pos,bus:[-3,18],university:sites.university.pos,cafe:sites.cafe.pos}
  const {PI, sin, cos, abs, floor, max} = Math, TAU=PI*2, E=PI/2, W=-E
  let seed=63621
  const rnd=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
  const rand=(a,b)=>a+rnd()*(b-a), pick=a=>a[floor(rnd()*a.length)]
  const boxes=[], trees=[[],[],[],[]], halos=[], shade=[]
  const white=0xffffff, snow=0xf8fbff, ice=0xc6d8f2, dark=0x273342, black=0x181d2a, iron=0x35415a
  const cream=0xffedc5, gold=0xe6ae54, cedar=0x8d513c, beamBrown=0x543735, pine=0x2f605c
  const loader=new T.TextureLoader()
  const texture=name=>{
    const t=loader.load('./textures/taiga-'+name+'.webp')
    t.colorSpace=T.SRGBColorSpace
    t.anisotropy=4
    return t
  }
  const surfaces=texture('detail')
  const ground=new T.Mesh(new T.PlaneGeometry(115,192),new T.MeshLambertMaterial({map:surfaces}))
  ground.rotation.x=-E
  ground.position.set(27.5,-.008,0)
  ground.receiveShadow=true
  ground.name='Площадь Ленина'
  scene.add(ground)
  const tileShader=`
    uniform sampler2D surfaces;
    vec3 surfaceAt(vec2 tile,vec2 coords) {
      return texture2D(surfaces,tile+.005+abs(fract(coords*.5)*2.-1.)*.49).rgb;
    }
  `
  ground.material.onBeforeCompile=shader=>{
    shader.uniforms.surfaces={value:surfaces}
    shader.fragmentShader=tileShader+shader.fragmentShader.replace('#include <map_fragment>',`
      vec2 p=(vMapUv-.5)*vec2(115.,192.)+vec2(27.5,0.);
      vec3 stone=surfaceAt(vec2(0.,.5),p*vec2(.37,.48));
      vec3 frost=surfaceAt(vec2(0.),p*.36);
      // Mirror the plane's vertical UV axis when comparing it with street Z.
      vec2 q=vec2(p.x,-p.y)+frost.r*.65;
      float crossing=min(abs(q.x-2.),abs(q.y));
      float d=length(q-vec2(2.,2.));
      float lane=min(abs(q.x+5.)-2.1,abs(q.x+8.)-1.1);
      float slush=sin(q.x*1.6+sin(q.y*2.3))*.42+sin(q.y*1.8+q.x)*.23;
      float pavement=min(min(abs(q.x+27.3)-1.3,lane),crossing-2.4);
      float district=min(min(abs(q.x-12.)-2.,abs(q.x+12.)-1.8),pavement);
      float crossStreet=min(abs(q.y-28.72),abs(q.y+24.07));
      district=min(district,crossStreet-1.837);
      float entry=100.;
      ${cityDoors.map(d=>{
        const side=Math.abs(Math.sin(d.yaw))>.5,center=side?d.pos[1]:d.pos[0]
        const end=side?d.street[0]:d.street[1]
        const start=side?d.at[0]:d.at[2], axis=side?'q.x':'q.y', cross=side?'q.y':'q.x'
        return `entry=min(entry,max(abs(${cross}-(${center.toFixed(3)}))-1.52,abs(${axis}-(${((start+end)/2).toFixed(3)}))-${(abs(start-end)/2+1).toFixed(3)}));`
      }).join('\n')}
      district=min(entry,district);
      float arc=min(abs(d-9.),abs(d-10.1));
      float whiten=smoothstep(.13,1.42,min(d-10.8,district)+slush);
      whiten=max(whiten,.76*smoothstep(.1,.4,slush)*smoothstep(3.,4.,abs(p.x)-.75)*smoothstep(3.,5.,abs(p.y)));
      whiten*=smoothstep(-1.1,.53,entry);
      vec3 rgb=stone*mix(vec3(1.44,1.26,1.14),vec3(.8,.88,1.05),smoothstep(.09,.18,arc));
      if(lane<0.)rgb=mix(rgb,rgb*.55+vec3(.06,.059,.066),.91);
      if(d<8.7)rgb*=vec3(1.47,1.22,1.04);
      diffuseColor.rgb=mix(rgb*.89+frost*.12,.13+.97*frost,whiten);
    `)
  }
  const night={value:0}
  const clock={value:0}
  const atlas=loader.load('./textures/tomsk-facades.webp')
  atlas.colorSpace=T.SRGBColorSpace
  atlas.anisotropy=4
  const material=new T.MeshLambertMaterial({map:atlas,vertexColors:true,alphaTest:.45})
  material.onBeforeCompile=shader=>{
    shader.uniforms.night=night
    shader.uniforms.cityTime=clock
    shader.uniforms.surfaces={value:surfaces}
    shader.vertexShader='attribute float lit; varying float glow; uniform float cityTime;\n'+
      shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
        glow = lit;
        if(lit<0.){
          float progress=-lit;
          transformed.x+=.108*progress*sin(4.4*cityTime-5.3*progress);
          transformed.y+=.074*progress*sin(3.2*cityTime-3.3*progress);
          glow=.14;
        }
        if (lit>4.5) {
          float phase=mod(cityTime,21.);
          bool onSignal=(lit<5.5?phase<9.5:lit<6.5?phase>18.6:phase>=9.5&&phase<=18.6);
          glow=onSignal?1.55:0.;
          vColor.xyz*=onSignal?vec3(1.):vec3(.078);
        }`)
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
  let x0=0,z0=0,ca=1,sa=0,b
  function at(x=0,z=0,angle=0) {
    x0=x; z0=z; ca=cos(angle); sa=sin(angle)
    const key=[Math.round(x/16),Math.round(z/16)].join()
    if(!cells.has(key))cells.set(key,newBatch())
    b=cells.get(key)
  }
  const pos=(x,y,z)=>[x0+ca*x+sa*z,y,z0+ca*z-sa*x]
  const block=(x,z,w,d)=>{
    const [wx,,wz]=pos(x,0,z)
    boxes.push({x:wx,z:wz,w:abs(w*ca)+abs(d*sa),d:abs(d*ca)+abs(w*sa)})
  }
  const labels=[], hit=new T.Vector3()
  function label(word,x,y,z,w,h,d){
    const [wx,,wz]=pos(x,y,z)
    const halfX=(abs(ca*w)+abs(sa*d))*.5, halfZ=(abs(ca*d)+abs(sa*w))*.5
    const bounds=new T.Box3(
      new T.Vector3(wx-halfX,y-h/2,wz-halfZ),new T.Vector3(wx+halfX,y+h/2,wz+halfZ))
    labels.push({word,bounds,zone:'tomsk'})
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
    for(const bounds of birdBoxes){
      if(!flock.visible||!ray.intersectBox(bounds,hit))continue
      const length=ray.origin.distanceTo(hit)
      if(length>=distance)continue
      distance=length
      found={word:'птица',zone:'tomsk',pos:[hit.x,hit.z],distance}
    }
    if(ray.direction.y<0){
      const length=-ray.origin.y/ray.direction.y
      if(length>0&&length<distance){
        const {x,z}=ray.at(length,hit)
        if(abs(x)<46&&abs(z)<46&&!(x<-30&&abs(z)>=3)){
          const word=x<-30?(abs(z)<3?'мост':'река'):x<-25?'набережная':
            abs(x+5)<2.1?'дорога':abs(x)<10&&abs(z)<12?'площадь':
            abs(x-12)<3||abs(x+12)<3?'тротуар':'проспект'
          return {word,zone:'tomsk',pos:[x,z],distance:length}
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
      b.lit.push(bright||((col===0xffbea1||col===0xfff3df||tex===50)&&v[i][1]>1.6?.113:0))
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
    label(t===16?'город':(t>=26&&t<=38)?'знак':'вывеска',x,y,z,w+.06,h+.06,.11)
    box(x,y,z,w+.06,h+.06,.065,beamBrown)
    card(x,y,z+.037,w,h,t,white,.22)
    if([16,21,29,34,35].includes(t))face([[x+w/2,y-h/2,z-.038],[x-w/2,y-h/2,z-.038],[x-w/2,y+h/2,z-.038],[x+w/2,y+h/2,z-.038]],white,t,.189)
    box(x,y+h/2+.052,z,w+.07,.06,.105,snow)
  }
  function glow(x,y,z,size){ halos.push([...pos(x,y,z),size]) }
  function bus(){
    const x=-8.34,z=16.928,mint=0x4c8880,paint=0xffdf9d
    at(x,z)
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
      at(x,z,s===1?0:PI)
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
      at(x,z,s*E)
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
        label('колесо',px,.521,1.336,1.031,.99,.164)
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
  }
  function streetlamp(x,z){
    at(x,z)
    if(abs(x)<34&&abs(z)<34)block(0,0,.284,.284)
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
    trees[i].push({x,z,h,turn:rnd()*TAU,far})
    if(far)return
    at(x,z)
    label((['ель','сосна','берёза','дерево'])[i],0,h*.428,0,h*.126,h*.856,h*.126)
    label(i===3?'ягода':i===2?'ветка':'хвоя',0,h*.643,0,h*.31,h*.446,h*.31)
    ao(0,0,h*.66,h*.6,.34)
    drift(x,z,rand(.482,1.151),rand(.133,.49))
    if(i>=2){
      cone(0,.071,0,.158,.071,h*.41,7,i===2?white:beamBrown,i===2?0:2)
    }
    if(abs(x)<36&&abs(z)<36)block(0,0,.31,.31)
  }
  const ivory=0xfff3df, stone=0xd1c4ac, slate=0x36465a, oxblood=0x8e2835
  const sides=[-1,1]
  // Local +Z is the façade of the current building.
  function cornice(y,w,d,paint=ivory,x=0,z=0){
    box(x,y-.102,z,w+.16,.15,d+.138,stone)
    box(x,y+.042,z,w+.327,.167,d+.31,paint)
    box(x,y+.168,z,w+.391,.104,d+.394,snow)
  }
  function column(x,z,y,h,r,color=ivory){
    box(x,y+.124,z,2.933*r,.248,2.943*r,stone)
    cone(x,y+.23,z,r*1.336,r*1.02,.196,8,ivory)
    cone(x,y+.408,z,r,r*.934,h-.78,10,color)
    cone(x,y+h-.383,z,r*.982,r*1.437,.223,8,ivory)
    box(x,y+h-.076,z,r*2.983,.177,r*2.979,ivory)
  }
  function pediment(x,y,z,w,h,color=ivory){
    face([[x-w/2,y,z],[x+w/2,y,z],[x,y+h,z]],color,0,0,.846)
    for(let s of sides){
      bar([x+s*w/2,y,z+.02],[x,y+h,z+.02],.271,ivory,0,.381)
      bar([x+s*w/2,y+.166,z+.024],[x,y+h+.166,z+.024],.11,snow,0,.398)
    }
    box(x,y,z,w+.271,.221,.527,ivory)
    box(x,y+.131,z,w+.288,.092,.542,snow)
  }
  function opening(x,y,z,w,h,t=40){
    const door=t===42
    card(x,y,z,w,h,t,white,t===41||t===45?.56:0)
    if(!door){
      box(x,y-h*.494,z+.052,w*1.042,.103,.249,stone)
      box(x,y-h*.494+.071,z+.075,w*1.054,.052,.258,snow)
    }
    label(door?'дверь':'окно',x,y,z,w*.946,h*.982,.136)
  }
  function steps(x,z,w){
    for(let i=0;i<4;i++){
      const d=1.322-i*.327
      box(x,(i+.5)*.127,z+d/2,w-i*.182,.127,d,stone)
      box(x,(i+.84)*.127,z+d-.032,w-i*.182,.052,.087,snow)
    }
    label('лестница',x,.227,z+.695,w,.475,1.311)
  }
  function flag(x,y,z){
    box(x,y+1.161,z,.044,2.511,.044,gold)
    for(let i=0;i<3;i++){
      const p=(j,k)=>[x+j*.308,y+2.321-k*.27+.062*sin(j*1.6),z+.144*sin(j*1.628)]
      for(let j=0;j<4;j++){
        const panel=[p(j,i+1),p(j+1,i+1),p(j+1,i),p(j,i)]
        for(let k=0;k<2;k++){
          face(panel,[white,0x2151a5,0xe2383c][i])
          for(let m=0;m<4;m++)b.lit[b.lit.length-4+m]=-(j+(m===1||m===2?1:0))*.25
          panel.reverse()
        }
      }
    }
  }
  function masonry(x,z,a,w,d,h,color,name,texture=50){
    at(x,z,a)
    block(0,0,w,d)
    label(name,0,h/2,0,w,h,d)
    ao(0,0,w*1.56,d*1.61,.66)
    box(0,h/2,0,w,h,d,color,texture)
    box(0,.331,0,w+.148,.661,d+.136,0x746460,3)
    cornice(h,w,d)
    box(0,h+.339,0,w-.17,.37,d-.139,slate)
    box(0,h+.569,0,w-.131,.128,d-.113,snow,4)
    label('крыша',0,h+.413,0,w+.932,.669,d+.941)
    for(let s of sides){
      // Return windows break up the side walls seen from the square.
      at(x+cos(a)*s*w/2,z-sin(a)*s*w/2,a+s*E)
      const count=Math.max(2,Math.round(d/3.167))
      for(let i=0;i<count;i++){
        let px=(i-(count-1)*.5)*d/count
        for(let y of [2.105,h-2.274]){
          if(y>2.11&&y<4.61)continue
          opening(px,y,.036,1.297,2.121,pick([40,41,44]))
        }
      }
    }
    at(x,z,a)
    for(let s of sides){
      for(let t of sides)box(s*(w/2-.251),h/2,t*(d/2-.039),.49,h,.362,ivory,50)
    }
  }
  function cathedral(){
    // The salmon-pink Epiphany Cathedral pairs a broad dark dome with the
    // thinner needle of the adjoining belfry on the west end of the square.
    const peach=0xffbea1,{x,z}=sites.cathedral
    masonry(x,z,0,18.727,8.742,8.284,peach,'здание',0)
    cornice(4.043,18.777,8.781)
    for(let i=-3;i<=3;i++){
      const px=i*2.547
      opening(px,i===0?1.76:2.11,4.421,1.458,2.52,i===0?42:44)
      opening(px,6.061,4.423,1.556,2.816,i%3===0?41:40)
      pediment(px,7.843,4.488,2.345,1.207,peach)
    }
    for(let i=-3.5;i<=3.5;i++){
      const x=i*2.547
      box(x,4.004,4.378,.292,8.007,.242,ivory)
      cone(x,7.955,4.371,.204,.087,.566,6,stone)
    }
    steps(0,4.346,3.096)
    for(const [px,dome] of [[3.187,true],[-5.47,false]]){
      const y=8.297,r=dome?3.632:2.517,h=dome?4.881:4.478
      cone(px,y,0,r+.174,r+.03,.581,8,ivory,0,0,PI/8)
      cone(px,y+.44,0,r,r,h,8,peach,0,0,PI/8)
      cone(px,y+h+.441,0,r+.17,r+.168,.339,8,ivory,0,0,PI/8)
      for(let j=0;j<8;j++){
        const a=j*PI/4
        at(x+px,z,a)
        opening(0,y+h/2+.57,r*.926,1.331,h*.761,dome?40:43)
        box(r*.348,y+h/2+.504,r*.926,.186,h,.138,ivory)
      }
      at(x,z)
      label('башня',px,y+4.117,0,r*1.927,8.9,r*1.927)
      const base=y+h+.802
      let crown
      if(dome){
        for(let k=0;k<5;k++){
          const a=k*PI/10,b=(k+1)*PI/10
          cone(px,base+sin(a)*3.185,0,r*cos(a),r*cos(b),3.185*(sin(b)-sin(a)),24,k===0?0x253448:0x344359)
        }
        for(let j=0;j<12;j++){
          const p=k=>[px+sin(j*PI/6)*r*1.006*cos(k*PI/10),base+sin(k*PI/10)*3.2,cos(j*PI/6)*r*1.006*cos(k*PI/10)]
          for(let i=0;i<5;i++)bar(p(i),p(i+1),.064,i%2?0x8e979e:ice)
        }
        cone(px,base+3.013,0,.691,.679,1.134,8,ivory)
        cone(px,base+4.106,0,.834,.094,1.023,12,dark)
        crown=base+5.144
      }else{
        cone(px,base,0,r,.537,1.674,12,dark)
        cone(px,base+1.646,0,.529,.041,5.877,8,slate)
        crown=base+7.473
      }
      cone(px,crown,0,.193,.114,.345,8,gold,0,.32)
      label('крест',px,crown+.85,0,1.01,1.53,.15)
      box(px,crown+.85,0,.076,1.326,.077,gold,0,.27)
      box(px,crown+1.067,0,.951,.078,.082,gold,0,.27)
      box(px,crown+1.377,0,.468,.066,.066,gold)
    }
    for(let s of sides){
      block(9.656*s,0,2.465,5.753)
      box(9.656*s,2.013,0,2.465,4.031,5.753,peach)
      cornice(4.076,2.482,5.793,ivory,9.668*s)
      opening(10.071*s,2.268,2.909,1.139,2.111,40)
    }
  }
  function university(){
    const h=9.479
    masonry(sites.university.x,sites.university.z,W,24.771,11.863,h,white,'университет')
    cornice(4.239,24.886,12.02)
    for(let i=-5;i<=5;i++){
      if(abs(i)<2)continue
      for(let y of [2.307,6.722]){
        const x=i*2.183
        box(x,y,5.987,1.606,2.649,.246,stone)
        card(x,y,6.116,1.368,2.433,(i+floor(y))%3?6:5,white,(i+floor(y))%3?.08:.68)
        label('окно',x,y,6.093,1.563,2.512,.327)
        box(x,y+1.375,6.098,1.876,.172,.416,ivory)
        box(x,y-1.409,6.111,1.912,.148,.447,ivory)
        box(x-.921,y,6.024,.153,4.31,.261,white)
      }
    }
    box(0,h/2,6.237,8.937,h,.837,0xf6e9d7,50)
    for(let i=-1;i<=1;i++){
      opening(i*2.412,2.061,6.68,1.99,3.268,42)
      opening(i*2.412,6.741,6.68,2.043,3.412,i===0?41:40)
    }
    for(let i=-1.5;i<=1.5;i++)column(i*2.469,7.548,.407,8.413,.311)
    steps(0,7.907,9.444)
    box(0,9.019,7.185,9.341,.774,1.76,ivory)
    pediment(0,9.472,8.102,9.685,2.527,0xe6d8bf)
    plaque(0,9.049,8.187,4.521,.676,19)
    plaque(0,10.391,8.176,1.751,.627,33)
    flag(0,12.049,7.874)
    for(let i=-9;i<=9;i++)box(i*.492,9.373,8.096,.171,.178,.192,stone)
    block(0,6.818,9.083,1.816)
    label('вход',0,2.348,7.601,8.411,3.792,.216)
    for(let s of sides){
      column(s*4.417,7.094,.501,8.311,.272)
      for(let i=0;i<3;i++){
        const x=s*(5.813+i*2.039)
        box(x,9.744,5.753,.688,.856,.602,ivory)
        box(x,10.201,5.753,.819,.151,.754,snow)
      }
    }
  }
  function archive(){
    masonry(sites.archive.x,sites.archive.z,W,16.336,11.373,9.022,white,'архив',49)
    cornice(4.374,16.381,11.395,0xe3b983)
    const f=5.765
    for(let i=-3;i<=3;i++){
      const x=i*2.135
      opening(x,i===0?1.967:2.073,f,1.667,2.936,i===0?42:i%2?44:41)
      opening(x,6.484,f,1.559,2.71,i%2?41:40)
      box(x,8.042,f,1.636,.197,.325,ivory)
      for(let t of [-1,0,1])box(x+t*.491,8.592,f,.249,.427,.198,0xe1b893)
    }
    for(let s of sides){
      for(let u of [3.161,7.211]){
        box(u*s,4.526,f,.543,9.053,.361,ivory,50)
        box(u*s,9.719,f,.854,1.357,.757,0xf5d7a7)
        cone(u*s,10.318,f,.709,.102,1.139,4,slate,0,0,PI/4)
        box(u*s,11.581,f,.082,.588,.083,gold)
      }
      column(s*1.581,f+.311,.454,3.406,.22)
    }
    pediment(0,9.397,f+.249,6.534,2.155,0xc96549)
    box(0,3.941,f+.36,4.29,.371,1.121,ivory)
    box(0,4.156,f+.36,4.353,.143,1.244,snow)
    plaque(0,4.427,f+.99,4.034,.709,17)
    steps(0,f,4.31)
    plaque(-5.388,3.897,f+.19,2.133,.461,29)
    for(let s of sides){
      box(s*2.126,1.621,f+.093,.704,.914,.216,0xb48647)
      card(s*2.126,1.621,f+.206,.618,.794,55)
      label('карта',s*2.126,1.621,f+.201,.679,.855,.162)
    }
  }
  function market(){
    masonry(sites.cityMarket.x,sites.cityMarket.z,E,14.992,7.295,8.013,0xffefd0,'рынок')
    cornice(3.955,15.174,7.405)
    for(let i=-3;i<=3;i++){
      const x=i*1.988
      opening(x,i===0?1.734:1.902,3.734,1.734,3.469,i===0?42:41)
      opening(x,5.92,3.732,1.226,2.527,i%2?40:41)
    }
    for(let i=-3.5;i<=3.5;i++){
      const x=i*1.988
      box(x,1.884,4.053,.469,3.781,1.011,ivory,50)
      column(x,4.323,3.983,3.868,.188)
    }
    for(let y of [4.078,7.95]){
      box(0,y,4.047,14.972,.225,1.493,ivory)
      box(0,y+.152,4.047,15.113,.116,1.607,snow)
    }
    pediment(0,8.147,4.727,8.73,2.207,ivory)
    plaque(0,4.22,4.929,4.832,.632,18)
    block(0,4.14,14.477,.863)
    for(let s of sides){
      const x=s*4.571
      box(x,.468,5.311,3.517,.93,.811,cedar,2)
      box(x,.984,5.311,3.684,.139,.887,beamBrown)
      box(x,2.683,5.109,3.877,.354,1.821,white,47)
      box(x,2.902,5.109,3.917,.107,1.867,snow)
      for(let t of sides)box(x+1.716*t,1.658,5.353,.078,2.138,.073,cedar)
      for(let j=-1;j<=1;j++){
        box(x+j*1.108,1.138,5.321,.977,.176,.701,0x8b6042)
        const fruit=j===1?0xe3aa45:j===0?0xa6b54a:0xc83226
        for(let k=0;k<10;k++){
          cone(x+j*1.108+(k%5-2)*.167,1.226,5.19+floor(k/5)*.253,.092,.048,rand(.115,.223),6,fruit)
        }
        label(j===1?'груша':'яблоко',x+j*1.108,1.341,5.321,.992,.285,.671)
      }
      block(x,5.315,3.592,.937)
      label('прилавок',x,.531,5.345,3.573,1.069,.87)
    }
  }
  function timber(x,z,a,color,cafe=false) {
    const w=cafe?10.744:11.614,d=7.678,h=7.789,f=d/2+.054
    masonry(x,z,a,w,d,h,color,cafe?'кафе':'дом',1)
    box(0,3.964,f,w,.16,.297,ivory)
    box(0,4.11,f,w,.128,.309,snow)
    box(0,7.567,f,w,.174,.386,ivory)
    for(let i=-2;i<=2;i++){
      const px=i*(w-.578)/5
      for(let y of [2.079,5.659]){
        if(i===0&&y<3){
          box(0,1.749,f,1.562,2.59,.217,ivory)
          card(0,1.722,f+.119,1.294,2.519,8)
          label('дверь',0,1.732,f+.106,1.504,2.582,.267)
          continue
        }
        const lit=(i+4+floor(y))%3!==0
        box(px,y,f,1.444,2.051,.122,ivory)
        card(px,y,f+.067,1.258,1.899,lit?5:6,white,lit?.941:.084)
        label('наличник',px,y+1.281,f+.19,1.63,.57,.175)
        label('окно',px,y,f+.071,1.439,2.063,.178)
        for(let t of sides){
          box(px+t*.729,y,f+.148,.117,2.222,.114,ivory)
          bar([px+t*.839,y+1.061,f+.195],[px,y+1.59,f+.195],.093,ivory)
          box(px+t*.752,y+1.294,f+.194,.078,.444,.098,cream)
        }
        face([[px-.717,y+1.079,f+.13],[px+.717,y+1.079,f+.13],[px,y+1.504,f+.13]],cream)
        box(px,y+1.071,f+.153,1.794,.115,.182,ivory)
        box(px,y-1.028,f+.091,1.751,.122,.334,ivory)
        card(px,y-1.214,f+.155,1.551,.324,48)
        box(px,y+1.591,f+.218,.143,.143,.101,gold)
      }
    }
    cornice(h-.052,w+.184,d+.184)
    for(let i=-4;i<=4;i++)card(i*w/9,7.46,f+.229,w/9,.452,48)
    for(const s of sides){
      const x=s*(w/2-.388)
      box(x,4.463,f,.383,7.302,.434,color,2)
      box(x,8.035,f,.754,.64,.771,ivory)
      for(let j=0;j<3;j++){
        const r=.927-j*.261
        cone(x,8.364+j*.631,f,r,r-.34,.612,4,j===1?snow:pine,0,0,PI/4)
      }
      cone(x,10.237,f,.268,.027,1.544,6,dark)
      box(x,11.832,f,.12,.184,.12,gold)
      for(let i=0;i<14;i++)box(x,1.013+i*.496,f+.248,.203,.198,.064,ivory)
    }
    pediment(0,7.918,f+.099,w*.41,1.948,pine)
    cone(0,8.062,f-.781,1.977,.544,2.387,8,slate,51,0,PI/8)
    cone(0,10.437,f-.781,.654,.018,1.766,8,slate)
    box(0,12.201,f-.781,.114,.191,.115,gold)
    box(0,8.647,f+.162,.849,.948,.149,ivory)
    card(0,8.647,f+.242,.719,.849,6)
    steps(0,f,2.193)
    if(cafe){
      box(0,3.197,f+.574,3.721,.287,1.282,white,47)
      box(0,3.383,f+.572,3.787,.119,1.327,snow)
      plaque(0,3.734,f+1.193,3.826,.648,20)
      for(let t of sides){
        box(t*1.743,1.556,f+1.052,.088,3.098,.087,iron)
        label('кофе',t*2.227,1.116,f+.705,1.256,1.022,.831)
        box(t*2.484,.462,f+.78,.824,.91,.736,beamBrown)
        box(t*2.484,.972,f+.78,1.101,.111,.92,cedar)
        for(let j=0;j<2;j++){
          cone(t*2.484-.197+j*.415,1.03,f+.74,.082,.102,.173,8,cream)
          cone(t*2.484-.197+j*.415,1.204,f+.74,.083,.084,.013,8,beamBrown)
        }
      }
      plaque(3.352,3.628,f+.167,2.791,.496,23)
      for(const side of sides)block(side*2.35,f+.592,1.55,1.248)
    }else plaque(-4.42,3.994,f+.102,2.144,.471,30)
  }
  function tram(){
    // Single red and cream tram at rest, with diamond pantograph and wire.
    const x=-4.853,z=-9.293,red=0xb73938
    at(x,z)
    block(0,0,2.764,11.776)
    label('трамвай',0,1.846,0,2.541,2.71,11.413)
    ao(0,0,5.086,15.191,.715)
    box(0,.551,0,2.097,.602,10.563,dark)
    box(0,1.182,0,2.561,1.119,11.409,red)
    box(0,2.333,0,2.529,1.261,11.38,0xf4d79d)
    box(0,3.013,0,2.621,.18,11.446,cream)
    box(0,3.16,0,2.538,.134,11.404,snow)
    box(0,3.377,.097,1.896,.454,4.951,0x7c7e7e,51)
    box(0,3.636,.097,1.993,.124,4.985,snow)
    for(let s of sides){
      at(x,z,s===1?0:PI)
      box(0,.596,5.732,2.567,.263,.235,black)
      box(0,1.673,5.716,2.579,.12,.136,cream)
      card(0,2.241,5.712,2.391,.976,10)
      box(0,2.241,5.732,.056,.936,.056,black)
      card(0,2.896,5.726,1.584,.29,32,white,.716)
      for(let t of sides){
        box(t*.903,1.19,5.761,.261,.217,.116,cream,0,1.25)
        bar([t*.116,1.806,5.746],[t*.679,2.362,5.746],.021,black)
        bar([t*.359,1.969,5.746],[t*.808,2.618,5.746],.023,black)
      }
      box(0,.441,6.001,.312,.267,.791,iron)
      box(0,.441,6.389,.511,.342,.166,dark)
      at(x,z,s*E)
      box(0,.724,1.284,11.447,.113,.047,ivory)
      box(0,1.669,1.288,11.456,.093,.06,cream)
      for(let k=-4;k<=4;k++){
        const p=k*1.229
        if(s===1&&k%4===0){
          box(p,1.716,1.291,1.148,2.328,.11,iron)
          for(let j of sides){
            box(p+j*.277,1.744,1.358,.483,2.288,.068,red)
            card(p+j*.277,2.115,1.405,.422,1.302,10)
          }
          box(p,.561,1.366,1.231,.115,.212,iron)
          label('дверь',p,1.715,1.337,1.201,2.318,.185)
        }else{
          card(p,2.314,1.269,1.138,1.115,10)
          box(p,2.535,1.284,1.112,.037,.055,iron)
          label('окно',p,2.314,1.271,1.144,1.101,.037)
        }
      }
      for(let j of [-3.986,-2.671,2.671,3.986]){
        const p=i=>[j+.341*sin(i*PI/6),.338+.341*cos(i*PI/6),.911]
        for(let k=0;k<12;k++)face([p(k+1),p(k),[j,.338,.911]],0x40424a)
      }
      for(let j of sides){
        bar([.477,3.703,.676],[.477+j*1.243,4.487,.675],.069,black)
        bar([.477+j*1.243,4.487,.675],[.477,5.288,.675],.056,dark)
      }
    }
    at(x,z)
    box(0,5.294,.017,2.169,.087,1.145,dark)
    for(let s of sides){
      const px=x+s*.758
      box(px,.006,0,.147,.024,149,0x373032)
      box(px,.019,0,.061,.01,149,0x969ca4)
      label('металл',px,.023,0,.171,.074,96)
      for(let i=0;i<16;i++)box(px,.029,-42+i*6,.177,.014,.136,dark)
    }
    at()
    for(let z of [-32,-17,-2,13,28,43]){
      for(let x of [-11.257,2.549]){
        box(x,3.083,z,.14,6.169,.146,dark)
        cone(x,0,z,.212,.147,.37,6,iron)
        block(x,z,.149,.149)
        bar([x,5.867,z],[-4.853,5.321,z],.028,black)
        box(x,6.164,z,.205,.216,.205,gold)
        label('провод',x,4.479,z,.25,3.011,.279)
      }
      if(z===-32)continue
      const p=t=>[-4.853,5.321-.754*t*(1-t),z-15*t]
      for(let j=0;j<7;j++)bar(p(j/7),p((j+1)/7),.033,dark)
      label('кабель',-4.853,5.213,z-7.5,.133,.227,15)
    }
  }
  function station(){
    bus()
    at(-3.013,15.968,.123)
    box(0,1.527,0,.122,3.048,.126,iron)
    box(0,2.871,0,.83,.834,.112,0x183c68)
    card(0,2.874,.061,.806,.811,54,white,.377)
    box(0,1.797,0,.829,1.192,.132,cream)
    card(0,1.843,.069,.729,.986,55,white,.207)
    face([[.403,2.472,-.062],[-.403,2.472,-.062],[-.403,3.283,-.062],[.403,3.283,-.062]],white,54,.283)
    face([[.365,1.35,-.071],[-.365,1.35,-.071],[-.365,2.336,-.071],[.365,2.336,-.071]],white,55,.214)
    plaque(0,2.332,.073,2.195,.311,21)
    label('остановка',0,2.87,.086,.89,.868,.144)
    label('расписание',0,1.716,.086,.956,1.016,.119)
    block(0,0,.126,.126)
    at(-10.759,18.338,E)
    box(0,1.268,-.492,3.391,2.535,.125,pine,2)
    box(0,2.596,.111,3.706,.189,1.873,dark)
    box(0,2.741,.111,3.778,.117,1.937,snow)
    for(let s of sides)box(s*1.65,1.266,.837,.149,2.542,.139,pine)
    plaque(0,2.613,1.132,2.997,.419,16)
    box(0,.443,.034,3.121,.199,.576,cedar)
    label('автовокзал',0,1.361,.031,3.436,2.676,1.5)
    block(0,.081,3.467,1.406)
  }
  const waterTime={value:0}
  function railing(x,z,y,a,n){
    at(x,z,a)
    const span=2.024
    for(let j=0;j<n;j++){
      const p=(j+.5-n/2)*span
      for(let s of [0,PI]){
        const v=s===0?1:-1
        face([[p-span/2*v,y+.117,v*.01],[p+span/2*v,y+.117,v*.01],
          [p+span/2*v,y+.944,v*.01],[p-span/2*v,y+.944,v*.01]],white,53)
      }
    }
    for(let j=0;j<=n;j++){
      const p=(j-n/2)*span
      box(p,y+.493,0,.126,.982,.132,dark)
      box(p,y+1.011,0,.179,.073,.189,gold)
      box(p,y+1.086,0,.193,.086,.2,snow)
    }
    box(0,y+.989,0,n*span+.241,.114,.146,iron)
    box(0,y+1.059,0,n*span+.266,.046,.149,snow)
    label('забор',0,y+.601,0,n*span,1.085,.182)
  }
  function embankment(){
    // Blue river channel between the promenade and the wooded far bank.
    // Wave phase runs in local coordinates even when the district is moved.
    const waterMat=new T.MeshPhongMaterial({color:0x5a879e,shininess:58,specular:0xb5cfdd})
    waterMat.onBeforeCompile=shader=>{
      shader.uniforms.clock=waterTime
      shader.vertexShader='varying vec2 stream;\n'+shader.vertexShader.replace(
        '#include <begin_vertex>','#include <begin_vertex>\nstream=position.xy;')
      shader.fragmentShader='varying vec2 stream; uniform float clock;\n'+shader.fragmentShader.replace(
        '#include <color_fragment>',`
        #include <color_fragment>
        vec2 p=stream;
        float t=clock*.6;
        float phase=sin(p.x*1.6+p.y*.7+t)+sin(2.5*p.y-.7*p.x-t*.41);
        float ripples=cos(12.5*p.x+1.9*p.y+phase+t)*sin(23.*p.x-2.1*p.y+phase-t*.833);
        float ice=smoothstep(17.,21.,abs(p.x)+ripples*.733+phase);
        diffuseColor.rgb=diffuseColor.rgb*(.755+.086*phase+.167*ripples)+.173*smoothstep(.78,.98,ripples);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.7,.814,.882),ice);
        `)
    }
    const channel=new T.Mesh(new T.PlaneGeometry(42.38,224),waterMat)
    channel.name='Томь'
    channel.rotation.x=-E
    channel.position.set(-51,-1.742,0)
    channel.receiveShadow=true
    scene.add(channel)
    at()
    box(-29.771,-.932,0,.549,2.12,184,0xa38d82,3)
    box(-29.666,.083,0,.786,.175,184,snow)
    box(-101.197,-2.304,0,58.601,1.328,211,snow,4)
    label('река',-51,-1.743,0,41.59,.13,154)
    for(let s of sides){
      block(-36.049,21.56*s,13,37.414)
      railing(-29.691,s*26.024,.149,E,23)
      at()
      label('набережная',-27.314,.005,s*21.324,4.611,.042,36.789)
      // Glints and fractured rafts of ice collect near the cut stone wall.
      for(let i=0;i<55;i++){
        const x=-51+s*rand(13.678,20.961),z=rand(-66,66)
        cone(x,-1.762,z,rand(.136,1.381),rand(.15,1.174),rand(.071,.179),6,0xc2dee9)
      }
    }
    at()
    box(-51,-.604,0,43.764,1.17,5.895,0x968e8a,3)
    box(-51,-.078,0,43.31,.153,5.92,0xc3c0bd,52)
    box(-51,-.746,0,43.362,.174,6.108,stone)
    label('мост',-51,-.315,0,43.391,.688,6.036)
    for(let s of sides){
      railing(-51,s*2.873,.079,0,21)
      at()
      box(-51,.064,s*2.867,43.686,.12,.369,snow)
      for(let j=0;j<4;j++){
        const left=-29.566-j*10.62
        const p=i=>[left-i*1.062,1.14+3.274*sin(i*PI/10),s*2.893]
        for(let i=0;i<10;i++){
          bar(p(i),p(i+1),.151,0x375566)
          if(i>0)bar(p(i),[left-i*1.062,1.03,s*2.888],.043,0x363f53)
        }
        box(left,-.94,s*2.083,1.471,2.156,2.379,0x9c8879,3)
        box(left,.604,s*2.859,.558,1.573,.561,stone,3)
        box(left,1.434,s*2.858,.716,.16,.774,snow)
      }
    }
    for(let s of sides){
      at(-28.677,3.652*s,E)
      box(0,1.366,0,.123,2.728,.126,dark)
      plaque(0,2.352,.129,2.522,.408,s===1?35:22)
      plaque(0,1.813,.127,1.355,.421,34)
      for(let j=0;j<5;j++)streetlamp(-31.123-10.13*j,2.496*s)
    }
    for(let j=0;j<57;j++)tree(rand(-83,-74),rand(-66,66),rand(5.06,13.622),pick([0,1,2]),true)
  }
  function skyline(){
    // Residential blocks beyond the walkable streets, then the higher
    // apartment towers on the horizon. Their window grids use four atlas tiles.
    for(let side=0;side<4;side++){
      for(let j=-4;j<=4;j++){
        const r=side===1?101:rand(55,73),w=rand(10,15),h=rand(9.1,26.522)
        const a=side*E,u=j*16
        const x=-sin(a)*r+u*cos(a),z=-cos(a)*r-u*sin(a)
        if(x<-30&&x>-73)continue
        at(x,z,a)
        box(0,h/2,0,w,h,13,pick([0xe6ded7,0xe2c2ac,0xd5e0eb]),56+j%4+(j<0?3:0),.154)
        box(0,h+.214,0,w+.297,.379,13.253,snow)
        box(-1.61,h+1.39,-1.325,w*.267,2.244,4.822,0xa7acb5)
        box(-1.48,h+3.65,-1.329,.122,5.066,.123,dark)
      }
    }
  }
  function arcade(id,n,color,t,h=8.122){
    const {x,z,yaw:a,word}=sites[id]
    at(x,z,a)
    const w=n*2.06+.443
    block(0,0,w,8)
    ao(0,0,w*1.326,11.341)
    label(word,0,h/2,0,w,h,8)
    box(0,h/2,0,w,h,8,color,50)
    box(0,.338,0,w+.16,.64,8.157,0x8c7770,3)
    for(let y of [3.86,h])cornice(y,w+.083,8)
    box(0,h+.388,0,w,.461,8,slate)
    box(0,h+.676,0,w+.103,.149,8.104,snow)
    for(let i=0;i<n;i++){
      const p=(i-(n-1)/2)*2.06
      for(let y=2.025;y<h-1.118;y+=3.921){
        const door=y===2.025&&i===floor(n/2)
        opening(p,door?1.749:y,4.057,1.431,2.496,door?42:pick([40,41,41,44]))
      }
      box(p-.984,h/2,4.018,.19,h,.169,ivory)
      box(p,h+.479,4.046,.308,.773,.507,ivory)
    }
    if(h>10)cornice(7.859,w,8)
    steps(0,4.059,2.684)
    if(t)plaque(0,3.879,4.257,3.121,.607,t)
    else enamel(0,3.879,4.257,3.702,.622,id==='theater'?'ТЕАТР':'СИБИРЬ',id==='theater'?'#773244':'#135364')
    storefront(id)
    if(t!==38)pediment(0,h+.159,4.373,5.211,1.575,color)
    for(let s of sides){
      at(x+s*cos(a)*w/2,z-s*sin(a)*w/2,a+s*E)
      for(let u of [-2.4,0,2.4])for(let y of [2.163,5.877])opening(u,y,.034,1.396,2.438,pick([40,41]))
    }
  }
  // Hand-painted enamel signs use a separate canvas for the three new names.
  function enamel(x,y,z,w,h,text,bg) {
    box(x,y,z,w+.09,h+.09,.085,beamBrown)
    box(x,y+h/2+.07,z,w+.12,.082,.151,snow)
    const c=document.createElement('canvas')
    c.width=512
    c.height=128
    const ctx=c.getContext('2d')
    ctx.fillStyle=bg
    ctx.fillRect(0,0,c.width,c.height)
    ctx.strokeStyle='#ecc887'
    ctx.lineWidth=4
    ctx.strokeRect(6,6,500,116)
    ctx.fillStyle='#fff5ce'
    ctx.font='bold 79px serif'
    ctx.textAlign='center'
    ctx.fillText(text,256,90,465)
    const map=new T.CanvasTexture(c)
    map.colorSpace=T.SRGBColorSpace
    const sign=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map}))
    sign.name=text
    sign.position.fromArray(pos(x,y,z+.05))
    sign.rotation.y=Math.atan2(sa,ca)
    scene.add(sign)
    label('вывеска',x,y,z+.015,w,h,.159)
  }
  function storefront(id){
    if(id==='cityPharmacy'){
      box(-3.163,4.058,4.238,1.336,1.336,.311,ivory)
      box(-3.163,4.058,4.41,.381,1.04,.045,0x24b882,0,1.6)
      box(-3.163,4.058,4.41,1.04,.381,.045,0x24b882,0,1.6)
      label('крест',-3.163,4.058,4.428,1.336,1.334,.061)
    }else if(id==='cityPost'){
      for(const t of sides){
        const x=t*3.162
        box(x,1.278,4.23,.652,.855,.37,0x225e9f)
        box(x,1.677,4.234,.721,.124,.424,0x254671)
        box(x,1.756,4.228,.729,.083,.435,snow)
        box(x,1.594,4.425,.537,.057,.033,black)
        box(x,1.261,4.425,.42,.238,.031,ivory)
        for(const side of sides)bar([x,1.236,4.447],[x+side*.21,1.369,4.447],.017,0x3d72b6)
        label('ящик',x,1.341,4.38,.712,.92,.382)
      }
    }else if(id==='bookshop'){
      for(const t of sides){
        const x=t*4.117
        // Three shelves of coloured books in each shop window.
        for(let row=0;row<3;row++){
          const y=1.158+row*.503
          box(x,y,4.148,1.274,.053,.214,cedar)
          for(let j=0;j<9;j++){
            const h=rand(.286,.424),p=x+(j-4)*.128
            box(p,y+h/2+.027,4.152,.117,h,.151,pick([pine,0xcf7e34,oxblood,0x35507b,0x843b6a]),0,.21)
            box(p,y+.089,4.234,.108,.036,.012,gold,0,.42)
          }
        }
        label('книга',x,1.846,4.197,1.281,1.486,.187)
      }
    }else if(id==='florist'){
      for(let i=-2;i<=2;i++){
        if(!i)continue
        const x=i*2.06
        box(x,1.281,4.167,.737,.371,.192,pick([0x6b9dc1,0x427065,0xe4ebeb]))
        for(let j=-2;j<=2;j++){
          const z=4.152+rand(0,.075),h=rand(1.708,2.181),u=x+j*.234
          bar([x,1.41,z],[u,h,z],.037,pine)
          cone(u,h,z,.079,.146,.169,7,pick([0xc32f42,0xe16394,0xe4b24a,0xfc938f]),0,.37)
        }
        label('букет',x,1.878,4.182,1.279,.976,.291)
        label('ваза',x,1.205,4.194,.766,.342,.192)
      }
    }else if(id==='theater'){
      for(let t of sides){
        column(t*3.095,4.442,0,7.885,.263)
        // Matching playbills, with a curtain and a gold spotlight motif.
        const x=t*2.038
        box(x,1.996,4.173,1.295,1.794,.154,gold)
        box(x,1.996,4.247,1.186,1.679,.061,0x24344d)
        for(let s of sides)bar([x+s*.271,2.764,4.332],[x+s*.521,1.604,4.324],.283,oxblood)
        box(x,2.703,4.348,1.197,.193,.094,oxblood)
        for(let j=0;j<4;j++)box(x,1.274+j*.098,4.284,.912-j*.133,.042,.023,cream)
        for(let j=0;j<10;j++){
          const p=i=>[x+(i%2?.126:.306)*sin(i*TAU/10),2.107+(i%2?.126:.306)*cos(i*TAU/10),4.303]
          face([p(j+1),p(j),[x,2.107,4.303]],gold,0,1)
        }
        label('афиша',x,1.996,4.293,1.369,1.827,.255)
      }
      for(let i=-8;i<=8;i++){
        box(i*.37,3.458,4.477,.095,.096,.095,0xfbd66a,0,1.212)
        glow(i*.37,3.458,4.53,.215)
      }
    }else if(id==='cityHotel'){
      // A snow-capped glazed canopy, high enough for the third-person view.
      box(0,3.216,4.977,4.674,.115,1.955,0x2c5558)
      box(0,3.327,4.977,4.742,.127,2.021,snow)
      for(let j=-7;j<=7;j++)box(j*.31,3.078,5.91,.307,.239,.126,j%2===0?pine:ivory)
      for(let j=-1;j<=1;j++){
        box(j*.672,3.129,5.204,.37,.092,.375,0xffd686,0,1.131)
        glow(j*.672,3.094,5.204,.754)
      }
    }
  }

  function entrances(){
    for(const d of cityDoors){
      const [x,,z]=d.at
      at(x,z,d.yaw)
      const gap=d.id==='university'?4.72:d.id==='cityMarket'?1.05:d.id==='archive'?1.215:d.id==='theater'?1.131:1.049
      for(const side of sides){
        const px=side*gap
        const y=d.id==='cityMarket'?3.193:2.543
        const p=d.id==='university'?.4:.345
        box(px,y+.358,p/2,.092,.11,p+.061,iron)
        box(px,y+.324,p,.272,.08,.285,dark)
        cone(px,y,p,.094,.126,.308,6,0xffdf9f,0,.927)
        cone(px,y-.067,p,.041,.167,.083,6,iron)
        glow(px,y+.177,p+.031,.851)
      }
      if(d.id==='artisan'){
        enamel(0,3.537,.244,2.613,.549,'РЕЗЬБА','#633529')
        label('резьба',0,3.542,.276,2.741,.608,.225)
      }
      if(d.id==='cathedral'){
        box(0,4.837,.445,1.117,1.213,.208,0x956139)
        box(0,4.839,.584,.735,.81,.099,gold)
        box(0,4.842,.637,.605,.634,.087,oxblood)
        box(0,4.843,.694,.091,.535,.073,cream)
        box(0,4.91,.694,.414,.085,.087,cream)
        label('крест',0,4.84,.559,1.11,1.24,.363)
      }
    }
  }

  function promenade(){
    for(const [x,z,a] of [[10.683,6.37,W],[10.614,-5.771,W],[-13.355,-3.734,E],[-13.311,3.777,E],[-28.483,12.076,E],[-28.656,-12.297,E],[4.341,12.622,W],[4.213,-15.866,W]]){
      at(x,z,a)
      block(0,0,1.873,.63)
      label('скамейка',0,.452,0,1.964,.974,.616)
      ao(0,0,2.633,1.377)
      for(let s of sides){
        box(.763*s,.247,0,.133,.49,.46,iron)
        box(.763*s,.657,-.265,.081,.628,.093,iron)
      }
      for(let j=0;j<4;j++)box(0,.478,j*.153-.234,1.952,.085,.129,cedar)
      for(let j=0;j<3;j++)box(0,.596+j*.145,-.287,1.951,.114,.074,cedar)
      box(0,.983,-.28,1.965,.077,.124,snow)
    }
    // Crosswalks and raised stone edges along Lenin Avenue.
    at()
    for(let s of sides){
      for(let j=0;j<9;j++)box(-9.116+j*.875,.003,s*1.764,.421,.009,1.706,0xfff0c4)
      label('переход',-5.574,.028,s*1.764,7.899,.079,1.701)
      for(let j=0;j<42;j++){
        const z=s*(3.442+j*1.262)
        box(-1.309,.026,z,.191,.065,1.19,0x9ba4af,50)
        if(j%3===1)box(-1.353,.084,z,.161,.068,1.23,snow)
      }
      const x=s===1?-10.824:-1.457
      block(x,s*3.079,.156,.156)
      box(x,1.529,s*3.079,.123,3.111,.123,iron)
      box(x,2.762,s*3.079,.426,1.141,.412,black)
      for(let j=0;j<3;j++)for(let t of sides){
        box(x,3.113-j*.36,s*3.079+t*.211,.246,.242,.055,[0xf33221,0xffbf32,0x23d177][j],0,j+5)
      }
      label('светофор',x,2.806,s*3.079,.548,1.199,.582)
    }
    for(let [x,z,t,a] of [[-1.287,8.661,26,.14],[5.045,8.671,27,-.221],[-13.479,1.977,28,.12],[8.593,-19.46,29,-.14],[8.282,21.486,16,-.37]]){
      at(x,z,a)
      box(0,1.313,0,.117,2.66,.122,iron)
      block(0,0,.153,.153)
      plaque(0,2.307,.112,t===28?2.539:1.922,.401,t)
      if(t===16)card(0,1.482,.108,.781,.919,55)
    }
  }
  function festive(){
    // Tree, warm strings of lights and a star on the square.
    const x=6.672,z=-5.196
    at(x,z)
    block(0,0,3.968,3.968)
    ao(0,0,6.873,6.787,.677)
    label('ель',0,3.011,0,3.156,6.019,3.112)
    label('звезда',0,7.199,0,1.065,.949,.748)
    cone(0,0,0,2.478,2.433,.239,16,cedar)
    cone(0,.236,0,2.461,2.279,.197,16,snow)
    for(let j=0;j<7;j++){
      const y=.711+.841*j,r=2.214-j*.264
      const a=j*.224
      cone(0,y,0,r,.058,2.1-j*.117,17,j%2?0x1b5044:0x245f50,0,0,a)
      cone(0,y+.19,0,r*.94,r*.707,.441-j*.021,17,ice,4,0,a)
      for(let i=0;i<25-j*2;i++){
        let u=TAU*i/(25-j*2)+a
        box(r*cos(u),y+.109,r*sin(u),.104,.114,.104,pick([0xf2b448,0xe24023,0xffe5a7]),0,1.625)
      }
    }
    for(let i=0;i<5;i++){
      const p=(j,r)=>[r*sin(j*PI/5),7.092+r*cos(j*PI/5),.011]
      face([p(2*i+1,.254),p(2*i,.649),p(2*i-1,.254)],gold,0,1.734)
      face([p(2*i+1,.254),p(2*i-1,.254),[0,7.092,0]],gold,0,1.712)
    }
    glow(0,7.061,0,2.863)
    at()
    for(let z of [-19.272,-4.064,11.771,26.31]){
      const p=i=>[-13.187+i*26.649/30,7.466-.951*sin(PI*i/30),z]
      for(let s of [0,30]){
        const [x,y]=p(s)
        block(x,z,.155,.155)
        box(x,y/2,z,.144,y,.145,iron)
        cone(x,0,z,.218,.143,.545,7,dark)
      }
      for(let i=0;i<30;i++){
        bar(p(i),p(i+1),.02,dark)
        const [x,y]=p(i)
        const h=i%3===2?.281:.113
        box(x,y-h/2,z,.012,h,.018,iron)
        box(x,y-h,z,.105,.151,.094,i%5?0xffdb88:0xfff5dc,0,1.981)
        if(i%3===2)glow(x,y-h,z,.813)
      }
    }
  }
  function citySign(){
    // Freestanding enamel letters in front of the square's fir tree.
    at(6.672,-2.537)
    box(0,.194,0,5.847,.386,.644,0x226555)
    box(0,.381,0,5.94,.088,.693,snow)
    block(0,0,5.896,.658)
    label('город',0,.762,0,5.911,1.584,.642)
    const letters=[
      [[-.442,1,.441,1],[0,1,0,0]],
      [[-.404,.18,-.402,.82],[-.404,.82,-.219,1],[-.219,1,.219,1],[.219,1,.404,.82],
        [.404,.82,.404,.18],[.404,.18,.219,0],[.219,0,-.219,0],[-.219,0,-.404,.18]],
      [[-.409,0,-.409,1],[-.409,1,0,.42],[0,.42,.409,1],[.409,1,.409,0]],
      [[.409,.788,.224,1],[.224,1,-.19,1],[-.19,1,-.404,.78],[-.404,.78,-.404,.214],
        [-.404,.214,-.19,0],[-.19,0,.223,0],[.223,0,.41,.196]],
      [[-.358,0,-.358,1],[-.358,.437,.42,1],[-.182,.565,.434,0]]
    ]
    letters.forEach((segments,index)=>{
      const x=(index-2)*1.163
      for(const [a,b,c,d] of segments){
        bar([x+a,.519+b,.044],[x+c,.519+d,.044],.185,0xedc461,0,.225)
        bar([x+a,.519+b,.168],[x+c,.519+d,.168],.138,ivory,0,.044)
      }
      box(x,.231,.333,.079,.081,.041,0xffcc75,0,2)
      glow(x,.287,.526,.48)
    })
  }
  cathedral()
  university()
  archive()
  market()
  timber(sites.cafe.x,sites.cafe.z,E,0x237a70,true)
  timber(sites.artisan.x,sites.artisan.z,W,0x478386)
  station()
  tram()
  embankment()
  skyline()
  promenade()
  festive()
  citySign()
  arcade('cityPost',7,0xf2c7a9,37,11.778)
  arcade('florist',7,0xf7ce84,38)
  arcade('bookshop',5,0xe79579,36,11.784)
  arcade('cityPharmacy',7,0xe9a66c,39)
  arcade('theater',7,0xf8dfac,0,11.812)
  arcade('cityHotel',7,0xeda474,0,11.812)
  entrances()
  const vents=['cafe','artisan','bookshop','cityHotel']
  const stacks=vents.map(id=>{
    const {x,z}=sites[id]
    const y=id==='cafe'||id==='artisan'?10.32:14.563
    return [x+1.637,y,z+2.589]
  })
  for(const [x,y,z] of stacks){
    at(x,z)
    box(0,y-1.416,0,.56,2.722,.505,0xb97351,3)
    box(0,y-.12,0,.796,.209,.654,slate)
    box(0,y+.004,0,.823,.104,.666,snow)
    label('дым',0,y+1.156,0,1.414,2.517,1.136)
  }
  for(const [x,z] of [[3.487,16.374],[10.093,10.162],[10.171,19.673],[10.269,-10.13],
    [-13.757,12.979],[-13.707,4.918],[-14.076,-6.821],[-14.243,-17.83],
    [-1.722,-18.269],[9.057,-18.168],[10.566,25.775],[10.471,-25.773],
    [-28.762,9.137],[-28.768,-9.237],[-28.747,19.88],[-28.747,-20.122],
    [-12.707,25.633],[-13.445,-26.577],[3.8,25.022],[-1.736,6.357]])streetlamp(x,z)
  for(let [x,z,h,k] of [[5.645,11.424,6.938,3],[9.294,3.65,6.467,2],
    [14.586,4.632,7.737,0],[11.226,23.137,8.67,1],[13.948,-8.364,8.276,0],
    [12.488,-23.718,10.129,1],[10.33,-12.442,6.143,3],[-11.979,-21.891,8.376,0],
    [7.739,20.204,7.847,0],[-11.983,5.111,6.009,2],[-14.829,18.774,8.342,3],
    [-11.886,-7.59,6.646,2],[-9.137,27.858,8.116,0],[10.684,30.477,9.311,1],
    [-26.081,6.201,7.622,3],[-25.776,18.683,7.377,2],[-26.219,-18.691,6.776,2]])tree(x,z,h,k)
  for(let k=0;k<36;k++){
    const x=rand(-28,45)
    tree(x,pick([-1,1])*rand(43,48),rand(7.73,13.376),pick([0,1,2]),true)
    tree(rand(36.863,44.718),rand(-43,43),rand(6,12.786),pick([0,1,2]),true)
  }
  for(let i=0;i<92;i++){
    const x=pick([-28.976,-15.881,-10.712,9.465,16.215,28.612])+rand(-.64,.622),z=rand(-33,34)
    if(abs(z)<3.832||cityDoors.some(({pos:[a,b]})=>Math.hypot(x-a,z-b)<3.591))continue
    drift(x,z,rand(.495,1.526),rand(.119,.449))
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
  function mesh(batch,title){
    if(!batch.p.length)return
    const g=new T.BufferGeometry()
    for(const [key,data,size] of [['position',batch.p,3],['color',batch.c,3],['uv',batch.uv,2],['lit',batch.lit,1]]){
      g.setAttribute(key,new T.Float32BufferAttribute(data,size))
    }
    g.setIndex(batch.index)
    g.computeVertexNormals()
    g.computeBoundingSphere()
    const m=new T.Mesh(g,material)
    m.name=title
    m.castShadow=true
    m.receiveShadow=true
    m.matrixAutoUpdate=false
    scene.add(m)
  }
  for(let [key,batch] of cells) mesh(batch,"Томск "+key)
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
  patches(shade,soft,0x27324d,.47)
  const glowMap=radial('glow')
  const pools=patches(halos.filter(h=>h[3]>2).map(([x,y,z])=>[[x,0,z],5.79,5.79,1,1,0]),soft,0xffb263,.25,true)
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
  const lights=billboards(halos.filter(h=>h[3]>2),glowMap,0xffb55d,true)
  const twinkles=billboards(halos.filter(h=>h[3]<=2),glowMap,0xffd696,true)
  twinkles.material.size=1.073
  // Chimney plumes drift above the roofs. A single dynamic point buffer
  // handles all four stacks, using the soft light mask for winter steam.
  const smoke=billboards(stacks.flatMap(p=>Array(7).fill(p)),glowMap,0xeee9dd)
  smoke.material.size=4.66
  const fumes=smoke.geometry.getAttribute('position')
  fumes.setUsage(T.DynamicDrawUsage)

  // Pigeons peck, step and launch from the square in a staggered wave.
  // All birds share the same batched geometry and motion clock.
  const flock=new T.InstancedMesh(new T.SphereGeometry(1,8,5),new T.MeshLambertMaterial(),8*9)
  flock.frustumCulled=false
  flock.name='Голуби'
  flock.castShadow=true
  flock.instanceMatrix.setUsage(T.DynamicDrawUsage)
  const tempColor=new T.Color()
  const birdStarts=Array.from({length:8},(_,j)=>[2.79+1.72*sin(j*2.38),-12.216+1.21*cos(j*2.38)])
  const birdBoxes=birdStarts.map(()=>new T.Box3())
  let feather=0
  function part(x,y,z,w,h,d,a,bank,tilt,c){
    dummy.rotation.set(tilt,a,bank,'YXZ')
    dummy.position.set(x,y,z)
    dummy.scale.set(w,h,d)
    dummy.updateMatrix()
    if(!flock.userData.palette)flock.setColorAt(feather,tempColor.set(c))
    flock.setMatrixAt(feather++,dummy.matrix)
  }
  scene.add(flock)

  function townLife(t,night01){
    for(let i=0;i<fumes.count;i++){
      const [x,y,z]=stacks[Math.floor(i/7)]
      const phase=(t*.207+i*.142857)%1
      fumes.setXYZ(i,x+2.882*phase*phase+.362*phase*sin(t*1.662+i*.621),y+phase*5.301,z+phase*.845)
    }
    fumes.needsUpdate=true
    smoke.material.opacity=.182-.094*night01
    feather=0
    flock.visible=night01<.9
    if(!flock.visible)return
    for(let i=0;i<birdStarts.length;i++){
      const [startX,startZ]=birdStarts[i]
      const stage=(t+39-i*.373)%39
      const flight=Math.max(0,(stage-23)/16),a=flight*TAU
      const height=sin(PI*flight)
      const pace=sin(stage*1.34+i*.53)
      const dir=flight>0?a:sin(stage*.69+i*2.27)*2.013
      const x=startX+(1-cos(a))*2.58+.21*sin(stage*1.77+i)*(1-height)
      const z=startZ+sin(a)*7.648+.198*pace*(1-height)
      const y=.156+height*6.291+abs(pace)*.011
      birdBoxes[i].min.set(x-.259,y-.157,z-.259)
      birdBoxes[i].max.set(x+.259,y+.248,z+.259)
      const fX=sin(dir),fZ=cos(dir)
      const peck=flight>0?0:Math.pow(Math.max(0,cos(stage*5+i)),4)
      const wing=flight>0?sin(stage*20.73)*1.117:0
      part(x,y,z,.089,.088,.174,dir,0,-.235+.718*peck,0x8292a9)
      part(x-.159*fX,y-.004,z-.159*fZ,.066,.032,.118,dir,0,.098,0x384354)
      part(x+.119*fX,y+.103-.139*peck,z+.119*fZ,.059,.073,.067,dir,0,0,0x286064)
      part(x+.151*fX,y+.178-.218*peck,z+.151*fZ,.06,.055,.063,dir,0,0,0x404d67)
      part(x+.221*fX,y+.171-.237*peck,z+.221*fZ,.026,.023,.046,dir,0,.114+.711*peck,0xb7906a)
      for(let s of sides){
        const span=flight>0?.088+.153*cos(wing):.072
        part(x+s*span*fZ,y+(flight>0?.154*sin(wing):.005),z-s*span*fX,flight>0?.194:.036,flight>0?.029:.071,flight>0?.093:.148,dir,s*wing,0,i%3===0?0xb4a699:0x60748f)
        part(x+s*.036*fZ,y-.087,z-s*.036*fX,.009,.067,.01,dir,0,0,0xa25836)
      }

    }
    flock.userData.palette=true
    flock.instanceMatrix.needsUpdate=true
  }

  function update(t,night01) {
    night.value=night01
    clock.value=t
    townLife(t,night01)
    wind.value=t
    pools.material.opacity=.004+.215*night01
    lights.material.opacity=.106+night01*.676
    twinkles.material.opacity=.047+night01*(.617+.092*sin(t*2.6))
    waterTime.value=t
  }
  update(0,0)
  return {boxes,scan,stops,update}
}
