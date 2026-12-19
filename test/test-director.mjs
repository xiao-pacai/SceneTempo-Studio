// Explicit opt-in integration test. Sends a synthetic one-line story to the selected CLI.
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {demo} from '../studio/story.js'
import {livePack} from '../studio/live-import.mjs'
const provider=process.argv[2]
if(!['codex','agy'].includes(provider))throw Error('Specify codex or agy')
const live=process.argv[3]
if(live)livePack(live)
const port=provider==='codex'?4195:4196
const url='http://127.0.0.1:'+port
const server=spawn(process.execPath,['studio/server.mjs'],{env:{...process.env,SCENETEMPO_PORT:String(port)},stdio:['ignore','pipe','inherit']})
try{
 const [start]=await once(server.stdout,'data')
 if(!String(start).includes(url))throw Error('Test port in use')
 server.stdout.pipe(process.stdout)
 const p=demo();p.story='只生成一镜。小橘在教室举手说「我来回答！」。'
 if(live){
  p.actors[0].art=live
  p.story='只生成一镜。小橘在教室微笑着挥手说「大家好！」。动作 wave，表情 wink，请使用素材里的挥手和微笑。'
 }
 const res=await fetch(url+'/api/direct',{method:'POST',headers:{'X-Studio':'local',Origin:url},body:JSON.stringify({p,provider})})
 const data=await res.json()
 if(!res.ok||data?.[0]?.cast?.[0]?.action!==(live?'wave':'raise'))throw Error(JSON.stringify(data).slice(0,400))
 if(live&&data[0].who!=='cat')throw Error('Missing speaker')
 console.log(provider,JSON.stringify(data))
}finally{server.kill()}
