// Four walkable rooms in metres. The entry is always on the south wall.
// Structural geometry is baked into a single mesh per material at room load.
export function createInvestigation(T, group, id) {
  const museum=id==='museum',old=id==='old',library=id==='library',bunker=id==='bunker'
  if(!(museum||old||library||bunker)) throw Error('Unknown investigation room '+id)
  const {sin,cos,PI,abs}=Math, tau=PI*2, sides=[-1,1]
  const W=museum?4.35:old?3.46:4, D=museum?3.85:3.54, H=museum?3.92:old?3.03:3.28
  const spawn=[0,D-1.86], boxes=[],items=[],ticks=[], batches=new Map(),materials=new Map()
  const ink=0x211e2b, ebony=0x412c2e,wood=0xa36340,oak=0x84412d,brass=0xd6a254,cream=0xffe5b5
  const white=0xf1eddb,snow=0xe1f2ff,steel=0x647787,iron=0x354354,navy=0x243143,tin=0xa1afbf
  const amber=0xffbc5f,teal=0x34857e,red=0xc04530,swatches=[0x784239,0x385d65,0x974632,0x3f4355,0x785044,0xa2784d]
  let seed=1753
  const rand=()=>((seed=Math.imul(seed,16807)>>>0)/4294967296)
  const one=list=>list[Math.floor(rand()*list.length)]
  const vary=(c,l=.8)=>new T.Color(c).multiplyScalar(l+rand()*(1-l))
  const stage=(key,cfg={},lit=false)=>{
    const opts={side:T.DoubleSide,vertexColors:true,...cfg}
    const mat=lit?new T.MeshBasicMaterial(opts):new T.MeshLambertMaterial(opts)
    materials.set(key,mat)
    return mat
  }
  const loader=new T.TextureLoader()
  function texture(path) {
    if(typeof document==='undefined')return null
    const t=loader.load('./'+path+'.webp')
    t.colorSpace=T.SRGBColorSpace
    t.anisotropy=4
    return t
  }
  function paint(name,w,h,draw,lit=false,alpha=false){
    let map=null
    if(typeof document!=='undefined') {
      const cv=document.createElement('canvas')
      cv.width=w;cv.height=h
      draw(cv.getContext('2d'),w,h)
      map=new T.CanvasTexture(cv)
      map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
    }
    return stage(name,{map,transparent:alpha,depthWrite:!alpha},lit)
  }
  stage('solid')
  stage('glow',{},true)
  stage('glass',{transparent:true,opacity:.105,depthWrite:false},true)
  stage('detail',{map:texture('textures/taiga-detail')})
  paint('ao',128,128,c=>{
    const g=c.createRadialGradient(64,64,0,64,64,64)
    g.addColorStop(0,'rgba(9,5,11,.73)')
    g.addColorStop(.56,'rgba(8,6,22,.4)')
    g.addColorStop(1,'rgba(8,6,22,0)')
    c.fillStyle=g;c.fillRect(0,0,128,128)
  },true,true)
  let cx=0,cz=0,ca=1,sa=0
  function place(x=0,z=0,ang=0){cx=x;cz=z;ca=cos(ang);sa=sin(ang)}
  const transform=([x,y,z])=>[cx+ca*x+sa*z,y,cz+ca*z-sa*x]
  function block(x,z,w,d){
    const [u,,v]=transform([x,0,z])
    boxes.push({x:u,z:v,w:abs(ca*w)+abs(sa*d),d:abs(sa*w)+abs(ca*d)})
  }
  function item(key,word,x,y,z,w,h,d,px,pz) {
    const [a,,b]=transform([px,0,pz])
    items.push({id:key,word,pos:[a,b],at:transform([x,y,z]),size:[abs(w*ca)+abs(d*sa),h,abs(w*sa)+abs(d*ca)]})
  }
  function point(x,y,z,color,power,distance,decay=1.6) {
    const l=new T.PointLight(color,power,distance,decay)
    l.position.set(...transform([x,y,z]));group.add(l)
    return l
  }
  const color=new T.Color()
  const tiles={plank:[.505,.505,.49,.49],brick:[.505,.005,.49,.49],rock:[.005,.505,.49,.49]}
  const uvs=[[0,0],[1,0],[1,1],[0,1]]
  function face(points,c,t='solid',shade=1,crop) {
    const tile=tiles[t]
    if(tile)t='detail'
    if(!batches.has(t))batches.set(t,{p:[],c:[],u:[],i:[]})
    const b=batches.get(t),n=b.p.length/3
    const [left,bottom,w,h]=crop||tile||[0,0,1,1]
    color.set(c)
    points.forEach((v,i)=>{
      const s=i<2?shade:1
      b.p.push(...transform(v));b.c.push(color.r*s,color.g*s,color.b*s)
      b.u.push(left+uvs[i][0]*w,bottom+uvs[i][1]*h)
    })
    b.i.push(n,n+1,n+2)
    if(points.length===4)b.i.push(n,n+2,n+3)
  }
  function panel(x,y,z,w,h,c,t,uv){
    const l=x-w/2,r=x+w/2,b=y-h/2,a=y+h/2
    face([[l,b,z],[r,b,z],[r,a,z],[l,a,z]],c,t,1,uv)
  }
  function flat(x,y,z,w,d,c,t,angle=0,uv) {
    const p=(a,b)=>[x+a*w*cos(angle)+b*d*sin(angle),y,z+b*d*cos(angle)-a*w*sin(angle)]
    face([p(-.5,.5),p(.5,.5),p(.5,-.5),p(-.5,-.5)],c,t,1,uv)
  }
  const shade=(x,z,w,d,y=.008)=>flat(x,y,z,w*1.46,d*1.48,0xffffff,'ao')
  function box(x,y,z,w,h,d,c,t='solid'){
    const l=x-w/2,r=x+w/2,u=y+h/2,v=y-h/2,f=z+d/2,b=z-d/2
    const A=[l,v,f],B=[r,v,f],C=[r,v,b],E=[l,v,b],F=[l,u,f],G=[r,u,f],J=[r,u,b],K=[l,u,b]
    face([A,B,G,F],c,t,.75);face([B,C,J,G],c,t,.71);face([C,E,K,J],c,t,.75)
    face([E,A,F,K],c,t,.71);face([F,G,J,K],c,t);face([E,C,B,A],c,t,.68)
  }
  function rod(a,b,w,c,d=w) {
    const end=new T.Vector3(...b).sub(new T.Vector3(...a)).normalize()
    const x=new T.Vector3().crossVectors(end,abs(end.z)>.95?new T.Vector3(0,1,0):new T.Vector3(0,0,1)).normalize()
    const z=new T.Vector3().crossVectors(x,end).normalize()
    const rect=(v,s)=>v.map((e,i)=>e+w*x.getComponent(i)*s[0]/2+d*z.getComponent(i)*s[1]/2)
    const ps=[[-1,1],[1,1],[1,-1],[-1,-1]],start=ps.map(p=>rect(a,p)),stop=ps.map(p=>rect(b,p))
    for(let i=0;i<4;i++)face([start[i],start[(i+1)%4],stop[(i+1)%4],stop[i]],c,'solid',.86)
    face(start.reverse(),c);face(stop,c)
  }
  function cyl(x,y,z,r,R,h,c,n=12,t='solid'){
    const p=(i,k,s)=>[x+sin(tau*i/n)*k,y+s*h/2,z+cos(tau*i/n)*k]
    for(let i=0;i<n;i++) {
      face([p(i,r,-1),p(i+1,r,-1),p(i+1,R,1),p(i,R,1)],c,t,.76)
      face([[x,y+h/2,z],p(i,R,1),p(i+1,R,1)],c,t)
      face([[x,y-h/2,z],p(i+1,r,-1),p(i,r,-1)],c,t)
    }
  }
  function dial(x,y,z,r,c,n=16,t='solid') {
    const p=i=>[x+cos(tau*i/n)*r,y+sin(tau*i/n)*r,z]
    for(let i=0;i<n;i++)face([[x,y,z],p(i),p(i+1)],c,t)
  }
  function frame(x,y,z,w,h,c,s=.045) {
    for(const side of sides) {
      box(x+side*(w-s)/2,y,z,s,h,s,c)
      box(x,y+side*(h-s)/2,z,w-2*s,s,s,c)
    }
  }
  function label(text,x,y,z,w,h,bg='#292a2d',fg='#ffe3a9'){
    if(!materials.has(text))paint(text,512,128,c=>{
      c.fillStyle=bg;c.fillRect(0,0,512,128)
      c.strokeStyle=fg;c.lineWidth=3;c.strokeRect(8,8,496,112)
      c.fillStyle=fg;c.textAlign='center';c.font='bold 64px Georgia, serif'
      c.fillText(text,256,86,457)
    })
    panel(x,y,z,w,h,white,text)
  }
  function pendant(x,z,y,industrial=false){
    const metal=industrial?iron:ebony
    cyl(x,(y+H)/2,z,.017,.017,H-y,metal,6)
    cyl(x,H-.062,z,.084,.13,.12,metal)
    cyl(x,y+.15,z,.095,.068,.17,brass)
    cyl(x,y+.038,z,.318,.074,.164,metal,18)
    cyl(x,y-.042,z,.329,.329,.026,brass,18)
    cyl(x,y-.115,z,.115,.22,.135,library?amber:0xffedba,16,'glow')
    cyl(x,y-.191,z,.047,.101,.068,metal,12)
    if(library)for(const s of sides)box(x+s*.171,y-.145,z,.019,.223,.015,ink)
  }
  // A carved hutch, a cellar shelf and a steel archive rack share the same
  // joinery. The contents and their labels belong to the room.
  function shelf(x,z,w,count,mode='books',base=0) {
    const spacing=mode==='display'?.61:.45, h=count*spacing+.11
    const body=mode==='files'?iron:ebony
    block(x,z,w,.45);shade(x,z,w,.57)
    box(x,base+h/2,z-.192,w,h,.073,mode==='files'?navy:0x3f2720)
    for(const s of sides)box(x+s*(w-.04)/2,base+h/2,z,.079,h,.447,body,'plank')
    for(let j=0;j<=count;j++){
      const y=base+.073+j*spacing
      box(x,y,z,w,.064,.444,body)
      box(x,y+.013,z+.222,w,.032,.026,mode==='files'?steel:wood)
      if(j===count||mode==='display')continue
      let l=x-w/2+.074
      while(l<x+w/2-.152){
        const room=x+w/2-.067-l
        const bookH=.224+rand()*.14
        if(room>.424 && rand()<(mode==='files'?.38:.115)){
          const wide=.35+rand()*.06
          box(l+wide/2,y+.177,z,wide,.285,.365,vary(0xb98f63))
          box(l+wide/2,y+.31,z,wide+.009,.043,.389,0xa27859)
          panel(l+wide/2,y+.204,z+.186,.168,.061,cream)
          panel(l+wide/2,y+.189,z+.19,.108,.018,ink)
          l+=wide+.012
        } else {
          const a=Math.min(room,.047+rand()*.057)
          const f=.143+rand()*.054
          box(l+a/2,y+.033+bookH/2,z+f-.14,a-.005,bookH,.28,one(swatches))
          panel(l+a/2,y+.058+bookH*.37,z+f+.001,a*.72,.013,brass)
          if(mode==='files'){
            panel(l+a/2,y+bookH-.057,z+f+.001,a*.7,.091,cream)
            dial(l+a/2,y+.067,z+f+.001,.014,ink,8)
          }
          l+=a
        }
      }
    }
    box(x,base+h+.014,z,w+.092,.074,.482,body,'plank')
  }
  function desk(x,z,w,d,c) {
    block(x,z,w,d)
    shade(x,z,w,d,.036)
    box(x,.822,z,w,.085,d,c,'plank')
    box(x,.752,z,w-.089,.078,d-.064,bunker?iron:ebony)
    for(const s of sides) {
      const dx=x+s*(w/2-.313)
      box(dx,.386,z,.485,.742,d-.089,bunker?iron:ebony)
      for(let j=0;j<3;j++){
        const y=.17+j*.214
        box(dx,y,z+d/2-.043,.436,.194,.041,bunker?steel:oak)
        box(dx,y+.023,z+d/2-.002,.172,.032,.05,bunker?ink:brass)
      }
    }
  }
  function papers(x,y,z,n=4,cover=false) {
    for(let i=0;i<n;i++) {
      const center=x+rand()*.036-.018,a=y+i*.036
      box(center,a+.015,z,.318,.03,.256,cream)
      box(center,a+.033,z,.336,.006,.274,vary(cover?0xbc8141:0xd4b179))
    }
    flat(x,y+n*.036+.002,z,.17,.067,white)
  }
  // Room envelope and collision slabs.
  const fill=new T.HemisphereLight(museum?0xffedcc:bunker?0xbfddff:0xc4d0ff,library?0xb67750:0x9d7a85,museum?1.74:bunker?1.32:1.07)
  group.add(fill)
  for(const s of sides) {
    block(s*(W+.09),0,.18,2*D+.36)
    block(0,s*(D+.09),2*W,.18)
  }
  const floorC=museum?0xb87545:old?0x785047:library?0xb5967a:0x77899d
  flat(0,-.008,0,W*2,D*2,ink)
  const cols=museum?12:old?5:9,rows=museum?12:old?14:8
  for(let row=0;row<rows;row++)for(let j=0;j<cols;j++){
    const w=2*W/cols,d=2*D/rows,x=-W+(j+.5)*w,z=-D+(row+.5)*d
    if(museum){
      for(let k=0;k<4;k++){
        const a=(k-1.5)/4,even=(j+row)%2
        flat(x+(even?a*w:0),0,z+(even?0:a*d),even?w/4-.003:w-.002,even?d-.002:d/4-.003,vary(floorC,.67),'plank',0,[.508,.566+.25*rand(),.472,.087])
      }
    } else flat(x,0,z,w-.008,d-.009,vary(floorC),old?'plank':'rock',0,old?[.505,.51+.18*rand(),.47,.21]:[.035+.255*rand(),.55+rand()*.21,.154,.19])
  }
  flat(0,H,0,W*2+.1,D*2+.1,museum?cream:old?0x69413b:iron,old?'plank':'solid')
  for(const [xx,zz,a,L] of [[0,-D,0,W],[-W,0,PI/2,D],[W,0,-PI/2,D],[0,D,PI,W]]) {
    place(xx,zz,a)
    const wallColor=museum?0xefaf6b:old?0x9d674b:library?0x9c513e:0x728397
    for(let i=0;i<4;i++){
      const x=(i-1.5)*L/2
      panel(x,H/2,0,L/2+.003,H,vary(wallColor,.92),museum?'solid':old?'plank':'brick')
      if (!museum)box(x+L/4-.042,H/2,.049,.087,H,.108,bunker?iron:ebony)
      if(bunker)for(let j=0;j<6;j++)dial(x+L/4-.042,.26+j*.515,.105,.013,tin,8)
      if(museum) {
        box(x,.41,.019,L/2,.82,.049,0xc78753)
        frame(x,.42,.051,L*.452,.594,0xe9b472,.03)
      }
      shade(x,.05,L*.691,.627)
    }
    box(0,.111,.056,2*L,.221,.114,bunker?iron:ebony)
    box(0,.24,.048,2*L,.037,.101,brass)
    if(museum)box(0,.825,.041,2*L,.086,.114,cream)
    box(0,H-.105,.08,2*L,.205,.16,museum?white:bunker?iron:ebony)
    box(0,H-.232,.037,2*L,.053,.097,museum?cream:bunker?steel:wood)
  }
  if(!museum){
    place()
    for(let i=-2;i<=2;i++)box(0,H-.063,i*1.42,W*2,.142,.134,bunker?iron:ebony,'plank')
  }
  place(0,D,PI)
  box(0,1.143,.069,1.41,2.286,.14,ink)
  box(0,1.104,.147,1.193,2.205,.052,bunker?steel:old?0x898384:wood,bunker?'solid':'plank')
  frame(0,1.154,.153,1.426,2.375,museum?cream:bunker?iron:ebony,.1)
  for(const s of sides)for(const j of [0,1])frame(.266*s,.58+j*1.02,.186,.442,.883,bunker?iron:oak,.033)
  label('ВЫХОД',0,1.82,.221,.66,.16,'#204938','#ffffd9')
  box(.496,1.019,.223,.059,.184,.038,brass)
  rod([.484,1.044,.27],[.342,1.044,.27],.033,brass)
  item('exit','дверь',0,1.108,.154,1.21,2.243,.176,0,.724)
  place()
  if(museum||old) {
    const pane=stage('view',{map:texture(museum?'art/06':'art/03')},true)
    const daylight=point(-W+.9,1.979,-.553,museum?0xffe6ab:0x9fc7ff,8,7)
    const rays=stage('light',{opacity:.24,transparent:true,depthWrite:false,blending:T.AdditiveBlending},true)
    ticks.push((t,night)=>{
      pane.color.setScalar((museum?1.11:.65)*(1-.48*night))
      daylight.intensity=(museum?10:6)*(1-.62*night)
      rays.opacity=(museum?.31:.16)*(1-.77*night)
    })
    place(-W,0,PI/2)
    for(let i=0;i<(museum?3:1);i++){
      const x=museum?(i-1)*2.17:.72,y=museum?2.067:1.826,w=museum?1.46:2.37,h=museum?2.09:1.57
      block(x,.125,w+.15,.28)
      panel(x,y,.148,w,h,0xffffff,'view',museum?[.04+.301*i,.101,.295,.89]:[.071,.085,.811,.9])
      frame(x,y,.163,w+.084,h+.096,museum?cream:wood,.084)
      box(x,y,.18,.052,h,.057,museum?white:ebony)
      box(x,y+.164,.191,w,.047,.064,museum?white:ebony)
      box(x,y-h/2-.045,.198,w+.241,.084,.327,museum?white:wood)
      for(let j=-6;j<=6;j++)box(x+j*.092,.547,.153,.072,.54,.185,museum?white:steel)
      for(const s of sides)box(x,.539+s*.211,.126,1.27,.055,.103,museum?cream:iron)
      if(old){
        rod([x-1.427,2.78,.266],[x+1.427,2.78,.266],.044,ebony)
        for(const s of sides)for(let k=0;k<11;k++){
          const a=x+s*(1.34-.052*k),z=.263+(k%2)*.046
          const u=1.208+Math.pow(k/11,2)*1.246+.05*(k%2)
          box(a,(u+2.8)/2,z,.058,2.8-u,.067,k%2?0xccbfb8:0xdecfbd)
          box(a,u+.108,z+.035,.062,.022,.012,brass)
        }
      }
      for(const a of sides) for(const b of sides){
        const p=(u,v)=>[x+u-.387*v,.013,v]
        const x0=a<0?-w*.425:.05,x1=a<0?-.05:w*.425
        const z0=b<0?.507:1.806,z1=b<0?1.72:3.275
        face([p(x0,z1),p(x1,z1),p(x1,z0),p(x0,z0)],museum?cream:0x7798ff,'light')
      }
      if(i===0)item('view','окно',x,y,.168,w,h,.146,x,1.079)
    }
    place()
  }

  if(museum) {
    pendant(0,-.415,3.122)
    point(0,2.798,-.32,0xffd9a2,7.4,7)
    point(3.3,2.22,-1.09,0xffd6a5,3.5,5)
    stage('lake',{map:texture('art/lake')},true)
    panel(0,2.058,-D+.159,3.29,1.84,0xffe6ca,'lake')
    frame(0,2.058,-D+.146,3.55,2.115,ebony,.14)
    frame(0,2.058,-D+.22,3.392,1.952,brass,.039)
    label('ОЗЕРО',0,.888,-D+.14,.61,.134)
    item('lake','озеро',0,2.04,-D+.182,3.36,1.909,.09,0,-D+1.34)
    // Skis lean against the wall by the pottery collection.
    for(const s of sides){
      const x=2.212+.125*s
      rod([x,.023,-D+.6],[x+.213,2.131,-D+.163],.147,wood,.059)
      rod([x+.213,2.131,-D+.163],[x+.218,2.315,-D+.08],.115,oak,.045)
      box(x+.106,1.069,-D+.421,.151,.294,.088,ebony)
      box(x+.106,1.108,-D+.482,.145,.064,.05,brass)
    }
    block(2.39,-D+.29,.75,.561)
    place(W-.292,0,-PI/2)
    shelf(0,0,4.946,4,'display',.328)
    box(0,.245,.017,5,.49,.545,oak,'plank')
    for(let j=-2;j<=2;j++){
      frame(j*.949,.244,.307,.92,.341,brass,.016)
      for(let k=0;k<4;k++){
        const y=.437+k*.61,x=j*.951
        const c=k===2&&j===0?brass:one([0xab5137,0xdea958,0x547e7d,0xcf8957])
        const r=.126+rand()*.083
        cyl(x,y+.082,0,.106,r,.164,c,16)
        cyl(x,y+.208,0,r,r*.68,.091,c,16)
        cyl(x,y+.287,0,r*.68,r*.724,.073,c,16)
        cyl(x,y+.327,0,r*.78,r*.78,.023,cream,16)
        cyl(x,y+.146,0,r*.983,r,.021,cream,16)
        if(j===0 && k===2)for(const s of sides)rod([s*r*.785,y+.17,0],[s*r*1.53,y+.303,0],.037,brass)
      }
    }
    item('vase','посуда',0,1.886,0,.65,.5,.47,0,1.165)
    place()
    // Miniature river walk with a timber bridge and a removable roof outline.
    const z=-.405,top=.904
    block(0,z,2.94,1.875)
    shade(0,z,3.228,1.989)
    box(0,.452,z,2.851,.881,1.754,oak,'plank')
    for(const side of sides){
      for(let i=-1;i<=1;i++)frame(i*.917,.428,z+side*.884,.808,.595,wood,.044)
      for(const x of [-1.43,1.43])box(x,1.262,z+side*.913,.027,.735,.027,brass)
      panel(0,1.265,z+side*.906,2.86,.695,0xbbe8ff,'glass')
      box(0,1.624,z+side*.911,2.9,.03,.033,brass)
      box(side*1.43,1.624,z,.03,.03,1.83,brass)
    }
    box(0,.088,z,2.911,.125,1.868,ebony)
    box(0,.86,z,2.931,.072,1.848,wood)
    flat(0,top,z,2.833,1.77,snow)
    flat(0,1.62,z,2.83,1.81,0xadddff,'glass')
    label('ГОРОДОК  •  1962',0,.45,z+.924,.846,.196)
    for(let j=0;j<18;j++) {
      const p=(u,r)=>[.32+.118*sin(u*.327)+r,top+.003,z-.881+u*.0977]
      face([p(j+1,-.145),p(j+1,.145),p(j,.145),p(j,-.145)],0x3688b0)
    }
    for(let j=0;j<11;j++)box(.021+.044*j,top+.019,z+.334,.042,.028,.231,wood)
    for(const f of sides) {
      for(let j=0;j<4;j++)box(.027+.14*j,top+.062,z+.334+f*.103,.015,.115,.013,ebony)
      box(.228,top+.109,z+.334+f*.103,.468,.014,.018,oak)
    }
    for(const [x,k,s,c] of [[-.386,-.15,1.215,0xb64a31],[-1.047,.426,.727,teal],[-.861,-.517,.577,wood],[.961,.364,.738,0xc4783d],[.97,-.341,.89,red]]) {
      place(x,z+k)
      const h=.24*s
      box(0,top+h*.5,0,.463*s,h,.292*s,c,'plank')
      for(const f of sides){
        face([[0,top+h*1.65,.149*f*s],[-.233*s,top+h,.149*f*s],[.233*s,top+h,.149*f*s]],c)
        rod([0,top+h*1.69,0],[.269*f*s,top+h*.959,0],.033*s,snow,.355*s)
        box(.141*f*s,top+.136*s,.155*s,.071*s,.082*s,.014,cream,'glow')
      }
      box(0,top+.09*s,.157*s,.096*s,.179*s,.012,oak)
      box(-.126*s,top+.366*s,-.053,.057*s,.174*s,.064*s,ebony)
    }
    place()
    for(let j=0;j<34;j++){
      const x=-1.326+rand()*2.652,k=j<24?-.801+rand()*.094:.687+rand()*.093
      if(abs(x-.32)<.201)continue
      const h=.112+.285*rand()
      cyl(x,top+h/2,z+k,h*.269,.004,h,0x24554f,7)
      cyl(x,top+h*.766,z+k,h*.161,.001,h*.517,snow,7)
    }
    item('model','модель',0,1.206,z,2.86,1.104,1.824,0,1.132)
  }

  function manuscript(map=false) {
    const name=map?'map':'contract'
    paint(name,768,544,c=>{
      c.fillStyle='#ffe4ad';c.fillRect(0,0,768,544)
      c.strokeStyle='#88513c';c.lineWidth=3;c.strokeRect(12,12,744,520)
      if(map) {
        for(let i=0;i<32;i++) {
          c.strokeStyle='#bda97d';c.lineWidth=1;c.beginPath()
          c.ellipse(332,245,i*17,i*8,.2,0,tau);c.stroke()
        }
        c.beginPath();c.moveTo(285,16);c.bezierCurveTo(51,245,740,204,482,528)
        c.lineWidth=15;c.strokeStyle='#578897';c.stroke()
        for(let i=0;i<31;i++){
          c.fillStyle=one(['#b58c68','#967554','#966350'])
          c.fillRect(228+rand()*325,138+rand()*193,17+rand()*20,18)
        }
        c.beginPath();c.arc(526,246,43,0,tau);c.strokeStyle='#992d14';c.lineWidth=8;c.stroke()
        c.fillStyle='#492c24';c.font='bold 35px Georgia';c.fillText('ГОРОДОК',43,62)
      } else {
        c.fillStyle='#443129';c.font='bold 47px Georgia';c.textAlign='center'
        c.fillText('ДОГОВОР',384,77);c.font='24px Georgia';c.fillText('о заборе воды',384,119)
        for(let i=0;i<10;i++)c.fillRect(62,156+22*i,651-(i%3)*44,5)
        c.strokeStyle='#1e449d';c.lineWidth=6
        for(let i=0;i<2;i++){c.beginPath();c.arc(586,420,45+i*14,0,tau);c.stroke()}
        c.font='bold 20px Georgia';c.fillStyle='#204b9b';c.fillText('ТОМСК',586,425)
        c.beginPath();c.moveTo(125,451);c.bezierCurveTo(371,273,54,507,393,434);c.stroke()
      }
    })
  }

  if(old) {
    point(-.972,1.497,-.659,0xffa545,3.944,5.61)
    point(1.344,2.52,1.042,0xf2ae85,3.28,6.2)
    paint('rug',512,768,c=>{
      c.fillStyle='#6d2029';c.fillRect(0,0,512,768)
      for(const i of [8,14,49,57,66]){
        c.strokeStyle=i%2?'#dda970':'#e3b57f';c.lineWidth=i%2?5:3;c.strokeRect(i,i,512-i*2,768-i*2)
      }
      for(let i=0;i<14;i++)for(let k=0;k<21;k++){
        c.save();c.translate(32+i*34,35+k*35)
        c.rotate(PI/4);c.fillStyle=(i+k)%2?'#874336':'#d19c63';c.fillRect(-7,-7,14,14);c.restore()
      }
      for(const y of [213,384,555])for(const [r,c1] of [[76,'#e2b474'],[69,'#25344c'],[54,'#892e31'],[28,'#cd8046'],[12,'#f0cc86']]){
        c.save();c.translate(256,y);c.rotate(PI/4);c.fillStyle=c1;c.fillRect(-r,-r,r*2,r*2);c.restore()
      }
    })
    flat(.182,.012,.301,2.51,4.135,white,'rug')
    place(W-.324,-.232,-PI/2)
    shelf(0,0,3.39,5)
    item('book','книга',.804,1.262,.204,1.13,.43,.178,.804,.852)
    place()
    for(const x of [-2.426,-.616,1.314,2.3]) {
      const w=.31+rand()*.464,h=.714+rand()*.989
      panel(x,H-h/2-.12,-D+.129,w,h,0xc89978)
      for(let j=0;j<3;j++){
        face([[x+(j/3-.5)*w,H-.12-h,-D+.128],[x+((j+.492)/3-.5)*w,H-.2-h-.21*rand(),-D+.129],[x+((j+1)/3-.5)*w,H-.12-h,-D+.128]],0xc89978)
        for(let i=0;i<4;i++)dial(x+((j+.5)/3-.5)*w,H-.413-i*.128,-D+.131,.03,0xb66f52,4)
      }
    }
    shelf(-1.154,-D+.282,2.135,2,'books',1.214)
    stage('portrait',{map:texture('art/09')})
    panel(1.339,1.757,-D+.188,1.483,.844,white,'portrait')
    frame(1.339,1.757,-D+.197,1.621,.976,ebony,.074)
    frame(1.339,1.757,-D+.229,1.513,.863,brass,.017)
    desk(-.23,-.609,2.73,1.22,wood)
    const x=-1.14,z=-.623
    cyl(x,.897,z,.175,.143,.056,brass)
    cyl(x,1.159,z,.029,.029,.501,brass)
    rod([x,1.409,z],[x+.149,1.409,z],.045,brass)
    cyl(x+.149,1.355,z,.226,.085,.172,0xd08436,18)
    cyl(x+.149,1.274,z,.214,.219,.028,0xffeb99,18,'glow')
    item('lamp','лампа',x+.065,1.184,z,.493,.59,.47,-1.235,.674)
    manuscript(true)
    flat(-.338,.874,-.456,.845,.552,white,'map',-.14)
    item('map','карта',-.338,.887,-.456,.803,.073,.525,-.392,.578)
    papers(-.641,.873,-1.025,3)
    papers(.81,.873,-.944,4,true)
    // A standing double frame pairs the two clues in the original photograph.
    place(.407,-.631,-.065)
    box(0,1.13,0,.64,.498,.049,ebony,'plank')
    frame(0,1.13,.033,.651,.506,brass,.031)
    for(const s of sides) {
      const image=s<0?'elena':'father'
      stage(image,{map:texture('art/'+image)},true)
      panel(s*.149,1.13,.033,.281,.414,0xffd7a1,image,s<0?[.165,.232,.653,.704]:[.131,.243,.647,.694])
    }
    box(0,.894,0,.654,.064,.137,brass)
    item('picture','фотография',0,1.131,0,.66,.527,.122,.046,1.241)
    place(1.322,.237,-.651)
    block(0,0,.52,.527);shade(0,0,.52,.53,.025)
    box(0,.484,0,.518,.061,.524,wood,'plank')
    for(const s of sides) {
      for(const f of sides)box(s*.207,.235,f*.207,.045,.47,.045,ebony)
      box(s*.211,.788,.23,.048,.657,.049,wood)
    }
    for(let k=-1;k<=1;k++)box(k*.114,.774,.227,.042,.483,.031,oak)
    box(0,1.066,.234,.502,.114,.052,wood)
    item('chair','стул',0,.581,0,.463,.845,.536,.043,.987)
    place()
  }
  if(library){
    pendant(-.38,-.309,2.537,true)
    const lantern=point(-.378,2.197,-.312,0xffaf5c,8.17,7.415)
    ticks.push(t=>{lantern.intensity=8.17+.08*sin(t*4)+.051*cos(t*9)})
    point(-3.016,2.209,-2.42,0xffbb62,3.754,5)
    point(2.432,1.759,-2.149,0xff9850,3.114,4.758)
    shelf(.332,-D+.364,3.989,5,'files')
    place(W-.369,.036,-PI/2)
    shelf(0,0,5.65,5,'files')
    item('inventory','опись',.987,1.617,.173,.47,.413,.123,.987,1.185)
    place()
    // An old stairway enters a locked recess on the west wall.
    block(-2.923,-2.31,1.819,2.345);shade(-2.862,-2.37,1.931,2.464)
    for(let j=0;j<8;j++){
      box(-2.899,.063+j*.077,-1.427-j*.26,1.498,.145+j*.154,.27,ebony)
      box(-2.899,.153+j*.154,-1.427-j*.26,1.515,.044,.288,wood,'plank')
    }
    for(const s of sides){
      const x=-2.899+s*.773
      for(let j=0;j<4;j++)box(x,.571+j*.344,-1.363-j*.618,.068,1.045,.073,oak)
      rod([x,1.051,-1.323],[x,2.105,-3.31],.095,wood)
    }
    box(-2.895,2.125,-D+.138,1.43,1.81,.148,ebony,'plank')
    frame(-2.895,2.125,-D+.203,1.457,1.81,wood,.123)
    label('ФОНД № 7',-2.895,2.349,-D+.27,.725,.172)
    item('stairs','лестница',-2.982,.576,-1.981,1.549,1.19,1.725,-2.496,-.179)
    const x=-1.371,z=.184
    block(x,z,1.227,1.39)
    flat(x,.017,z,1.25,1.411,0x164852,'glow')
    for(let j=1;j<=5;j++)flat(x,.017+j*.00045,z,1.235-j*.086,1.405-j*.086,0x122f38,'solid')
    for(const s of sides){
      box(x+s*.63,.058,z,.101,.116,1.508,wood,'plank')
      box(x,.058,z+s*.721,1.287,.117,.1,oak)
      rod([x+s*.246,.044,z+.512],[x+s*.246,.242,z-.607],.042,teal)
      box(x+s*.63,.565,z-.731,.074,1.019,.085,iron)
    }
    for(let j=0;j<4;j++)box(x,.097+j*.039,z+.31-j*.21,.517,.029,.04,steel)
    for(let j=0;j<6;j++)box(x,.191+.166*j,z-.731,1.239,.157,.061,wood,'plank')
    for(const s of sides)box(x+s*.479,.599,z-.686,.064,.957,.041,iron)
    dial(x,.785,z-.681,.118,brass);dial(x,.785,z-.676,.086,ink)
    point(x,.418,z+.126,0x3eecca,1.077,1.847)
    item('hatch','люк',x,.13,z,1.23,.413,1.149,x,1.498)
    desk(.958,-.783,2.341,1.011,wood)
    papers(.227,.874,-.641,5,true)
    for(let j=0;j<4;j++) {
      const y=.88+j*.062
      box(.965,y,-.71,.474,.037,.414,cream)
      box(.945,y+.024,-.71,.506,.012,.443,j===3?0xc65a35:one(swatches))
      box(.722,y+.023,-.71,.05,.054,.452,oak)
    }
    flat(.952,1.1,-.71,.2,.106,cream)
    for(let j=0;j<4;j++)flat(.95,1.101,-.693+j*.013,.141,.006,iron)
    label('АРХИВ',.941,.998,-.466,.353,.084)
    item('folders','папка',.946,1.024,-.716,.624,.357,.487,.887,.352)
    for(let j=0;j<3;j++){
      const xx=1.593+j*.136
      cyl(xx,1.067,-.936,.061,.062,.393+j*.077,cream)
      cyl(xx,1.023,-.936,.064,.064,.038,red)
      cyl(xx,1.265+j*.039,-.936,.049,.049,.008,oak)
    }
    item('scroll','свиток',1.739,1.113,-.93,.449,.511,.15,1.746,.375)
    for(const s of sides) {
      box(-3.49,.291,.054+s*.446,.631,.582,.777,0xaa7451,'plank')
      box(-3.49,.591,.054+s*.446,.669,.054,.816,wood)
    }
    block(-3.49,.053,.716,1.774)
  }

  if(bunker) {
    pendant(-.677,-.74,2.549,true)
    const room=point(-.687,2.146,-.713,0xffc583,6.783,6.915)
    ticks.push(t=>{room.intensity=6.783+.056*cos(t*3)})
    point(2.695,2.15,-2.075,0x8fc5f7,4.275,5.124)
    point(-2.89,1.874,.681,0x84b0e7,3.077,5.281)
    for(const s of sides) {
      for(let i=0;i<2;i++) {
        place(W*s,0,-s*PI/2)
        const h=2.602+.22*i
        box(0,h,.158,2*D,.089,.104,i?steel:iron)
        for(let j=-3;j<=3;j++)box(j,h,.153,.049,.139,.144,brass)
        place()
        if(s<0)box(0,h,-D+.141,W*2,.094,.101,i?steel:iron)
      }
    }
    // Sealed pressure door with a six-spoke wheel.
    const dx=-2.496
    box(dx,1.229,-D+.166,1.671,2.458,.213,navy)
    box(dx,1.201,-D+.286,1.452,2.336,.106,steel)
    frame(dx,1.227,-D+.287,1.692,2.418,iron,.107)
    for(let j=0;j<9;j++){
      for(const s of sides)dial(dx+s*.786,.166+.266*j,-D+.349,.023,brass,8)
    }
    for(let j=0;j<12;j++){
      const piOverSix=PI/6
      const p=k=>[dx+.346*cos(k*piOverSix),1.264+.346*sin(k*piOverSix),-D+.502]
      rod(p(j),p(j+1),.051,red)
      if(j%2===0)rod([dx,1.264,-D+.502],p(j),.034,iron)
    }
    dial(dx,1.264,-D+.531,.093,brass)
    box(dx,1.264,-D+.403,.137,.128,.216,iron)
    label('Б-17',dx,1.969,-D+.366,.59,.145)
    block(dx,-D+.206,1.714,.476)
    item('seal','замок',dx,1.26,-D+.498,.819,.828,.216,dx,-D+1.249)
    shelf(-.79,-D+.411,1.331,5,'files')
    const indicators=stage('indicators',{color:amber},true)
    ticks.push(t=>{indicators.color.setScalar(.58+.41*Math.abs(sin(t*2.864)))})
    paint('gauge',160,96,c=>{
      c.fillStyle='#f4c584';c.fillRect(0,0,160,96)
      c.lineWidth=2;c.strokeStyle='#402c27'
      for(let i=-6;i<=6;i++){
        c.beginPath();c.moveTo(80+58*sin(i*.157),85-58*cos(i*.157));c.lineTo(80+70*sin(i*.157),85-70*cos(i*.157));c.stroke()
      }
      c.beginPath();c.lineWidth=4;c.moveTo(80,86);c.lineTo(116,35);c.stroke()
    },true)
    function cabinet(x,z,k) {
      block(x,z,1.035,.697);shade(x,z,1.208,.753)
      box(x,1.288,z,.994,2.576,.646,navy)
      for(let j=0;j<3;j++){
        const y=.702+j*.708
        box(x,y,z+.33,.943,.682,.061,vary(steel))
        for(let i=0;i<2;i++){
          const u=x-.211+.406*i
          panel(u,y+.133,z+.367,.327,.204,ink)
          panel(u,y+.133,z+.369,.282,.16,white,'gauge')
        }
        for(let i=0;i<7;i++){
          const u=x-.385+.126*i
          dial(u,y-.127,z+.365,.044,ink,10)
          dial(u,y-.123,z+.367,.019,(i+j+k)%4===0?amber:i%3===0?0x82ead8:steel,10,(i+j+k)%4===0?'indicators':'glow')
          box(u,y-.249,z+.371,.053,.064,.053,iron)
        }
      }
      for(let j=0;j<6;j++)panel(x,.067+j*.036,z+.332,.748,.018,ink)
    }
    for(let j=0;j<3;j++)cabinet(.536+j*1.071,-D+.42,j)
    item('cabinet','прибор',1.551,1.35,-D+.805,.998,1.982,.212,1.55,-D+1.55)
    place(W-.466,.115,-PI/2)
    for(let j=-1;j<=1;j++)cabinet(j*1.093,0,3+j)
    item('meter','счётчик',.014,1.55,.344,.859,.717,.156,0,1.159)
    place()
    desk(.144,-.63,3.366,1.156,wood)
    // Oscilloscope and copper induction coil.
    box(-.84,1.277,-.891,1.04,.8,.56,iron)
    box(-.84,1.277,-.599,.99,.764,.04,steel)
    box(-.963,1.346,-.561,.675,.493,.051,navy)
    panel(-.963,1.346,-.53,.609,.439,0x142c30,'glow')
    for(let i=-4;i<=4;i++)panel(-.963+i*.063,1.346,-.528,.002,.431,0x27474b,'glow')
    for(let i=-3;i<=3;i++)panel(-.963,1.346+i*.063,-.528,.59,.002,0x27474b,'glow')
    const signal=stage('wave',{color:0x9cffb7},true)
    ticks.push(t=>signal.color.setScalar(.752+.224*sin(t*6.935)))
    const wave=i=>[-1.243+i*.014,1.346+.096*sin(i*.331),-.524]
    for(let i=0;i<40;i++){
      const v=wave(i),w=wave(i+1)
      face([v,w,[w[0],w[1]+.011,w[2]],[v[0],v[1]+.011,v[2]]],0x9effbc,'wave')
    }
    for(let j=0;j<4;j++) {
      dial(-.456,1.103+j*.143,-.573,.051,navy,10)
      dial(-.456,1.114+j*.143,-.57,.025,tin,10)
    }
    item('scope','экран',-.926,1.318,-.605,1.008,.72,.302,-1.151,.75)
    box(-.887,.889,-.303,.688,.051,.268,navy)
    for(let j=0;j<16;j++)box(-1.103+j*.03,1.006,-.292,.023,.147,.141,j%2?0xcf6d30:brass)
    for(const s of sides)box(-.883+s*.254,1.023,-.295,.042,.22,.147,iron)
    manuscript()
    flat(.062,.879,-.447,.606,.457,white,'contract',-.094)
    item('contract','договор',.062,.879,-.447,.671,.094,.549,.024,.564)
    papers(.037,.866,-.996,4)
    // Reel-to-reel recorder. Two spindles carry the father's testimony.
    const xx=1.079
    box(xx,1.214,-.652,1.012,.689,.33,oak)
    box(xx,1.214,-.481,.978,.645,.034,navy)
    for(const side of sides){
      const x=xx+side*.223
      dial(x,1.314,-.451,.201,ink,24)
      dial(x,1.314,-.448,.18,0xc0c1aa,24)
      for(let i=0;i<3;i++)dial(x+.106*sin(i*tau/3),1.314+.106*cos(i*tau/3),-.446,.049,ebony,12)
      dial(x,1.314,-.443,.043,steel)
      dial(x,1.314,-.441,.016,cream)
    }
    for(let j=0;j<7;j++)box(xx-.369+j*.083,1.014,-.445,.064,.074,.041,j===0?red:cream)
    dial(xx+.31,1.023,-.434,.061,iron)
    item('tape','магнитофон',xx,1.219,-.634,1.006,.734,.479,1.085,.613)
  }
  for(const [key,b] of batches){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(b.p,3))
    g.setAttribute('color',new T.Float32BufferAttribute(b.c,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(b.u,2))
    g.setIndex(b.i);g.computeVertexNormals()
    const mesh=new T.Mesh(g,materials.get(key))
    mesh.name=id+' / '+key
    group.add(mesh)
  }
  const update=(t,night=0)=>ticks.forEach(fn=>fn(t,night))
  update(0)
  return {boxes,spawn,items,update}
}
