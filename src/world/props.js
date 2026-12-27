import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// Working dimensions are metres. The fronts face +Z. Every prototype compresses
// to one opaque draw, even the little type on the paper and the clock hands.
const pi = Math.PI, tau = pi * 2, {sin, cos} = Math
const iron = 0x2e4052, black = 0x17232e, tin = 0x99afb0, brass = 0xd4a24c
const cream = 0xffebbb, snow = 0xf3f8fe, cedar = 0xaf5e38, oak = 0x864331
const red = 0xc43629, teal = 0x187876, mint = 0x6ac7bc, green = 0x32895a
const orange = 0xf18c35, leaf = 0x9abb52, navy = 0x21456c
const sides = [-1,1]

function workshop(T) {
  const parts = []
  const up = new T.Vector3(0,1,0)
  function add(geo, color, x, y, z, rx=0, ry=0, rz=0) {
    if (geo.index) geo = geo.toNonIndexed()
    geo.deleteAttribute('uv')
    if (rx?.isQuaternion) geo.applyQuaternion(rx)
    else if (rx || ry || rz) geo.applyQuaternion(new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz,'YXZ')))
    if (!geo.attributes.normal) geo.computeVertexNormals()
    const p = geo.attributes.position, n = geo.attributes.normal
    const rgb = new T.Color(color)
    const c = new Float32Array(p.count*3)
    geo.computeBoundingBox()
    const {min,max} = geo.boundingBox
    const height = Math.max(max.y-min.y,.001)
    for (let i=0;i<p.count;i++) {
      // Slightly darker lower edges and undersides, even in shadow.
      const l = (.85+.15*(p.getY(i)-min.y)/height) * (1+.22*Math.min(n.getY(i),0))
      c[3*i]=l*rgb.r; c[3*i+1]=l*rgb.g; c[3*i+2]=l*rgb.b
    }
    geo.setAttribute('color',new T.BufferAttribute(c,3))
    geo.translate(x,y,z)
    parts.push(geo)
  }
  const box = (c,x,y,z,w,h,d,...r) => add(new T.BoxGeometry(w,h,d),c,x,y,z,...r)
  const tube = (c,x,y,z,b,t,h,s=8,...r) => add(new T.CylinderGeometry(t,b,h,s),c,x,y,z,...r)
  const oval = (c,x,y,z,w,h,d,...r) => add(new T.IcosahedronGeometry(1,0).scale(w,h,d),c,x,y,z,...r)
  function rod(c,a,b,w,d=w) {
    const delta = new T.Vector3(...b).sub(new T.Vector3(...a))
    const h = delta.length()
    const mid = a.map((v,i)=>(v+b[i])*.5)
    box(c,...mid,w,h,d,new T.Quaternion().setFromUnitVectors(up,delta.normalize()))
  }
  function face(c,points) {
    const geo = new T.BufferGeometry()
    const vs = []
    for(let i=2;i<points.length;i++) vs.push(...points[0],...points[i-1],...points[i])
    geo.setAttribute('position',new T.Float32BufferAttribute(vs,3))
    add(geo,c,0,0,0)
  }
  function line(c,x1,y1,x2,y2,w,z) {
    const h = Math.hypot(x2-x1,y2-y1)
    const dx = (y2-y1)*w*.5/h, dy = (x1-x2)*w*.5/h
    face(c,[[x1-dx,y1-dy,z],[x1+dx,y1+dy,z],[x2+dx,y2+dy,z],[x2-dx,y2-dy,z]])
  }
  function stroke(c,z,w,...points) {
    for(let i=2;i<points.length;i+=2) line(c, ...points.slice(i-2,i+2),w,z)
  }
  // A lathed stack with one material per interval and a pair of end caps.
  function profile(rings,s=10,cx=0,cz=0) {
    for(let i=0;i<s;i++) {
      const pt = (a,[y,r])=>[cx+r*sin(tau*a/s),y,cz+r*cos(tau*a/s)]
      for(let j=1;j<rings.length;j++){
        const a=rings[j-1], b=rings[j]
        face(b[2],[pt(i,a),pt(i+1,a),pt(i+1,b),pt(i,b)])
      }
      const last = rings.at(-1)
      face(last[2],[[cx,last[0],cz],pt(i,last),pt(i+1,last)])
      face(rings[1][2],[[cx,rings[0][0],cz],pt(i+1,rings[0]),pt(i,rings[0])])
    }
  }
  function finish(name,grounded=true) {
    if (!parts.length) throw Error('Missing prop geometry for ' + name)
    const geometry=mergeGeometries(parts)
    for(const g of parts) g.dispose()
    geometry.computeBoundingBox()
    if (grounded) geometry.translate(0,-geometry.boundingBox.min.y,0)
    geometry.computeBoundingSphere()
    const group = new T.Group()
    const mesh = new T.Mesh(geometry, new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}))
    mesh.castShadow=true; mesh.receiveShadow=true
    mesh.name=group.name=name
    group.add(mesh)
    return group
  }
  return {box,tube,oval,rod,face,line,stroke,profile,finish}
}

