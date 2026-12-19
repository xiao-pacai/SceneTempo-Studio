import {spawn} from 'node:child_process'
const link='http://127.0.0.1:4176'
async function running(){
 try{
  const res=await fetch(link+'/api/status',{signal:AbortSignal.timeout(1200)})
  return typeof (await res.json()).video==='boolean'
 }catch{return false}
}
if(!await running()){
 console.log('Starting SceneTempo Studio. Keep this window open while editing. Press Ctrl+C to stop.')
 process.env.SCENETEMPO_PORT='4176'
 await import('./server.mjs')
}
if(await running())spawn('explorer.exe',[link],{windowsHide:true,stdio:'ignore'}).unref()
else throw Error('Cannot open Studio. Is TCP port 4176 already in use?')
