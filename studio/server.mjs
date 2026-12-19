import http from 'node:http'
import {readFile,writeFile,mkdir,mkdtemp,rm,rename,copyFile,stat} from 'node:fs/promises'
import {existsSync,createReadStream} from 'node:fs'
import path from 'node:path'
import {spawn,execFileSync} from 'node:child_process'
import {randomUUID,createHash} from 'node:crypto'
import {once} from 'node:events'
import {chromium} from 'playwright'
import {run,speech,mix} from './audio.mjs'
import {schema,validate,prompt} from './story.js'
import {liveArt,importLive,livePack} from './live-import.mjs'
import {directorSpec,validateChoices} from './live-plan.js'
import {exampleLive} from './live-example.js'
const root=import.meta.dirname, data=path.join(root,'data'),output=path.join(root,'exports'),project=path.join(data,process.env.SCENETEMPO_TEST==='1'?'ui-test.json':'current.json')
await mkdir(output,{recursive:true})
const port=Number(process.env.SCENETEMPO_PORT||4176),origin='http://127.0.0.1:'+port
const executable=(cmd)=>{try{return execFileSync('where.exe',[cmd],{encoding:'utf8',windowsHide:true,stdio:['ignore','pipe','ignore']}).split(/\r?\n/)[0]}catch{return ''}}
let codex=process.env.SCENETEMPO_CODEX||executable('codex.exe')
if(!codex)try{
 const folder=execFileSync('powershell.exe',['-NoProfile','-NonInteractive','-Command','(Get-AppxPackage OpenAI.Codex | Select-Object -First 1).InstallLocation'],{windowsHide:true,encoding:'utf8'}).trim()
 if(folder)codex=path.join(folder,'app/resources/codex.exe')
}catch{}
const agy=executable('agy.exe')||path.join(data,'agy.exe')
let ffmpeg=process.env.SCENETEMPO_FFMPEG||executable('ffmpeg.exe')
if(!ffmpeg)for(const python of [process.env.SCENETEMPO_PYTHON,'python',...Array.from('CDE',drive=>drive+':/anaconda3/python.exe')].filter(Boolean)){
 try{
  const bin=execFileSync(python,['-c','import imageio_ffmpeg as f;print(f.get_ffmpeg_exe())'],{encoding:'utf8',windowsHide:true,stdio:['ignore','pipe','ignore']}).trim()
  if(existsSync(bin)){ffmpeg=bin;break}
 }catch{}
}
const status={codex:existsSync(codex),agy:existsSync(agy),video:existsSync(ffmpeg)}
const jobs=new Map()
const allowed=/^(?:[a-f0-9]{64}\.(?:png|webp|jpeg)|parts|teacher|classroom|courtyard)$/
function check(p){
 if(!p||typeof p.story!=='string'||p.story.length>12000||typeof p.title!=='string'||!p.actors?.length||!p.backgrounds?.length)throw Error('项目文件不完整')
 for(const list of [p.actors,p.backgrounds]){
  if(!Array.isArray(list)||list.length>100||new Set(list.map(x=>x.id)).size!==list.length)throw Error('素材清单异常')
  for(const a of list){
   if(!/^[\w-]{1,80}$/.test(a.id)||typeof a.name!=='string'||typeof a.art!=='string'||!(allowed.test(a.art)||list===p.actors&&liveArt.test(a.art)))throw Error('素材格式不正确')
   if(a.art.includes('.')&&!existsSync(path.join(data,'media',a.art)))throw Error('本机缺少素材文件：'+a.name)
  }
 }
 validate(p,p.shots)
 for(const a of p.actors)if(liveArt.test(a.art))validateChoices(a,livePack(a.art),p.shots)
 for(const s of p.shots)if(!/^[\w-]{1,80}$/.test(s.id)||s.delay!=null&&(!Number.isFinite(s.delay)||s.delay<0||s.delay>45))throw Error('镜头元数据错误')
 if(new Set(p.shots.map(s=>s.id)).size!==p.shots.length)throw Error('镜头编号重复')
 return p
}
async function director({provider,p,instruction,one,model}){
 if(!['codex','agy'].includes(provider)||!status[provider])throw Error('未发现对应命令行工具，请检查设置')
 const tmp=await mkdtemp(path.join(data,'plan-'))
 try{
  const spec=path.join(tmp,'shots.json'),answer=path.join(tmp,'answer.json')
  const live=directorSpec(p,schema,livePack)
  await writeFile(spec,JSON.stringify(live.schema))
  const message=prompt(p,String(instruction||'').slice(0,800),one)+live.hint
  const m=model&&/^[a-zA-Z0-9_./:-]{1,100}$/.test(model)?['--model',model]:[]
  const args=provider==='codex'?['exec','--ephemeral','--skip-git-repo-check','--sandbox','read-only','--output-schema',spec,'-o',answer,...m,'-']:['--mode','plan','--disable-slash-commands','--output-format','json','--json-schema',spec,...m,'-p',message]
  const job=run(provider==='codex'?codex:agy,args,{cwd:tmp,windowsHide:true,timeout:180000,maxBuffer:5e6})
  job.child.stdin?.on('error',()=>{});job.child.stdin?.end(provider==='codex'?message:'')
  const res=await job
  const envelope=provider==='agy'?JSON.parse(res.stdout):{}
  const doc=provider==='codex'?JSON.parse(await readFile(answer,'utf8')):(envelope.structured_output||JSON.parse(envelope.response||'{}'))
  const shots=validate(p,doc?.shots)
  for(const a of p.actors)if(liveArt.test(a.art))validateChoices(a,livePack(a.art),shots,true)
  if(one&&shots.length!==1)throw Error('单镜重写需要返回一镜')
  return shots.map(s=>({...s,id:randomUUID(),delay:0}))
 }catch(e){
  if(e.message.startsWith('第 '))throw e
  throw Error((provider==='codex'?'Codex':'Antigravity')+' 未返回有效分镜。请检查命令行登录、可用模型和网络，原分镜已保留。')
 }finally{await rm(tmp,{recursive:true,force:true})}
}
async function movie(p,job){
 let browser,enc
 const tmp=await mkdtemp(path.join(data,'film-'))
 try{
  if(!status.video)throw Error('未找到 FFmpeg，请配置 SCENETEMPO_FFMPEG')
  const sounds=p.mute?[]:await speech(p)
  let frames=0
  p.shots.forEach((s,i)=>{s.duration=Math.max(s.duration,(sounds[i]?.length||0)+.3);s.frames=Math.ceil(s.duration*24);frames+=s.frames})
  const wav=path.join(tmp,'mix.wav'),mp4=path.join(tmp,'film.mp4')
  await mix(p.shots,sounds,wav)
  job.stage='启动渲染'
  const options={headless:true,args:p.actors.some(a=>liveArt.test(a.art))?['--use-angle=swiftshader-webgl']:[]}
  browser=await chromium.launch({...options,channel:'chrome'}).catch(()=>chromium.launch({...options,channel:'msedge'}))
  const tab=await browser.newPage()
  await tab.goto(origin+'/film.html')
  await tab.evaluate(([project,audio])=>window.setup(project,audio),[p,sounds])
  enc=spawn(ffmpeg,['-loglevel','error','-y','-f','image2pipe','-framerate','24','-vcodec','mjpeg','-i','pipe:0','-i',wav,'-c:v','libx264','-threads','4','-preset','veryfast','-crf','17','-pix_fmt','yuv420p','-c:a','aac','-movflags','+faststart',mp4],{windowsHide:true,stdio:['pipe','ignore','inherit']})
  const finished=once(enc,'close');finished.catch(()=>{});enc.stdin.on('error',()=>{})
  let n=0
  for(const [i,s] of p.shots.entries()){
   job.stage='渲染镜头 '+(i+1)+' / '+p.shots.length
   for(let j=0;j<s.frames;j++){
    const jpg=await tab.evaluate(([i,t])=>window.renderFrame(i,t),[i,j/24])
    await new Promise((resolve,reject)=>enc.stdin.write(Buffer.from(jpg,'base64'),e=>e?reject(e):resolve()))
    job.progress=Math.floor(++n/frames*99)
   }
  }
  enc.stdin.end()
  if((await finished)[0]!==0)throw Error('视频编码失败')
  const name='SceneTempo-'+Date.now()+'.mp4'
  await rename(mp4,path.join(output,name))
  Object.assign(job,{progress:100,stage:'导出完成',file:name})
 }catch(e){console.error(e);job.error='导出失败：'+e.message.slice(0,180)}
 finally{if(enc?.exitCode===null)enc.kill();await browser?.close();await rm(tmp,{recursive:true,force:true}).catch(()=>{})}
}
const types={'.js':'text/javascript','.html':'text/html','.css':'text/css','.png':'image/png','.jpeg':'image/jpeg','.webp':'image/webp','.wav':'audio/wav','.mp4':'video/mp4','.svg':'image/svg+xml'}
Object.assign(types,{'.live':'application/json','.json':'application/json','.moc3':'application/octet-stream','.vert':'text/plain','.frag':'text/plain'})
status.live2d=existsSync(path.join(root,'vendor','framework.js'))&&existsSync(path.join(root,'vendor','live2dcubismcore.min.js'))
// Bootstrap only the two bundled examples. Never load a user's project as a seed.
if(status.live2d)for(const actor of exampleLive.actors){
 try{livePack(actor.art)}catch{
  try{
   const archive=path.join(root,'..','Live2D',actor.id==='cat'?'小橘.zip':'林老师.zip')
   const {art}=await importLive(await readFile(archive),false)
   if(art!==actor.art)throw Error('模型与示例不匹配，请重新生成 live-example.js')
  }catch(error){console.warn('Live2D 示例缺少素材',actor.name,error.message)}
 }
}
const server=http.createServer(async(req,res)=>{
 const json=(body,code=200)=>{res.writeHead(code,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(body))}
 try{
  if(req.headers.host!=='127.0.0.1:'+port||req.headers.origin&&req.headers.origin!==origin)return json({},403)
  const route=new URL(req.url,origin).pathname
  res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Cross-Origin-Resource-Policy','same-origin')
  if(req.method==='GET'){
   if(route==='/api/status')return json(status)
   if(route==='/api/current')return json(existsSync(project)?JSON.parse(await readFile(project,'utf8')):null)
   if(route.startsWith('/api/job/'))return json(jobs.get(route.split('/').at(-1))||{error:'未找到导出任务'})
   let file
   if(route==='/')file=path.join(root,'index.html')
   else if(route==='/samples/preview.mp4')file=path.join(root,'..','samples','preview.mp4')
   else if(/^\/src\/core\/[\w-]+\.js$/.test(route))file=path.join(root,'..',route)
   else if(/^\/[\w-]+\.(html|js|css|svg)$/.test(route)||/^\/assets\/[\w-]+\.png$/.test(route)||/^\/exports\/SceneTempo-\d+\.mp4$/.test(route))file=path.join(root,route)
   else if(/^\/vendor\/(?:framework\.js|live2dcubismcore\.min\.js|shaders\/\w+\.(?:frag|vert))$/.test(route))file=path.join(root,route)
   else if(/^\/media\/[0-9a-f]{64}\.(png|webp|jpeg|wav|live|moc3|json)$/.test(route))file=path.join(data,route)
   if(!file||!existsSync(file))return json({},404)
   res.writeHead(200,{'Content-Type':types[path.extname(file)],'Content-Length':(await stat(file)).size,'Cache-Control':'no-cache'})
   return createReadStream(file).pipe(res)
  }
  if(req.method!=='POST'||req.headers.origin!==origin||req.headers['x-studio']!=='local')return json({},403)
  let size=0,chunks=[]
  const live=route==='/api/live-zip'||route==='/api/live-folder',limit=live?160:12
  for await(const chunk of req){size+=chunk.length;if(size>limit*1024*1024)throw Error('文件不能超过 '+limit+' MB');chunks.push(chunk)}
  const bytes=Buffer.concat(chunks)
  if(live)return json(await importLive(bytes,route==='/api/live-folder'))
  if(route==='/api/media'){
   const ext=bytes.toString('hex',0,4)==='89504e47'?'png':bytes.toString('hex',0,2)==='ffd8'?'jpeg':bytes.toString('ascii',8,12)==='WEBP'?'webp':''
   if(!ext)throw Error('请上传 PNG、JPG 或 WebP')
   const name=createHash('sha256').update(bytes).digest('hex')+'.'+ext
   await writeFile(path.join(data,'media',name),bytes);return json({name})
  }
  const body=JSON.parse(bytes.toString('utf8')),p=check(body.p)
  if(route==='/api/check')return json({ok:true})
  if(route==='/api/stop'){
   if([...jobs.values()].some(j=>!j.file&&!j.error))throw Error('请等视频导出完成再关闭服务。')
   json({ok:true})
   server.close()
   return
  }
  if(route==='/api/current'){
   const next=path.join(data,randomUUID()+'.tmp')
   await writeFile(next,JSON.stringify(p,null,2))
   if(existsSync(project))await copyFile(project,project+'.bak')
   await rename(next,project);return json({ok:true})
  }
  if(route==='/api/direct')return json(await director(body))
  if(route==='/api/speech')return json(await speech(p))
  if(route==='/api/export'){
   if([...jobs.values()].some(x=>!x.file&&!x.error))throw Error('已有导出任务，请稍后再试')
   const id=randomUUID(),job={progress:0,stage:'准备音轨'}
   jobs.set(id,job);movie(p,job);return json({id})
  }
  return json({},404)
 }catch(e){json({error:e.message.slice(0,300)},400)}
})
server.on('error',e=>{if(e.code!=='EADDRINUSE')throw e;console.log('Studio port already in use')})
server.listen(port,'127.0.0.1',()=>{console.log('SceneTempo Studio  '+origin,status)
 if(process.argv.includes('--open'))spawn('explorer.exe',[origin],{windowsHide:true,stdio:'ignore'}).unref()
})