export function buildProp(T,type,restored=false) {
  const {box,tube,oval,rod,face,line,stroke,profile,finish}=workshop(T)
  function post(h) {
    profile([[0,.148],[.05,.148,iron],[.09,.116,black],[.18,.1,iron],
      [.21,.108,brass],[.23,.067,iron],[h-.13,.054,iron],[h-.1,.073,brass],[h,.074,iron]],8)
  }
  function snowcap(x,y,z,w,d) {
    box(snow,x,y,z,w,.034,d)
    for(const s of sides) oval(snow,x+s*w*.33,y+.009,z,w*.185,.041,d*.54)
  }
  switch(type) {
    case 'бутылка':
      profile([[0,.049],[.016,.055,teal],[.056,.053,mint],[.06,.048,teal],[.082,.05,mint],
        [.155,.05,cream],[.159,.052,teal],[.19,.052,mint],[.232,.027,teal],[.264,.023,mint],
        [.268,.028,cream],[.292,.028,red]],10)
      face(teal,[[-.032,.093,.051],[0,.144,.051],[.032,.093,.051]])
      face(snow,[[-.011,.126,.052],[0,.144,.052],[.012,.124,.052],[0,.13,.052]])
      line(snow,.009,.197,.015,.222,.005,.047)
      break
    case 'банка':
      profile([[0,.038],[.008,.043,tin],[.019,.048,red],[.059,.048,red],[.075,.048,cream],
        [.139,.048,red],[.148,.041,red],[.152,.045,tin],[.157,.045,cream],[.157,.04,tin],[.154,.039,tin]],12)
      oval(black,0,.155,.018,.016,.002,.016)
      oval(iron,0,.1555,-.01,.013,.002,.018)
      oval(cream,0,.1565,-.01,.008,.002,.013)
      line(cream,-.02,.086,.02,.117,.012,.049)
      line(orange,-.013,.087,.019,.108,.004,.0495)
      break
    case 'стекло':
      profile([[0,.063],[.012,.068,teal],[.021,.071,mint],[.137,.071,0x67b9a1],[.152,.06,mint],
        [.159,.06,teal],[.163,.067,mint],[.17,.067,cream],[.17,.055,teal],[.153,.05,black]],10)
      line(0xc7fff2,-.027,.037,-.027,.13,.009,.066)
      line(snow,-.011,.102,-.011,.13,.004,.07)
      line(teal,.016,.031,.039,.031,.004,.068)
      break
    case 'газета': {
      box(0xc9bfa5,0,.012,0,.336,.024,.235)
      box(0xeadebc,0,.026,0,.34,.007,.229)
      // Folded newspaper. Lettering and print sit on the upper surface.
      const ink=(x,z,width,depth,c=iron)=>box(c,x,.0305,z,width,.001,depth)
      ink(0,-.026,.292,.005)
      ink(0,-.099,.293,.004,red)
      for(let i=0;i<4;i++) ink(-.085,-.005+i*.026,.12-i%2*.018,.006)
      ink(.067,.038,.144,.096,navy)
      face(snow,[[.005,.032,.076],[.064,.032,.003],[.137,.032,.076]])
      const title = [[-.08,-.04],[-.08,-.086],[-.058,-.055],[-.035,-.086],[-.035,-.04],
        [-.013,-.086],[-.013,-.04],[.022,-.086],[.022,-.04],
        [.043,-.04],[.043,-.085],[.079,-.085],[.079,-.062],[.043,-.062]]
      for(let i=1;i<title.length;i++) if(i!==5&&i!==9){
        const [x,z]=title[i-1], [x2,z2]=title[i]
        rod(black,[x,.032,z],[x2,.032,z2],.008,.004)
      }
      break
    }
    case 'огрызок':
      profile([[0,.029],[.019,.055,red],[.039,.06,0xe6542c],[.045,.044,cream],[.07,.022,cream],
        [.106,.025,0xffdc89],[.134,.062,cream],[.157,.058,red],[.174,.037,0xec4d33],[.17,.014,red]],8)
      rod(oak,[0,.167,0],[.016,.207,0],.009)
      oval(green,.032,.198,.005,.034,.013,.017,0,0,.45)
      oval(oak,0,.091,.022,.006,.012,.004)
      break
    case 'пакет': {
      const bag = 0xbcebee
      box(bag,0,.087,0,.197,.174,.098)
      for(const s of sides){
        const dx=s*.097, x=s*.112
        face(0x75b9cb,[[dx,0,.049],[x,.066,.054],[dx,.173,.049]])
        face(0xa9dbe0,[[dx,0,-.049],[x,.066,.054],[dx,0,.049]])
        face(0xc9f5ef,[[dx,.173,.049],[x,.066,.054],[dx,0,-.049],[dx,.173,-.049]])
        stroke(bag,s*.048,.023,-.085,.154,-.063,.246,.063,.25,.085,.151)
        face(0x8dced6,[[dx,.136,s*.0495],[.036*s,.175,s*.0495],[dx,.17,s*.0495]])
      }
      box(0x70adba,0,.174,0,.155,.002,.078)
      oval(green,.024,.094,.052,.037,.021,.005,0,0,.68)
      oval(leaf,-.02,.09,.052,.03,.017,.005,0,0,-.68)
      line(teal,0,.044,0,.086,.006,.051)
      break
    }
    case 'коробка':
      box(0xb47844,0,.077,0,.342,.154,.25)
      box(0x6c4433,0,.155,0,.326,.003,.236)
      for(const s of sides) {
        box(0xd69755,s*.186,.217,0,.009,.13,.248,0,0,-s*.25)
        box(0xe4b56e,0,.186,s*.074,.336,.009,.12,s*.55)
        box(cream,s*.079,.079,.126,.026,.14,.003)
      }
      box(0xffe1a6,-.03,.102,.127,.075,.043,.002)
      for(let i=0;i<7;i++)box(oak,-.058+i*.009,.102,.129,.003+i%3*.001,.025,.001)
      break
    case 'скамейка': {
      for(const s of sides){
        const x=s*.696
        for(const f of sides){
          box(iron,x,.031,f*.228,.106,.062,.125)
          rod(iron,[x,.054,f*.228],[x,.403,f*.135],.062)
        }
        box(iron,x,.396,0,.09,.067,.542)
        rod(iron,[x,.39,-.199],[x,.94,-.33],.051)
        rod(iron,[x,.41,.195],[x,.65,.161],.043)
        box(iron,x,.652,-.049,.068,.047,.48)
        box(brass,x,.642,.19,.074,.041,.035)
        oval(brass,x,.933,-.33,.046,.057,.046)
      }
      box(iron,0,.32,.024,1.4,.044,.044)
      for(let i=0;i<4;i++){
        const z=-.182+i*.131
        if(!restored && i===2) {
          box(oak,-.59,.451,z,.62,.048,.115)
          box(0x795444,.622,.446,z,.558,.046,.115,0,0,.048)
          continue
        }
        box(restored?cedar:0x855644,0,.453,z,1.79,.053,.116)
        for(const s of sides) tube(tin,s*.695,.48,z,.011,.011,.005,5)
      }
      for(let i=0;i<3;i++){
        const y=.574+i*.137,z=-.214-i*.03
        if(!restored && i===1) {
          box(0x946042,-.602,y+.023,z,.59,.115,.046,-.21,0,.092)
          box(oak,.419,y+.007,z,.967,.115,.046,-.21,0,-.053)
        } else box(restored?(i===2?0xcc7944:cedar):oak,0,y,z,1.79,.115,.046,-.21)
        for(const s of sides) tube(brass,s*.694,y,z+.022,.011,.011,.007,6,pi/2)
      }
      snowcap(0,.916,-.29,1.784,.068)
      break
    }
    case 'урна':
      profile([[0,.22],[.06,.232,black],[.1,.233,iron],[.63,.254,teal],[.665,.274,iron],[.712,.275,brass],
        [.744,.268,iron],[.746,.212,snow],[.659,.206,black]],10)
      for(let i=0;i<10;i++) {
        const a=tau*(i+.5)/10
        box(0x265954,.23*sin(a),.36,.23*cos(a),.017,.535,.024,.04,a)
      }
      for(let i=0;i<3;i++){
        const a=tau*i/3, b=a+1.72
        const vertex=t=>[.113*sin(t),.383+.113*cos(t)]
        const [x,y]=vertex(b)
        line(cream,...vertex(a),x,y,.028,.258)
        const x1=x+.045*cos(b-.86),y1=y-.045*sin(b-.86)
        face(cream,[[x1,y1,.258],[x+.039*sin(b-.86),y+.039*cos(b-.86),.258],[x-.039*sin(b-.86),y-.039*cos(b-.86),.258]])
      }
      break
    case 'клумба':
      profile([[0,.4],[.05,.435,oak],[.26,.495,cedar],[.27,.515,brass],[.326,.516,oak],
        [.326,.462,restored?cedar:snow],[.31,.45,0x563829]],10)
      for(let i=0;i<8;i++){
        const a=i*2.4, r=i%2?.364:.198
        const x=sin(a)*r,z=cos(a)*r
        const h=(restored?.637:.454)+.067*sin(i*4)
        rod(restored?green:0x986139,[x,.312,z],[x+.047,h,z+.05],.015)
        oval(restored?leaf:0xaa6837,x-.005,h-.063,z+.04,.062,.019,.037,0,a,.59)
        if(restored){
          oval(green,x+.072,h-.091,z+.047,.076,.022,.029,0,-a,-.36)
          const petal = [0xffb51a,0xed5e3e,0xdf3661,0xffefb6][i%4]
          for(let j=0;j<4;j++){
            const k=j*pi/2
            oval(petal,x+.047+.046*sin(k),h+.015+.034*cos(k),z+.043-.024*cos(k),.043,.037,.03)
          }
          oval(brass,x+.047,h+.019,z+.066,.028,.026,.024)
        } else oval(0xb78249,x+.056,h-.022,z+.065,.029,.05,.034,.41)
      }
      break
    case 'водосток':
      box(black,0,.008,0,.738,.016,.496)
      for(const s of sides) {
        box(iron,s*.354,.022,0,.04,.043,.512)
        box(tin,0,.022,s*.246,.695,.044,.028)
      }
      for(let i=-5;i<=5;i++)box(iron,i*.061,.028,0,.035,.027,.472)
      box(iron,0,.034,0,.681,.025,.026)
      if(!restored) for(let i=0;i<9;i++){
        const x=.269*cos(i*1.4),z=.162*sin(i*2.1)
        oval([0x8d522a,0xd17e30,0xe6b85b][i%3],x,.065+i*.002,z,.11,.025,.051,.11,i*.83)
      }
      break
    case 'граффити':
      for(const s of sides) box(oak,s*.635,.768,0,.105,1.536,.14)
      for(let i=0;i<7;i++)box(restored?teal:0x596571,0,.36+i*.167,.015,1.51,.16,.092)
      box(iron,0,1.483,0,1.548,.077,.188)
      snowcap(0,1.542,0,1.559,.202)
      if(!restored) {
        const mark=[-.673,.68,-.21,1.277,-.372,.785,.328,1.154,.037,.493,.687,1.051]
        stroke(0x392a47,.071,.157,...mark)
        stroke(0xdd434f,.076,.102,...mark)
        stroke(0xffbf4b,.079,.044,-.56,.833,-.002,1.059,-.103,.635,.526,.74)
        for(const [x,y] of [[-.373,.725],[.04,.481],[.521,.779]]){
          line(red,x,y,x,y-.124,.016,.075)
          oval(red,x,y-.118,.074,.013,.021,.008)
        }
      } else {
        stroke(cream,.067,.028,-.49,.635,-.234,1.082,.073,.636)
        stroke(cream,.067,.028,-.078,.652,.198,1.21,.481,.648)
        line(cream,-.534,.593,.54,.593,.018,.067)
        tube(brass,-.4,1.202,.078,.078,.078,.013,12,pi/2)
      }
      break
    case 'знак':
      post(1.612)
      oval(brass,0,1.638,0,.088,.085,.088)
      for(const s of sides){
        const y=1.292+s*.143,c=s===1?teal:navy
        box(c,0,y,.109,.85,.231,.067)
        face(c,[[s*.425,y-.115,.143],[s*.557,y,.143],[s*.425,y+.115,.143]])
        line(cream,-s*.29,y,s*.361,y,.031,.144)
        stroke(cream,.145,.035,s*.259,y-.074,s*.382,y,s*.259,y+.074)
        box(snow,0,y+.124,.109,.851,.023,.081)
        for(const f of sides) oval(brass,f*.381,y+.064,.141,.013,.013,.008)
      }
      break
    case 'почтовый':
      post(.958)
      box(red,0,1.14,0,.48,.51,.333)
      tube(red,0,1.391,0,.165,.165,.482,12,0,0,pi/2)
      box(0x8b281d,0,.893,0,.506,.046,.35)
      box(black,0,1.302,.169,.37,.063,.012)
      box(brass,0,1.356,.18,.399,.026,.062,.134)
      box(cream,0,1.113,.17,.225,.131,.012)
      stroke(red,.178,.012,-.111,1.175,0,1.103,.111,1.175)
      stroke(red,.178,.009,-.109,1.052,-.031,1.123)
      stroke(red,.178,.009,.109,1.052,.031,1.123)
      tube(brass,0,.964,.171,.022,.022,.01,8,pi/2)
      snowcap(0,1.55,0,.482,.184)
      break
    case 'портфель':
      box(0x6c3628,0,.164,0,.478,.32,.139)
      box(cedar,0,.241,.073,.46,.159,.026)
      box(0x783a21,0,.322,0,.444,.025,.143)
      for (const s of sides) {
        box(0x49281d,s*.145,.167,.09,.035,.31,.011)
        box(brass,s*.145,.147,.101,.062,.051,.011)
        box(oak,s*.145,.147,.109,.024,.028,.008)
        box(0x643221,s*.09,.357,0,.025,.071,.03)
        box(brass,s*.09,.338,0,.044,.025,.046)
        for (const y of [.023,.303]) box(brass,s*.217,y,0,.046,.046,.15)
      }
      box(oak,0,.388,0,.2,.03,.041)
      box(brass,0,.17,.094,.061,.047,.01)
      oval(black,0,.168,.1,.006,.012,.004)
      break
    case 'радио':
      box(0x683e2a,0,.141,0,.399,.269,.14)
      box(cream,0,.143,.073,.37,.221,.015)
      tube(iron,-.083,.143,.083,.091,.091,.015,16,pi/2)
      for(let i=-3;i<=3;i++) box(tin,-.083,.142+i*.021,.092,.166-.007*i*i,.006,.006)
      box(navy,.099,.196,.084,.137,.053,.013)
      for(let i=-3;i<=3;i++) box(cream,.096+i*.016,.204,.092,.003,.012+i%2*.008,.003)
      box(red,.109,.196,.095,.005,.049,.003)
      for(const s of sides) {
        tube(iron,.098+s*.036,.105,.095,.025,.025,.027,8,pi/2)
        box(snow,.098+s*.036,.118,.11,.004,.017,.002)
        box(iron,s*.101,.304,0,.019,.073,.021)
        box(black,s*.152,.011,0,.07,.022,.09)
      }
      box(iron,0,.339,0,.221,.017,.021)
      rod(tin,[-.163,.269,-.047],[-.313,.627,-.047],.008)
      oval(brass,-.313,.627,-.047,.016,.016,.016)
      break
    case 'вода':
      profile([[0,.553],[.031,.512,0xa6cce4],[.051,.37,snow],[.034,.31,0x78bfd2],
        [.018,.29,0x346b83],[.009,.222,0x245474],[.009,.136,0x193e58]],14)
      for(let i=0;i<8;i++) {
        const a=i*.79
        oval(i%2?snow:0xc4e3f3,.405*sin(a),.049,.405*cos(a),.072,.028,.045,0,a)
      }
      for(let i=0;i<3;i++) box(0x5194aa,-.07+i*.023,.02,-.088+i*.055,.177-i*.032,.003,.009,0,-.23)
      break
    case 'телефон':
      post(1.168)
      box(teal,0,1.391,0,.465,.696,.252)
      box(0x486575,0,1.368,.135,.394,.565,.036)
      box(iron,0,1.727,.069,.571,.059,.547)
      snowcap(0,1.775,.069,.587,.558)
      for(const s of sides)box(teal,s*.25,1.451,.058,.03,.525,.452)
      box(cream,.063,1.534,.157,.201,.082,.012)
      box(black,.071,1.53,.167,.108,.011,.016)
      for(let i=0;i<12;i++)box(tin,.019+(i%3)*.048,1.406-Math.floor(i/3)*.049,.164,.034,.034,.026)
      box(black,-.108,1.37,.195,.048,.307,.056)
      for(const s of sides)tube(black,-.108,1.37+s*.145,.198,.056,.053,.078,9,pi/2)
      const cable=[[-.107,1.224,.198],[-.147,.958,.163],[-.071,.854,.143],[.018,.897,.139],[.075,1.134,.14]]
      for(let i=1;i<cable.length;i++)rod(black,cable[i-1],cable[i],.014)
      break
    case 'часы':
      post(1.63)
      tube(iron,0,1.938,0,.362,.362,.186,24,pi/2)
      for(const s of sides) {
        tube(brass,0,1.938,s*.097,.33,.33,.012,24,pi/2)
        tube(cream,0,1.938,s*.107,.302,.302,.011,24,pi/2)
        for(let i=0;i<12;i++) {
          const a=i*tau/12,r=i%3?.254:.224
          line(iron,r*sin(a),1.938+r*cos(a),.281*sin(a),1.938+.281*cos(a),i%3?.014:.023,s*.115)
        }
        line(iron,0,1.938,-.125*s,2.026,.024,s*.117)
        line(iron,0,1.938,.185*s,2.078,.015,s*.118)
        tube(red,0,1.938,s*.12,.024,.024,.014,8,pi/2)
      }
      oval(snow,0,2.287,0,.217,.045,.112)
      break
    case 'фонарь':
      post(.88)
      profile([[.847,.091],[.912,.155,iron],[.94,.149,brass],[1.186,.19,0xffce7a],
        [1.225,.218,iron],[1.343,.054,iron],[1.388,.035,snow]],6)
      for(let i=0;i<6;i++){
        const a=i*tau/6
        rod(iron,[.145*sin(a),.924,.145*cos(a)],[.19*sin(a),1.197,.19*cos(a)],.019)
      }
      oval(brass,0,1.396,0,.049,.07,.049)
      break
    case 'бабочка':
      oval(black,0,.062,0,.013,.016,.066)
      for(const s of sides) {
        const wing=(c,r,y)=>{
          const p=(x,z)=>[s*(x*r+.006),.062+x*r*.531+y,z*r]
          face(c,[p(0,0),p(.128,.115),p(.162,.062),p(.124,.002),p(.058,-.023)])
          face(c,[p(0,0),p(.107,-.019),p(.104,-.077),p(.068,-.097),p(.008,-.066)])
        }
        wing(black,1,0); wing(orange,.845,.002)
        line(black,0,.065,s*.028,.103,.004,.049)
        oval(cream,s*.138,.14,.056,.012,.01,.015)
      }
      break
    case 'белка':
      for(const s of sides) {
        oval(oak,s*.078,.036,.061,.038,.032,.091)
        oval(cedar,s*.069,.092,.011,.065,.081,.085)
        oval(orange,s*.073,.184,.086,.028,.061,.039,.68)
      }
      oval(cedar,0,.168,0,.124,.173,.122,.153)
      oval(cream,0,.175,.052,.087,.139,.09,.153)
      oval(orange,0,.329,.074,.109,.106,.103)
      oval(cream,0,.308,.146,.071,.046,.058)
      oval(black,0,.316,.193,.021,.017,.017)
      for(const s of sides){
        tube(cedar,s*.058,.421,.056,.038,.003,.132,6,0,0,-s*.247)
        oval(black,s*.061,.35,.139,.019,.022,.015)
        oval(snow,s*.064,.357,.151,.006,.006,.005)
      }
      oval(cedar,0,.141,-.145,.104,.162,.1,-.79)
      oval(orange,0,.291,-.221,.11,.196,.11)
      oval(0xd96526,0,.419,-.144,.1,.12,.147,-.29)
      oval(cream,0,.471,-.058,.064,.066,.1,-.136)
      break
    case 'птица':
      for(const s of sides){
        rod(iron,[s*.034,.009,.037],[s*.031,.106,.018],.009)
        rod(black,[s*.034,.009,.032],[s*.038,.006,.089],.009)
        oval(iron,s*.06,.117,-.032,.044,.058,.113,.121)
      }
      oval(black,0,.118,-.151,.047,.022,.128,.211)
      oval(0xc44632,0,.127,0,.091,.094,.116)
      oval(0x394861,0,.169,-.017,.082,.057,.095)
      oval(black,0,.211,.068,.071,.069,.067)
      tube(brass,0,.199,.135,.022,.001,.056,6,pi/2)
      for(const s of sides)oval(snow,s*.043,.222,.109,.008,.009,.008)
      break
    default: throw Error('Unknown prop ' + type)
  }
  return finish(type)
}

