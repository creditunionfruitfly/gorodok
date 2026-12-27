import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// Tomsk's reading room and teaching lab share a simple local coordinate system.
// The schematic, chalk drawing and pump plate use the same Cyrillic identifier.
export function createCampus(T,group,id,reveal = false) {
  const code = reveal ? 'Р-17' : '—'
  if (id!=='archive' && id!=='university') throw Error('Unknown campus interior '+id)
  const archive=id==='archive'
  const W=4.94,D=4.11,H=3.84,spawn=[0,1.4],boxes=[],items=[]
  const {PI,cos,sin,abs}=Math, turn=PI/2,sides=[-1,1]
  const dark=0x242331,ink=0x19232a,metal=0x414f57,tin=0x9eabaa,brass=0xd6a449,ochre=0xa67939
  const walnut=0x59372c,chestnut=0x91472d,mahogany=0x6a3023,parchment=0xf9d59a,ivory=0xf4e7c5
  const red=0xbb402c,blue=0x28628a,teal=0x166566,pine=0x25534c,glaze=0x288d65
  const batches=new Map(),textures=new Map(),updates=[]
  let seed=1082
  const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  const tint=(c,s=.81)=>new T.Color(c).multiplyScalar(s+(1-s)*rnd())
  function batch(name,opts={},basic=false) {
    const C=basic?T.MeshBasicMaterial:T.MeshLambertMaterial
    const material=new C({side:T.DoubleSide,vertexColors:true,...opts})
    batches.set(name,{material,geos:[]})
    return material
  }
  function canvas(name,w,h,paint,basic=false,extra={}) {
    let map=null
    if(typeof document!=='undefined'){
      const cv=document.createElement('canvas')
      cv.width=w;cv.height=h
      paint(cv.getContext('2d'),w,h)
      map=new T.CanvasTexture(cv)
      map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
    }
    return batch(name,{map,...extra},basic)
  }
  function texture(name,file,region){
    if(!textures.has(file)){
      const t=typeof document==='undefined'?null:new T.TextureLoader().load('./textures/'+file+'.webp')
      if(t){t.colorSpace=T.SRGBColorSpace;t.anisotropy=4}
      textures.set(file,t)
    }
    batch(name,{map:textures.get(file)})
    batches.get(name).region=region
  }
  batch('solid')
  batch('glow',{},true)
  texture('timber','cottage',[.514,.514,.471,.471])
  if(archive) texture('rug','cottage',[.005,.503,.49,.49])
  canvas('contact',96,96,c=>{
    const g=c.createRadialGradient(48,48,0,48,48,48)
    g.addColorStop(0,'#150d19bc');g.addColorStop(.58,'#130d1680');g.addColorStop(1,'#130d1600')
    c.fillStyle=g;c.fillRect(0,0,96,96)
  },true,{transparent:true,depthWrite:false})
  const shaft=batch('light',{transparent:true,depthWrite:false,opacity:.18,blending:T.AdditiveBlending},true)
  const unit=new T.BoxGeometry(),plane=new T.PlaneGeometry()
  const frame=new T.Matrix4(),paintColor=new T.Color()
  function place(x=0,z=0,yaw=0) { frame.makeRotationY(yaw).setPosition(x,0,z) }
  const transform=(x,y,z)=>new T.Vector3(x,y,z).applyMatrix4(frame)
  function coords(x,z){ const p=transform(x,0,z);return [p.x,p.z] }
  function extent(w,d){
    const m=frame.elements
    return [abs(w*m[0])+abs(d*m[8]),abs(w*m[2])+abs(d*m[10])]
  }
  function obstacle(x,z,w,d) {
    const [px,pz]=coords(x,z),[width,depth]=extent(w,d)
    boxes.push({x:px,z:pz,w:width,d:depth})
  }
  function target(key,word,x,y,z,w,h,d,sx,sz) {
    const [a,b]=extent(w,d)
    items.push({id:key,word,pos:coords(sx,sz),at:transform(x,y,z).toArray(),size:[a,h,b]})
  }
  function add(g,x,y,z,color,mat='solid',rx=0,ry=0,rz=0) {
    if(g.index)g=g.toNonIndexed()
    g.rotateX(rx);g.rotateY(ry);g.rotateZ(rz)
    const {position,uv,normal}=g.attributes
    const c=new Float32Array(position.count*3),b=batches.get(mat)
    paintColor.set(color)
    for(let j=0;j<position.count;j++){
      const l=1+.175*Math.min(normal.getY(j),0)
      paintColor.toArray(c,j*3)
      for(let k=0;k<3;k++) c[j*3+k]*=l
      if(b.region){
        const [u,v,w,h]=b.region
        uv.setXY(j,u+w*uv.getX(j),v+h*uv.getY(j))
      }
    }
    g.setAttribute('color',new T.BufferAttribute(c,3))
    b.geos.push(g.translate(x,y,z).applyMatrix4(frame))
  }
  const box=(x,y,z,w,h,d,c,m,...r)=>add(unit.clone().scale(w,h,d),x,y,z,c,m,...r)
  const card=(x,y,z,w,h,m,c=0xffffff,rx=0)=>add(plane.clone().scale(w,h,1),x,y,z,c,m,rx)
  const flat=(x,y,z,w,d,m,c=0xffffff,ry=0)=>add(plane.clone().scale(w,d,1),x,y,z,c,m,-turn,ry)
  const drum=(x,y,z,b,t,h,c,rx=0,rz=0,m='solid',n=12)=>add(new T.CylinderGeometry(t,b,h,n),x,y,z,c,m,rx,0,rz)
  const ring=(x,y,z,r,d,c)=>add(new T.TorusGeometry(r,d,5,22),x,y,z,c)
  const shadow=(x,z,w,d,y=.014)=>flat(x,y,z,w*1.51,d*1.55,'contact')
  function light(x,y,z,c,power,range){
    const l=new T.PointLight(c,power,range,1.58)
    l.position.copy(transform(x,y,z));group.add(l)
    return l
  }
  function trim(x,y,z,w,h,s,c){
    for(const k of sides) {
      box(x+k*(w-s)/2,y,z,s,h,s,c)
      box(x,y+k*(h-s)/2,z,w-2*s,s,s,c)
    }
  }
  function sign(str,x,y,z,w,h,bg='#254a42',fg='#ffeecc',size=67) {
    if(!batches.has(str))canvas(str,512,128,(c)=>{
      c.fillStyle=bg;c.fillRect(0,0,512,128);c.strokeStyle=fg;c.lineWidth=3;c.strokeRect(8,8,496,112)
      c.fillStyle=fg;c.font='bold '+size+'px Georgia, serif';c.textAlign='center';c.textBaseline='middle'
      c.fillText(str,256,68,466)
    })
    card(x,y,z,w,h,str)
  }
  function finish(){
    for(const [name,{geos,material}] of batches) {
      if(!geos.length){material.dispose();continue}
      const mesh=new T.Mesh(mergeGeometries(geos),material)
      mesh.name=id+' / '+name
      group.add(mesh)
      for(const geometry of geos)geometry.dispose()
    }
    unit.dispose();plane.dispose()
    const update=(time,night=0)=>updates.forEach(f=>f(time,night))
    update(0)
    return {spawn,boxes,items,update}
  }

  // An unbroken snow skyline is visible behind the window mullions.
  const panorama=canvas('windows',1536,512,(c,w,h)=>{
    const sky=c.createLinearGradient(0,0,0,h)
    sky.addColorStop(0,'#7ba6c8');sky.addColorStop(.56,archive?'#ffe4bd':'#eae4dc')
    sky.addColorStop(1,'#c4d2d9')
    c.fillStyle=sky;c.fillRect(0,0,w,h)
    c.fillStyle='#fff0be';c.beginPath();c.arc(396,204,55,0,PI*2);c.fill()
    for(let x=0;x<w;x+=25){
      c.fillStyle='#6e819480';c.fillRect(x,290-rnd()*104,30,240)
    }
    for(let x=-50;x<w;x+=148){
      const b=261+rnd()*68
      c.fillStyle=['#ac8671','#998a81','#af9a7e','#977764'][Math.floor(rnd()*4)]
      c.fillRect(x,b,143,220)
      for(let r=0;r<3;r++)for(let k=0;k<5;k++){
        c.fillStyle='#decdb3';c.fillRect(x+6+k*27,b+12+r*63,22,39)
        c.fillStyle=rnd()<.13?'#ffdc96':'#61788c';c.fillRect(x+9+k*27,b+15+r*63,16,34)
      }
      c.fillStyle='#577086';c.fillRect(x-2,b-12,148,14)
      c.fillStyle='#eef6fb';c.fillRect(x-2,b-20,148,13)
    }
    for(const x of [650,1360]){
      c.fillStyle='#536882';c.fillRect(x-27,166,54,147)
      c.fillStyle='#faf1d5';c.fillRect(x-25,167,50,135)
      c.fillStyle='#315662';c.beginPath();c.moveTo(x-33,167);c.lineTo(x,58);c.lineTo(x+33,167);c.fill()
      c.fillRect(x-7,199,14,29);c.fillRect(x-2,30,4,45)
    }
    for(let i=0;i<19;i++) {
      const x=rnd()*w
      c.strokeStyle='#435269';c.lineWidth=5
      c.beginPath();c.moveTo(x,h);c.lineTo(x+15,191);c.stroke()
      for(let j=0;j<10;j++){
        const y=195+rnd()*246,dx=(rnd()-.5)*167
        c.beginPath();c.moveTo(x+(h-y)*.047,y);c.lineTo(x+dx,y-rnd()*133-14)
        c.lineWidth=1+rnd()*2;c.stroke()
      }
    }
    c.fillStyle='#eeeeff'
    for(let i=0;i<711;i++)c.fillRect(w*rnd(),h*rnd(),2,2)
  },true)
  group.add(new T.HemisphereLight(archive?0xffeddb:0xeaf5ff,0xc7ada5,archive?1.44:1.69))
  const west=light(-W+1.16,2.62,-.05,0xc6e5ff,9,8)
  updates.push((t,n)=>{
    panorama.color.setRGB(1-.74*n,1-.668*n,1-.439*n)
    west.intensity=9-5*n;shaft.opacity=.225-.174*n
  })
  // Wainscot, coffered ceiling, window wall and radiators.
  flat(0,H,0,2*W,2*D,'solid',ivory)
  flat(0,-.012,0,2*W,2*D,'solid',ink)
  const cols=archive?6:14,rows=archive?10:12
  for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
    const w=W*2/cols,d=D*2/rows
    flat(-W+w*(i+.5),0,-D+d*(j+.5),w-.005,d-.005,archive?'timber':'solid',
      tint(archive?0xdfd2c3:(i+j)%2?0x858b8c:0x9da19d))
  }
  for(const side of sides){
    obstacle(side*(W+.09),0,.18,2*D+.36)
    obstacle(0,side*(D+.09),2*W,.18)
  }
  for(const [x,z,a,L] of [[0,-D,0,W],[W,0,-turn,D],[0,D,PI,W],[-W,0,turn,D]]){
    place(x,z,a)
    card(0,H/2,0,2*L,H,'solid',archive?0xd39f6b:0xe3e4cc)
    box(0,.727,.026,2*L,1.455,.055,archive?walnut:0x629c95)
    box(0,1.451,.05,2*L,.067,.116,archive?brass:pine)
    box(0,.105,.059,2*L,.21,.123,archive?mahogany:metal)
    if(archive){
      for(let j=0;j<8;j++){
        const center=-L+(j+.5)*L/4
        box(center,.8,.063,L/4-.17,1.05,.052,0xb68961,'timber')
        trim(center,.8,.095,L/4-.167,1.056,.044,ochre)
      }
    }
    for(let j=0;j<3;j++)box(0,H-.086-j*.069,.063,2*L,.107,.274-j*.069,j===1?(archive?ochre:0xb8b6a8):ivory)
    shadow(0,.074,2*L,.704)
  }
  place()
  for(let i=-2;i<=2;i++) {
    box(0,H-.04,i*1.92,2*W,.1,.138,archive?parchment:tin)
    if(archive)box(i*2.2,H-.046,0,.143,.108,2*D,parchment)
  }
  place(-W,0,turn)
  const winW=2*D-.864
  card(0,2.272,.137,winW,2.217,'windows')
  for(let i=-2;i<=2;i++){
    const x=i*winW/5,w=winW/5
    trim(x,2.264,.175,w,2.334,.094,archive?ivory:tin)
    box(x,2.297,.208,.041,2.174,.069,ivory)
    box(x,2.646,.219,w,.069,.068,ivory)
    box(x,1.087,.189,w,.105,.365,ivory)
    for (let j=-4;j<=4;j++)box(x+j*.122,.636,.176,.084,.69,.131,0xdacdb8)
    for(const s of sides)box(x,.647+s*.262,.167,1.553,.079,.109,0xb9b3a2)
    for(const k of sides)for(const j of [0,1]){
      flat(x+k*.328-.335*j,.019,1.182+j*1.267,.55,1.13,'light',0xffe0b4,-.282)
    }
  }
  obstacle(0,.184,winW,.41)
  const radX=archive?0:winW/5
  target('radiator','радиатор',radX,.637,.233,1.16,.701,.296,radX,1.303)
  target('sky','окно',1.513,2.205,.179,1.431,2.121,.243,1.513,1.345)
  place(0,D,PI)
  box(0,1.23,.115,1.787,2.46,.207,walnut)
  for(const s of sides){
    box(s*.385,1.165,.211,.735,2.306,.064,archive?0xb38059:0x526e66,archive?'timber':'solid')
    for(const y of [.62,1.73])trim(s*.385,y,.255,.592,.889,.031,archive?ochre:ivory)
    box(s*.156,1.124,.321,.033,.438,.054,brass)
  }
  trim(0,1.228,.224,1.814,2.531,.104,archive?brass:pine)
  sign('ВЫХОД',0,1.91,.283,.75,.191)
  target('exit','дверь',0,1.229,.221,1.672,2.476,.251,0,.819)
  place()

  function desk(x,z,w,d,h=.811) {
    obstacle(x,z,w,d);shadow(x,z,w,d,.021)
    box(x,h-.051,z,w,.101,d,archive?0xb59475:0xfad69d,'timber')
    box(x,h-.156,z,w-.078,.127,d-.071,archive?walnut:metal)
    for(const s of sides)for(const a of sides){
      const px=x+s*(w/2-.11),pz=z+a*(d/2-.105)
      box(px,(h-.175)/2,pz,.085,h-.175,.086,archive?walnut:metal)
      box(px,.052,pz,.095,.095,.095,archive?brass:ink)
    }
  }
  function chair(x,z) {
    obstacle(x,z,.499,.493);shadow(x,z,.565,.544,.026)
    box(x,.461,z,.484,.082,.443,archive?pine:0x965b37)
    for(const s of sides) {
      for(const a of sides)box(x+s*.181,.207,z+a*.174,.044,.425,.046,archive?walnut:metal)
      box(x+s*.184,.688,z+.192,.048,.583,.052,archive?walnut:metal)
    }
    box(x,.868,z+.226,.469,.254,.054,archive?chestnut:0xa1613c)
  }
  function paper(x,y,z,n) {
    for(let i=0;i<n;i++){
      const a=x+rnd()*.04,b=y+i*.048
      box(a,b+.021,z,.324,.041,.232,parchment)
      box(a,b+.043,z,.334,.008,.246,i%2?walnut:red)
    }
    flat(x,y+n*.048+.002,z,.164,.068,'solid',ivory)
  }
  function lamp(x,y,z) {
    drum(x,y+.027,z,.139,.091,.052,brass)
    drum(x,y+.235,z,.023,.019,.421,brass)
    box(x,y+.443,z,.472,.028,.033,ochre)
    drum(x,y+.456,z+.033,.106,.107,.407,glaze,0,turn,'solid',18)
    box(x,y+.391,z+.042,.42,.05,.217,0x127955)
    box(x,y+.365,z+.041,.384,.016,.176,0xffe195,'glow')
    box(x+.167,y+.295,z+.042,.007,.154,.008,brass)
  }
  function shelves(x,z,w,columns) {
    obstacle(x,z,w,.558);shadow(x,z,w,.814)
    box(x,1.58,z-.238,w,3.16,.062,ink)
    for(let j=0;j<=columns;j++)box(x-w/2+j*w/columns,1.513,z,.095,3.028,.534,walnut)
    for(let k=0;k<=7;k++){
      const y=.124+k*.414
      box(x,y,z,w+.068,.067,.543,mahogany)
      box(x,y+.009,z+.272,w+.068,.024,.018,ochre)
      if(k===7)break
      const room=(w/columns-.117)
      for(let j=0;j<columns;j++){
        const center=x-w/2+w/columns*(j+.5)
        if((j+k*3)%4===1 || k===0){
          for(const s of sides){
            const u=center+s*room*.24
            box(u,y+.183,z,room*.452,.293,.427,tint(0xba8c61))
            box(u,y+.325,z,room*.47,.032,.442,0x765441)
            box(u,y+.203,z+.225,.202,.073,.012,parchment)
            box(u,y+.126,z+.226,.122,.021,.022,dark)
          }
        } else {
          const count=10+Math.floor(rnd()*5)
          for(let i=0;i<count;i++){
            const a=center-room*.5+room/count*(i+.5)
            const color=[0x914a2a,0x61534d,0x27404b,0x6e2925,0x325b57,0x9b7549][Math.floor(6*rnd())]
            const height=.249+rnd()*.109,b=z+.196+.057*rnd()
            box(a,y+.032+height*.5,b-.146,room/count-.005,height,.292,color)
            card(a,y+.089,b+.002,room/count-.015,.013,'solid',brass)
            card(a,y+height-.021,b+.002,room/count-.015,.027,'solid',parchment)
          }
        }
      }
    }
    box(x,3.096,z,w+.144,.131,.632,walnut)
    box(x,3.176,z,w+.186,.038,.645,brass)
  }
  // The punched archive sheet shows the same pump and pipe colors as the
  // lab's circulation loop. Its identifier is repeated on the machine itself.
  function plan(wall) {
    const key=wall?'blackboard':'drawing'
    canvas(key,1400,wall?600:924,(c,w,h)=>{
      const bg=wall?'#20453f':'#164775',text=wall?'#e3efe4':'#d4f0fc'
      const hot=wall?'#ffab8b':'#ffb596',cool='#79ddfd',yellow='#ffe793'
      c.fillStyle=bg;c.fillRect(0,0,w,h)
      c.fillStyle=wall?'#97d4af0d':'#a9dcfc1c'
      for(let x=0;x<w;x+=28)c.fillRect(x,0,1,h)
      for(let y=0;y<h;y+=28)c.fillRect(0,y,w,1)
      for(let i=0;i<7000;i++)c.fillRect(rnd()*w,rnd()*h,1+rnd()*4,1)
      function textAt(str,x,y,size,color=text,font='Arial') {
        c.fillStyle=color;c.font='bold '+size+'px '+font
        c.textAlign='center';c.fillText(str,x,y)
      }
      function line(points,color=text,size=4) {
        c.beginPath()
        points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y))
        c.strokeStyle=color;c.lineWidth=size;c.stroke()
      }
      function rect(x,y,r,s,color=text){
        c.strokeStyle=color;c.lineWidth=4;c.strokeRect(x,y,r,s)
      }
      if(!wall){
        rect(17,17,w-34,h-34);rect(29,29,w-58,h-58)
        textAt('ТОМСК    /    ГОРОДСКОЙ АРХИВ',700,96,43)
      }
      const titleY=wall?96:183
      textAt('ТЕПЛОВАЯ СЕТЬ',700,titleY,wall?64:66,yellow,'Georgia')
      const y=titleY+(wall?179:260)
      const bottom=y+(wall?122:164)
      line([[232,y],[1094,y]],hot,10)
      line([[225,bottom],[1094,bottom]],cool,10)
      for(const x of [444,954]){
        line([[x-26,y-16],[x,y],[x-26,y+16]],hot,8)
        line([[x,bottom-16],[x-26,bottom],[x,bottom+16]],cool,8)
      }
      const house=(x,label,base)=>{
        c.fillStyle=bg;c.fillRect(x-102,y-63,204,bottom-y+91)
        rect(x-102,y-63,204,bottom-y+91)
        line([[x-120,y-63],[x,y-133],[x+120,y-63]],text,5)
        for(let i=0;i<3;i++){
          if(base)line([[x-67+i*48,y+52],[x-41+i*48,y+12],[x-55+i*48,y-4],[x-29+i*48,y-33]],yellow,6)
          else rect(x-78+i*54,y-11,36,53)
        }
        textAt(label,x,bottom+86,wall?39:43)
      }
      house(194,'ЦЕНТР',true);house(1190,'ШКОЛА',false)
      c.beginPath();c.arc(700,y,64,0,2*PI);c.fillStyle=bg;c.fill()
      c.lineWidth=8;c.strokeStyle=yellow;c.stroke()
      line([[669,y+37],[747,y],[669,y-37],[669,y+37]],yellow,7)
      if(!wall){
        textAt('НАСОС',700,y-97,44)
        c.fillStyle=yellow;c.fillRect(524,bottom-50,352,149)
        textAt(code,700,bottom+67,123,bg)
        rect(45,765,1310,106)
        line([[444,765],[444,871]]);line([[949,765],[949,871]])
        textAt('ФОНД  7',240,832,41);textAt('ОПИСЬ  3',700,832,41)
        textAt(reveal ? 'ЛИСТ  17' : 'ЛИСТ  —',1165,832,41)
      } else {
        textAt('ПОДАЧА',465,y-51,34,hot)
        textAt('ОБРАТНАЯ ЛИНИЯ',700,bottom+78,33,cool)
        textAt('НАСОС',700,y-88,33,text)
      }
    },true)
    return key
  }
  if(archive){
    // Reading hall. Blue paper on the central easel is visible from the door.
    for(const x of [-2.87,0,2.87]){
      drum(x,3.492,-.715,.025,.025,.711,ochre)
      drum(x,3.172,-.715,.263,.065,.154,walnut)
      drum(x,3.012,-.715,.19,.286,.21,0xffdc99,0,0,'glow',16)
      drum(x,2.884,-.715,.041,.202,.094,brass)
    }
    light(0,2.78,-.732,0xffdfa7,6.21,7.75)
    light(3.64,2.139,-.25,0xffcc98,4.626,6)
    light(-1.4,1.269,-.479,0xffba61,1.616,2.234)
    flat(.057,.011,.166,4.54,5.862,'rug')
    for(const s of sides)shelves(2.921*s,-D+.344,3.532,3)
    box(0,1.69,-D+.203,1.988,3.383,.254,mahogany)
    trim(0,1.721,-D+.33,1.816,3.16,.041,brass)
    // Wooden catalogue drawers with label holders and brass handles.
    for(let j=0;j<7;j++)for(let k=-1;k<=1;k++){
      const x=k*.545,y=.361+j*.307
      box(x,y,-D+.36,.511,.277,.083,tint(0xac6041))
      box(x,y+.047,-D+.414,.26,.094,.022,brass)
      card(x,y+.047,-D+.43,.229,.066,'solid',ivory)
      box(x,y-.051,-D+.449,.126,.026,.088,ink)
    }
    sign('КАТАЛОГ',0,2.637,-D+.385,1.292,.312,'#2c4744')
    target('catalogue','каталог',0,1.283,-D+.391,1.63,2.118,.271,0,-D+1.308)
    target('books','фонд',-2.58,1.67,-D+.51,1.114,1.787,.456,-2.58,-D+1.36)
    place(W-.442,0,-turn)
    shelves(-1.958,0,3.259,3);shelves(1.67,0,3.353,3)
    target('case','шкаф',.266,1.413,.212,1.435,2.64,.28,.266,1.308)
    place()
    desk(0,-.488,3.829,1.303,.89)
    flat(0,.893,-.467,2.754,1.045,'solid',pine)
    for(const x of [-1.424,1.424])lamp(x,.891,-.632)
    paper(-1.147,.895,-.169,4)
    paper(1.317,.895,-.16,2)
    target('pile','папка',-1.139,.994,-.161,.355,.228,.283,-1.186,.886)
    target('lamp','лампа',1.419,1.216,-.616,.523,.611,.287,1.491,.871)
    const tilt=-.371
    box(0,1.37,-.514,1.554,1.047,.061,walnut,'solid',tilt)
    card(0,1.382,-.479,1.498,.982,plan(false),0xffffff,tilt)
    box(0,.931,-.304,1.667,.076,.113,brass)
    for(const s of sides) {
      box(.609*s,1.286,-.871,.055,.829,.057,ochre,'solid',.27)
      box(.549*s,1.835,-.626,.078,.078,.055,brass,'solid',tilt)
      box(.934*s,.687,.108,.056,.519,.095,brass)
    }
    target('plans','чертёж',0,1.366,-.474,1.606,1.069,.437,0,.817)
    for(const s of sides) {
      desk(s*2.698,2.107,2.078,.897)
      flat(s*2.698,.813,2.094,1.262,.743,'solid',pine)
      lamp(s*3.354,.812,1.991)
      chair(s*2.501,2.894)
      paper(s*2.359,.814,2.096,2)
    }
    target('reading','книга',-2.363,.896,2.071,.36,.133,.314,-2.363,1.034)
    place(0,D,PI)
    sign('ЧИТАЛЬНЫЙ ЗАЛ',2.478,2.252,.211,1.693,.387)
    place()
  } else {
    // The university lab has a cutaway heating circuit on the demonstration
    // bench. Red is the supply pipe and blue carries the cooler return flow.
    for(const x of [-2.522,0,2.522])for(const z of [-1.942,1.657]){
      for(const s of sides)box(x+s*.769,3.535,z,.024,.606,.03,metal)
      box(x,3.246,z,1.992,.11,.367,metal)
      for(const s of sides)box(x,3.178,z+s*.097,1.857,.048,.076,0xffffe8,'glow')
    }
    light(-1.492,2.87,-1.132,0xf5f8ff,6.4,7.575)
    light(2.799,2.876,.275,0xfff2d6,7,7.627)
    light(-.097,2.196,1.139,0xffe1b6,4.13,5.1)
    box(0,2.189,-D+.184,5.096,2.273,.154,pine)
    card(0,2.189,-D+.269,4.962,2.124,plan(true))
    trim(0,2.189,-D+.289,5.116,2.268,.087,metal)
    box(0,1.035,-D+.328,5.236,.044,.273,tin)
    for(let i=0;i<3;i++)box(-1.832+i*.153,1.081,-D+.365,.106,.022,.027,ivory)
    target('board','схема',0,2.182,-D+.254,4.829,2.122,.166,0,-D+1.129)
    function gauge(x,y,z){
      drum(x,y,z,.152,.152,.103,metal,turn,0,'solid',22)
      drum(x,y,z+.056,.128,.128,.013,ivory,turn,0,'solid',22)
      for(let j=-4;j<=4;j++){
        const a=j*.397
        box(x+.105*sin(a),y+.105*cos(a),z+.065,.009,.025,.005,j>2?red:ink,'solid',0,0,-a)
      }
      box(x+.023,y+.031,z+.071,.011,.111,.009,red,'solid',0,0,-.61)
      drum(x,y,z+.076,.018,.018,.015,dark,turn)
    }
    function valve(x,y,z,c) {
      box(x,y+.11,z,.044,.201,.045,metal)
      ring(x,y+.235,z,.099,.017,c)
      drum(x,y+.235,z,.028,.028,.045,brass,turn)
      for(const a of [0,turn])box(x,y+.235,z,.013,.189,.016,c,'solid',0,0,a)
    }
    for(const s of sides) {
      const x=s*3.553
      box(x,1.208,-D+.465,1.388,2.417,.653,metal)
      box(x,1.229,-D+.818,1.288,2.249,.071,tin)
      for(const k of sides)gauge(x+k*.282,1.921,-D+.864)
      for(let j=0;j<5;j++) {
        drum(x+(j-2)*.217,1.516,-D+.884,.062,.062,.081,dark,turn)
        drum(x+(j-2)*.217,1.41,-D+.884,.021,.021,.033,j===4?0x6df1bd:0xffbc57,turn,0,'glow')
      }
      for(let j=0;j<11;j++)box(x,.254+j*.073,-D+.862,.945,.026,.022,metal)
      obstacle(x,-D+.422,1.483,.929)
    }
    target('meter','давление',-3.516,1.87,-D+.912,1.043,.754,.251,-3.516,-D+1.85)
    // Leave the front left bay open for access to the meters.
    for(const s of sides)for(const k of [0,1,2]) {
      if(s===-1 && k===0)continue
      const x=s*3.497,z=-1.518+k*1.875
      desk(x,z,1.672,.798)
      chair(x,z+.617)
      flat(x,.817,z,.459,.321,'solid',ivory)
      box(x,.824,z,.009,.009,.328,ink)
      for(let j=0;j<8;j++)flat(x+.112,.819,z-.124+j*.031,.174,.005,'solid',metal)
      box(x-.329,.829,z,.021,.02,.239,blue,'solid',0,.419)
      if(k===0)paper(x+.524,.814,z,3)
    }
    target('workbook','тетрадь',3.497,.827,.357,.49,.119,.373,2.124,.736)
    target('student','стул',-3.497,.536,2.852,.579,1.057,.52,-2.365,3.125)
    desk(0,-.597,3.14,1.312,.842)
    box(0,.896,-.528,3.115,.093,.932,0x22354a)
    for(let i=-2;i<=2;i++){
      box(i*.723,.962,-.557,.148,.085,.915,tin)
      for(const s of sides) drum(i*.723,.998,-.557+s*.37,.033,.033,.041,metal)
    }
    const pipeY=1.363
    // The motor's fins, bearing housing and pump flange run along X.
    const shaft=(x,y,z,r,l,c)=>drum(x,y,z,r,r,l,c,0,turn,'solid',20)
    shaft(-.783,pipeY,-.55,.289,.82,teal)
    for(let j=0;j<15;j++){
      const a=j*PI*2/15
      box(-.808,pipeY+.279*cos(a),-.55+.279*sin(a),.652,.093,.021,0x387f7e,'solid',a)
    }
    for(const x of [-1.175,-.388])shaft(x,pipeY,-.55,.32,.076,pine)
    shaft(-1.266,pipeY,-.55,.273,.11,metal)
    shaft(-.232,pipeY,-.55,.12,.267,brass)
    for(const x of [-.906,-.588,.29])box(x,1.082,-.554,.14,.242,.519,metal)
    const rotorX=.282
    drum(rotorX,pipeY,-.586,.429,.429,.554,blue,turn,0,'solid',32)
    drum(rotorX,pipeY,-.307,.368,.368,.083,0x22354a,turn,0,'solid',32)
    drum(rotorX,pipeY,-.257,.307,.307,.057,0x317e9b,turn,0,'solid',32)
    for(let j=0;j<12;j++){
      const a=j*PI/6
      drum(rotorX+.34*cos(a),pipeY+.34*sin(a),-.255,.028,.028,.046,tin,turn,0,'solid',6)
    }
    drum(rotorX,pipeY,-.197,.164,.164,.113,metal,turn,0,'solid',24)
    drum(rotorX,pipeY,-.125,.093,.093,.064,brass,turn)
    shaft(1.087,pipeY,-.583,.089,.913,blue)
    drum(1.502,1.655,-.586,.085,.085,.735,blue)
    drum(.482,1.862,-.688,.086,.086,.649,red)
    shaft(-.463,2.121,-.691,.088,2.025,red)
    drum(-1.417,1.625,-.694,.084,.084,1.018,red)
    for(const x of [-1.219,-.718,-.159,.297])shaft(x,2.12,-.693,.111,.044,tin)
    for(const x of [.788,1.306])shaft(x,pipeY,-.583,.119,.051,brass)
    box(1.492,2.023,-.576,.061,.294,.067,metal)
    gauge(1.497,2.176,-.577)
    valve(1.07,pipeY,-.572,red)
    box(-.816,1.374,-.216,.679,.287,.056,ink)
    sign(code,-.816,1.377,-.182,.644,.254,'#ffce68','#102130',105)
    sign('СЕТЕВОЙ НАСОС',0,.683,.045,1.745,.222,'#1d3737')
    target('verify','насос',-.236,1.466,-.467,2.367,1.077,.903,-.205,.973)
    target('valve','вентиль',1.114,1.592,-.543,.396,.576,.374,1.334,.93)
    place(W-.082,.07,-turn)
    for(const s of sides){
      const y=2.363+s*.195
      shaft(0,y,.146,.062,7.853,s>0?red:blue)
      for(let j=-3;j<=3;j++)shaft(j,y,.146,.081,.072,tin)
    }
    place()
  }
  return finish()
}
