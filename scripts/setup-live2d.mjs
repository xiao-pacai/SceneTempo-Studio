// Explicit, opt-in SDK installation. Do not bundle Cubism SDK files in Git.
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {mkdtemp,mkdir,readFile,writeFile,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import path from 'node:path'
import {unzipSync} from 'fflate'
const work=await mkdtemp(path.join(tmpdir(),'scenetempo-sdk-'))
try{
 async function obtain(file,url,hash,local){
  const target=path.join(work,file)
  if(local)await writeFile(target,await readFile(local))
  else execFileSync(process.platform==='win32'?'curl.exe':'curl',['-fsSL','--retry','2','--max-time','100','--proto','=https','--proto-redir','=https',url,'-o',target],{windowsHide:true,stdio:'inherit'})
  const bytes=await readFile(target)
  if(createHash('sha256').update(bytes).digest('hex')!==hash)throw Error('文件校验失败，请检查来源和版本 '+file)
  return bytes
 }
 const [zip,core]=process.argv.slice(2)
 await obtain('core.js','https://cubism.live2d.com/sdk-web/core/06/live2dcubismcore.min.js','8741f739779b5d5210872bd3d7d99f0f1e56e6c87409e7d26d6bb4b80aa1ef47',core)
 const archive=await obtain('framework.zip','https://codeload.github.com/Live2D/CubismWebFramework/zip/refs/tags/5-r.5','90de67c1dfe764d20feb532653c194c066e28de590aa6a4204247a2d562b2bfb',zip)
 for(const [name,data] of Object.entries(unzipSync(archive))){
  if(!/^CubismWebFramework-5-r\.5\/(?:LICENSE\.md|src\/[\w/-]+\.ts|Shaders\/WebGL\/\w+\.(?:vert|frag))$/.test(name))continue
  const file=path.join(work,name)
  await mkdir(path.dirname(file),{recursive:true})
  await writeFile(file,data)
 }
 execFileSync(process.execPath,[path.join(import.meta.dirname,'build-cubism.mjs'),path.join(work,'CubismWebFramework-5-r.5'),path.join(work,'core.js')],{stdio:'inherit',windowsHide:true})
 console.log('Live2D 已就绪，请重启工作台。')
}finally{await rm(work,{recursive:true,force:true})}