// Tool origins sit inside the palm. The shaft runs downward in local space.
export function buildTool(T,type) {
  const {box,tube,oval,rod,finish}=workshop(T)
  switch(type) {
    case 'pick':
      box(iron,0,-.021,0,.048,.174,.046)
      box(brass,.025,-.063,0,.041,.069,.03,0,0,.29)
      box(tin,0,-.394,0,.026,.596,.028)
      box(orange,0,-.696,0,.067,.064,.054)
      for(const s of sides) {
        rod(iron,[0,-.707,0],[s*.098,-.801,0],.023)
        rod(iron,[s*.098,-.789,0],[s*.046,-.913,0],.022)
        box(orange,s*.041,-.914,0,.038,.052,.041,0,0,-s*.243)
      }
      break
    case 'sweep':
      tube(cedar,0,-.347,0,.021,.018,1.157,8)
      tube(iron,0,-.873,0,.049,.035,.091,8)
      box(orange,0,-.935,0,.321,.064,.108)
      for(let i=-5;i<=5;i++){
        box(i%2?brass:0xd78b37,i*.031,-1.019,0,.035,.133,.087,0,0,i*.047)
      }
      break
    case 'water':
      box(brass,0,0,0,.263,.032,.034)
      for(const s of sides)box(teal,s*.122,-.076,0,.023,.168,.028)
      tube(teal,0,-.252,0,.14,.128,.239,12)
      for(const y of [-.141,-.359])tube(mint,0,y,0,.144,.144,.022,12)
      tube(black,0,-.129,0,.089,.09,.01,10)
      rod(teal,[0,-.301,.102],[0,-.153,.322],.044)
      tube(brass,0,-.147,.34,.029,.065,.062,8,.966)
      break
    case 'repair':
      box(iron,0,-.026,0,.048,.212,.042)
      box(red,0,-.021,0,.052,.175,.046)
      box(tin,0,-.2,0,.043,.15,.026)
      box(tin,0,-.279,0,.144,.053,.035)
      for(const s of sides)box(tin,s*.059,-.322,0,.036,.079,.036,0,0,.118*s)
      oval(brass,0,-.281,.021,.014,.014,.006)
      break
    default: throw Error('Unknown tool ' + type)
  }
  return finish(type,false)
}
