import {chromium} from 'playwright'
import {preview} from 'vite'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const chapters=JSON.parse(fs.readFileSync('src/data/chapters.json'))
const server=await preview({base:'./',preview:{port:4276,host:'127.0.0.1'}})
const browser=await chromium.launch({args:['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader'],executablePath:process.env.CHROMIUM_PATH})
const errors=[]
try{
 const page=await browser.newPage({viewport:{width:900,height:580},deviceScaleFactor:.3})
 page.setDefaultTimeout(90000)
 page.on('pageerror',e=>{errors.push(e.message);console.warn(e)})
 page.on('response',res=>{if(res.status()>=400)errors.push(res.url())})
 // The smoke suite renders the real scene. Run long-route logic with painting
 // suppressed, still exercising the scheduler, physics, input and progression.
 await page.addInitScript(()=>{
    for(const k of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced'])WebGL2RenderingContext.prototype[k]=()=>{}
    const next=requestAnimationFrame.bind(window)
    let prev=performance.now()
    window.requestAnimationFrame=fn=>next(t=>{prev=Math.max(t,prev+120);fn(prev)})
 })
 await page.goto(server.resolvedUrls.local[0])
 const b=k=>page.locator('[data-cmd="'+k+'"]:visible').first()
 const click=async k=>{await b(k).waitFor();await page.evaluate(k=>{const el=[...document.querySelectorAll("[data-cmd]")].find(x=>x.dataset.cmd===k&&x.offsetWidth);if(!el)throw Error(k+" button disappeared");el.click()},k)}
 await click('start')
 for(const [i,c] of chapters.entries()){
   await click('skip')
   for(const [j,q] of c.steps.entries()){
     await b('go').waitFor()
     console.log('Step',q.key,q.target)
     await click("go");await page.waitForFunction(()=>!document.getElementById("layer").hidden||document.querySelector("#quest [data-cmd=stop]"),null,{timeout:4500})
     if(q.target==='sort')await click('chore:пластик')
     if(q.target==='repair')await click('chore:ключ')
     const node=JSON.parse(fs.readFileSync('src/data/dialogue/'+q.speaker+'.json'))[q.key]
     if(node.choices.length)await click(j%2===0||node.choices[1].gate?'reply:0':'reply:1')
     await click('next')
     const state=await page.evaluate(()=>JSON.parse(localStorage.getItem('gorodok.1.resume')))
     assert.ok(state.flags[q.key],q.key)
   }
 }
 await click('skip');await click('close')
 const data=await page.evaluate(()=>JSON.parse(localStorage.getItem('gorodok.1.resume')))
 assert.equal(data.ended,true)
 assert.deepEqual(errors,[])
 console.log('Finished story',data.chores,data.album.length)
}finally{await browser.close();await server.close()}
