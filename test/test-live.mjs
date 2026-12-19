// Integration test with an explicitly provided model. Uses a separate project from the editor.
import {chromium} from 'playwright'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import assert from 'node:assert/strict'
import path from 'node:path'
import {stat} from 'node:fs/promises'

const file=process.argv[2]
if(!file)throw Error('npm run test:live -- <模型文件夹或 ZIP> [--export]')
const folder=(await stat(file)).isDirectory()
const port=4197,url='http://127.0.0.1:'+port
const server=spawn(process.execPath,['studio/server.mjs'],{cwd:path.join(import.meta.dirname,'..'),env:{...process.env,SCENETEMPO_TEST:'1',SCENETEMPO_PORT:String(port)},stdio:['ignore','pipe','inherit']})
let browser
try{
 const [start]=await once(server.stdout,'data')
 assert.ok(String(start).includes(url))
 browser=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=swiftshader-webgl']})
 const page=await browser.newPage({viewport:{width:1440,height:900}})
 const errors=[]
 page.on('pageerror',e=>{errors.push(e.message);console.error(e)})
 page.on('console',msg=>{if(msg.type()==='error')console.warn(msg.text().slice(0,240))})
 page.setDefaultTimeout(15000)
 await page.goto(url)
 await page.waitForFunction(()=>window.studioReady)
 const click=s=>page.locator(s).first().click()
 const read=()=>page.evaluate(()=>fetch('/api/current').then(r=>r.json()))
 await click('#project');await click('#example')
 await click('[data-tab=actors]');await click('#createLive')
 await page.locator(folder?'#liveFolder':'#liveZip').setInputFiles(file)
 await page.waitForFunction(()=>document.querySelector('#lip')||document.querySelector('#info')?.textContent.includes('未导入'))
 console.log('Import:',await page.innerText('#info'))
 assert.ok(await page.locator('#lip').count())
 await page.fill('#assetName','测试甲')
 await click('#liveSummary summary')
 async function pick(field,re){
  const opts=await page.locator(field+' option').evaluateAll(nodes=>nodes.slice(2).map(o=>[o.value,o.textContent]))
  return (opts.find(([,label])=>re.test(label))||opts[0])?.[0]
 }
 const motion=await pick('#bind-wave',/wave|挥手/i)
 const expression=await pick('#bind-wink',/wink|smile|眨眼|笑/i)
 if(motion)await page.selectOption('#bind-wave',motion)
 if(expression)await page.selectOption('#bind-wink',expression)
 await click('#apply');await click('[data-use="2"]')
 await click('[data-tab=story]')
 await page.fill('#story','测试甲挥手说：“大家好！”')
 await click('#plan')
 await page.waitForFunction(()=>!document.querySelector('#dialog').open||document.querySelector('#dialog h2').textContent==='操作未完成')
 if(await page.locator('#dialog[open]').count())throw Error(await page.innerText('#dialog'))
 await page.waitForSelector('#motion')
 if(motion)await page.selectOption('#motion',motion)
 if(expression)await page.selectOption('#expression',expression)
 await page.locator('#strength').fill('85')
 await click('#flip')
 await page.waitForFunction(()=>document.querySelector('#saved').textContent==='已保存')
 const p=await read(),a=p.shots[0].cast[0],person=p.actors[2]
 assert.equal(p.shots.length,1);assert.equal(person.id,a.id)
 assert.equal(a.action,'wave');assert.equal(p.shots[0].who,a.id);assert.equal(a.strength,85)
 if(motion)assert.equal(a.motion,motion)
 if(expression)assert.equal(a.expression,expression)
 await page.reload();await page.waitForFunction(()=>window.studioReady)
 await click('.tile')
 assert.equal(await page.inputValue('#strength'),'85')
 await page.screenshot({path:'studio/data/live-ui.jpg',quality:92})
 await click('#single');await page.waitForTimeout(1300)
 await page.waitForFunction(()=>document.querySelector('#clock').textContent.slice(0,7)!=='00:00.0')
 await page.waitForTimeout(2600)
 const measurements=await page.evaluate(async p=>{
  const {liveInfo}=await import('./live.js')
  const {renderer}=await import('./rig.js')
  const info=liveInfo(p.actors[2]),c=document.createElement('canvas');c.width=1280;c.height=720
  const r=renderer(c);await r.preload(p)
  const s=p.shots[0],a=s.cast[0]
  const res=await fetch('/api/speech',{method:'POST',headers:{'X-Studio':'local'},body:JSON.stringify({p})})
  if(!res.ok)throw Error(await res.text())
  const [{env}]=await res.json()
  const at=env.indexOf(Math.max(...env))/30+.1
  function frame(t,voice){
   r.draw(p,s,t,voice)
   return c.toDataURL()
  }
  const first=frame(at,env)
  const mouth=info.readParameter(info.lips[0])
  frame(at+1,env)
  const repeat=frame(at,env)
  const base=frame(at,null)
  const silent=info.readParameter(info.lips[0])
  const who=s.who;s.who='';frame(at,env);s.who=who
  if(info.readParameter(info.lips[0])!==silent)throw Error('旁白不应驱动人物口型')
  const alt=frame(at+.4,null)
  const normal=frame(.65,null)
  a.motion='off';const disabled=frame(.65,null)
  a.expression='off';const neutral=frame(.65,null)
  return {motion:normal!==disabled,expression:disabled!==neutral,repeat:first===repeat,animated:base!==alt,voice:first!==base,lips:info.lips,peak:Math.max(...env),mouth,silent}
 },p)
 console.log(measurements)
 assert.ok(measurements.animated&&measurements.peak>0)
 assert.ok(measurements.repeat,'同一时刻的画面应一致')
 if(process.argv.includes('--bundled'))assert.ok(measurements.motion&&measurements.expression&&measurements.voice,'示例模型的动作、表情和口型均应改变画面')
 if(measurements.lips.length)assert.ok(measurements.mouth>0,'朗读峰值处应张嘴')
 if(process.argv.includes('--export')){
  await click('#export')
  await page.waitForFunction(()=>document.querySelector('#dialog a')||document.querySelector('#dialog h2').textContent==='操作未完成',null,{timeout:170000})
  console.log(await page.innerText('#dialog'))
  assert.ok(await page.locator('#dialog a').count())
 }
 assert.deepEqual(errors,[])
 if(await page.locator('#dialog[open] #close').count())await click('#close')
 await click('#project');await click('#example')
 await page.waitForFunction(()=>document.querySelectorAll('.tile').length===8&&document.querySelector('#saved').textContent==='已保存')
}finally{await browser?.close();server.kill()}
