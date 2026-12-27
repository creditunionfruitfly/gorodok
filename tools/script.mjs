import fs from 'node:fs'
const read=name=>JSON.parse(fs.readFileSync('src/data/'+name+'.json'))
const write=(name,data)=>fs.writeFileSync('src/data/'+name+'.json',JSON.stringify(data,null,2)+'\n')
const cast=read('schedules'),chapters=read('chapters'),script={}
const variants={
  nina:['Снег лу́чше не ута́птывать. Под ним спят ко́рни.|Leave the snow loose. The roots are sleeping under it.','К ве́черу расса́ду пора́ заноси́ть в дом.|Time to bring the seedlings inside for the evening.'],
  anya:['Сне́гом прила́вок засы́пало. Бери́ я́годы, пока́ ви́дно!|Snow’s covering my stall. Get the berries while you can see them!','На сего́дня всё. За́втра с утра́ привезу́ мёд.|That’s it for today. I’ll bring honey in the morning.'],
  pavel:['Снег идёт, но доро́гу уже́ расчи́стили.|It’s snowing, but the road’s already clear.','После́дний авто́бус ушёл. До утра́ отдохну́.|The last bus is gone. I’ll rest until morning.'],
  boris:['Снежи́нки оседа́ют на стре́лках. Придётся лезть наве́рх.|The snow’s settling on the hands. I’ll have to climb up.','Слы́шишь бой часо́в? Зна́чит, всё в поря́дке.|Hear the chimes? That means it’s all fine.']
}
function cue(person,key,text){
  if(person==='father')return
  const rows=script[person]??=[],start=rows.at(-1)?.window[1]||0
  const duration=Math.max(2.4,Math.round(10*(1.3+text.ru.replaceAll('́','').length/13))/10)
  text.audioBank='npc_'+person;text.clipKey=key
  rows.push({clipKey:key,window:[start,+(start+duration).toFixed(1)],ru:text.ru,delivery:cast[person.replace(/[23]$/, '')].voice})
}
chapters.forEach((c,i)=>cue('aleksei','ch'+i,c.opening))
for(const id of Object.keys(cast)){
  const name='dialogue/'+id,tree=read(name)
  cue(id,'hello',tree.hello)
  if(variants[id])for(const [i,key] of ['snow','night'].entries()){
    const [ru,en]=variants[id][i].split('|');tree[key]={ru,en};cue(id,key,tree[key])
  }
  for(const [q,node] of Object.entries(tree)){
    if(!node.line)continue
    cue(node.expansion?'aleksei3':id,q,node.line)
    for(const [i,c] of node.choices.entries()){
      cue('aleksei2',q+'a'+i,c.text)
      cue(id,q+'r'+i,c.reply)
    }
  }
  write(name,tree)
}
for (const [actor,lines] of Object.entries(read('neighbors'))) {
 const marks=[0,5.43,12.01,17.5]
 script[actor+'2']=lines.map(({ru,clipKey},i)=>({clipKey,window:marks.slice(i,i+2),ru,delivery:cast[actor].voice}))
}
write('chapters',chapters)
fs.writeFileSync('tools/script.json',JSON.stringify(script,null,2)+'\n')
console.log(Object.entries(script).map(([name,v])=>[name,v.length,v.at(-1).window[1]]))
