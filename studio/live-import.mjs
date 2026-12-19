import {createHash} from 'node:crypto'
import {readFileSync,existsSync} from 'node:fs'
import {writeFile} from 'node:fs/promises'
import path from 'node:path'
import {unzipSync} from 'fflate'

const media=path.join(import.meta.dirname,'data','media')
const allowed=/\.(?:png|moc3|(?:model3|pose3|motion3|exp3|physics3)\.json)$/i
const digest=b=>createHash('sha256').update(b).digest('hex')
const json=b=>JSON.parse(b.toString('utf8').replace(/^\uFEFF/,''))
const basename=f=>path.posix.basename(f).replace(/\.(?:motion3|exp3|model3)\.json$/i,'')
export const liveArt=/^[0-9a-f]{64}\.live$/
function clean(f){
 if(typeof f!=='string'||!f||f.length>650||/[:\0]|^[\\/]/.test(f))throw Error('模型包含无效路径')
 const n=path.posix.normalize(f.replaceAll('\\','/'))
 if(n.startsWith('../')||n==='..')throw Error('模型文件必须在导入目录内')
 return n
}
export function unpack(buf,folder){
 const entries=new Map()
 let total=0,count=0
 function include(name,size){
  if(!allowed.test(name)||/(^|\/)(__MACOSX\/|\._)/i.test(name))return false
  if(!Number.isSafeInteger(size)||size<1||size>64*1024**2||(total+=size)>240*1024**2||++count>800)throw Error('模型超出限制，最多 800 个文件，单个 64 MB，展开后 240 MB')
  return true
 }
 function add(name,data){
  const key=clean(name).toLowerCase()
  if(entries.has(key))throw Error('模型里有同名文件 '+name)
  entries.set(key,Buffer.from(data.buffer,data.byteOffset,data.byteLength))
 }
 if(folder){
  const len=buf.readUInt32LE()
  if(len>1024**2)throw Error('目录清单过大')
  const files=json(buf.subarray(4,4+len))
  let i=4+len
  for(const [name,size] of files){
   if(!include(name,size)||i+size>buf.length)throw Error('目录清单无效')
   add(name,buf.subarray(i,i+size));i+=size
  }
  if(i!==buf.length)throw Error('目录文件不完整')
 }else{
  const files=unzipSync(buf,{filter:f=>include(f.name,f.originalSize)})
  for(const [name,data] of Object.entries(files))add(name,data)
 }
 return entries
}
export async function importLive(buf,folder){
 const files=unpack(buf,folder)
 const roots=[...files.keys()].filter(k=>k.endsWith('.model3.json'))
 if(roots.length!==1)throw Error('请选择只包含一个 .model3.json 的模型文件夹或 ZIP')
 const root=roots[0],base=path.posix.dirname(root),doc=json(files.get(root)),ref=doc.FileReferences
 if(!ref?.Moc||!Array.isArray(ref.Textures)||!ref.Textures.length||ref.Textures.length>24)throw Error('模型缺少 MOC3 或 PNG 贴图')
 // Only content digests become paths. Never extract archive names to disk.
 const assets=new Map(),used=new Set()
 let pixels=0
 function asset(name,type,absolute=false){
  if(typeof name!=='string'||!name.toLowerCase().endsWith('.'+type))throw Error('无效的模型引用 '+String(name))
  const key=clean(absolute?name:base+'/'+name).toLowerCase(),b=files.get(key)
  if(!b)throw Error('模型缺少 '+name+'，请连同子文件夹一起导入')
  used.add(key)
  const ext=type==='png'||type==='moc3'?type:'json'
  if(ext==='moc3'&&b.toString('ascii',0,4)!=='MOC3')throw Error('无效的 MOC3 文件')
  if(ext==='png'){
   if(b.toString('hex',0,8)!=='89504e470d0a1a0a'||b.readUInt32BE(16)>8192||b.readUInt32BE(20)>8192||(pixels+=b.readUInt32BE(16)*b.readUInt32BE(20))>67108864)throw Error('请检查 PNG 格式及分辨率，贴图总像素上限 64 M')
  }
  if(ext==='json'){
   if(b.length>8*1024**2)throw Error('模型参数文件过大')
   const o=json(b)
   if(type==='motion3.json'&&(!Array.isArray(o.Curves)||o.Curves.length!==o.Meta?.CurveCount||!(o.Meta?.Duration>0)))throw Error('动作文件无效 '+name)
   if(type==='exp3.json'&&!Array.isArray(o.Parameters))throw Error('表情文件无效 '+name)
  }
  const file=digest(b)+'.'+ext
  assets.set(file,b)
  return file
 }
 const group=name=>doc.Groups?.find(x=>x.Name===name)?.Ids?.filter(x=>typeof x==='string')||[]
 const pack={moc:asset(ref.Moc,'moc3'),textures:ref.Textures.map(x=>asset(x,'png')),eyes:group('EyeBlink'),lips:group('LipSync'),motions:[],expressions:[]}
 if(ref.Physics)pack.physics=asset(ref.Physics,'physics3.json')
 if(ref.Pose)pack.pose=asset(ref.Pose,'pose3.json')
 for(const [group,clips] of Object.entries(ref.Motions||{}))for(const clip of clips){
  pack.motions.push({name:(group+' · '+basename(clip.File)).slice(0,90),file:asset(clip.File,'motion3.json')})
 }
 for(const e of ref.Expressions||[])pack.expressions.push({name:String(e.Name||basename(e.File)).slice(0,90),file:asset(e.File,'exp3.json')})
 // Some editors export animations alongside the model without listing them in FileReferences.
 for(const f of files.keys())if(!used.has(f)){
  if(f.endsWith('.motion3.json'))pack.motions.push({name:basename(f),file:asset(f,'motion3.json',true)})
  if(f.endsWith('.exp3.json'))pack.expressions.push({name:basename(f),file:asset(f,'exp3.json',true)})
 }
 const data=JSON.stringify(pack),art=digest(data)+'.live'
 for(const [file,b] of assets)await writeFile(path.join(media,file),b)
 await writeFile(path.join(media,art),data)
 return {art,name:basename(ref.Moc).replace(/\.moc3$/i,'').slice(0,24)}
}
export function livePack(art){
 if(!liveArt.test(art))throw Error('模型引用无效')
 const pack=json(readFileSync(path.join(media,art)))
 for(const name of [pack.moc,...pack.textures,pack.physics,pack.pose,...pack.motions.map(x=>x.file),...pack.expressions.map(x=>x.file)].filter(Boolean)){
  if(!/^[a-f0-9]{64}\.(?:moc3|json|png)$/.test(name)||!existsSync(path.join(media,name)))throw Error('本机缺少模型文件，请复制完整的 studio/data/media')
 }
 return pack
}
