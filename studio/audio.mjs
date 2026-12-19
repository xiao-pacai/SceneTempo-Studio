import {readFile,writeFile,mkdtemp,mkdir,rename,rm} from 'node:fs/promises'
import {existsSync} from 'node:fs'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import {createHash} from 'node:crypto'
import path from 'node:path'
export const run=promisify(execFile)
const data=path.join(import.meta.dirname,'data'),cache=path.join(data,'media')
await mkdir(cache,{recursive:true})
function samples(wav){
 const start=wav.indexOf('data',32)+8,fmt=wav.indexOf('fmt ')+8
 if(start<8||wav.readUInt16LE(fmt+14)!==16||wav.readUInt16LE(fmt+2)!==1)throw Error('语音格式无法解析')
 const rate=wav.readUInt32LE(fmt+4)
 let end=wav.length-2
 while(end>start&&Math.abs(wav.readInt16LE(end))<120)end-=2
 const out=new Int16Array(Math.ceil((end-start)/2*16000/rate))
 for(let i=0;i<out.length;i++)out[i]=wav.readInt16LE(start+2*Math.floor(i*rate/16000))
 return out
}
function pack(a){
 const b=Buffer.alloc(44+a.byteLength)
 b.write('RIFF');b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16)
 b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(16000,24);b.writeUInt32LE(32000,28)
 b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(a.byteLength,40)
 Buffer.from(a.buffer,a.byteOffset,a.byteLength).copy(b,44)
 return b
}
export async function speech(p){
 const lines=p.shots.map(s=>{
  const voice=p.actors.find(a=>a.id===s.who)?.voice||'Kangkang'
  const id=createHash('sha256').update(voice+'\0'+s.line).digest('hex')
  return {voice,id,line:s.line}
 })
 const needed=[...new Map(lines.filter(x=>x.line&&!existsSync(path.join(cache,x.id+'.wav'))).map(x=>[x.id,x])).values()]
 if(needed.length){
  const temp=await mkdtemp(path.join(data,'voice-'))
  try{
   await writeFile(path.join(temp,'lines.json'),JSON.stringify(needed))
   await run('powershell.exe',['-NoProfile','-NonInteractive','-File',path.join(import.meta.dirname,'speech.ps1'),temp],{windowsHide:true,timeout:120000})
   for(const x of needed){
    const pcm=samples(await readFile(path.join(temp,x.id+'.wav')))
    await writeFile(path.join(temp,x.id+'.ready'),pack(pcm))
    await rename(path.join(temp,x.id+'.ready'),path.join(cache,x.id+'.wav'))
   }
  }catch(e){console.warn(e.message);throw Error('中文配音失败，请检查 Windows 中文语音包及 PowerShell 脚本权限，或关闭配音。')}
  finally{await rm(temp,{recursive:true,force:true})}
 }
 return Promise.all(lines.map(async x=>{
  if(!x.line)return null
  const name=x.id+'.wav',b=await readFile(path.join(cache,name))
  const a=new Int16Array(b.buffer,b.byteOffset+44,(b.length-44)/2)
  const env=[]
  for(let i=0;i<a.length;i+=533){
   let sum=0
   for(let k=i;k<Math.min(i+533,a.length);k++)sum+=a[k]*a[k]
   env.push(Math.min(1,Math.sqrt(sum/533)/3000))
  }
  return {name,env,length:a.length/16000}
 }))
}
export async function mix(shots,sounds,file){
 const output=new Int16Array(Math.round(shots.reduce((sum,s)=>sum+s.frames,0)*16000/24))
 let frame=0
 for(let i=0;i<shots.length;i++){
  if(sounds[i]){
   const b=await readFile(path.join(cache,sounds[i].name))
   const pcm=new Int16Array(b.buffer,b.byteOffset+44,(b.length-44)/2)
   output.set(pcm,Math.round(frame*16000/24)+1600)
  }
  frame+=shots[i].frames
 }
 await writeFile(file,pack(output))
}
