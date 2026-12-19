// Rebuild with the extracted official CubismWebFramework 5-r.5 and Core 06 for Web.
import {build} from 'esbuild'
import {mkdir,copyFile,readFile,cp} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import path from 'node:path'
const [dir,core]=process.argv.slice(2),out=path.resolve(import.meta.dirname,'../studio/vendor')
if(!core||createHash('sha256').update(await readFile(core)).digest('hex')!=='8741f739779b5d5210872bd3d7d99f0f1e56e6c87409e7d26d6bb4b80aa1ef47')throw Error('请核对官方 Core 06 文件和版本')
await mkdir(out,{recursive:true})
const modules=['live2dcubismframework','model/cubismusermodel','motion/cubismmotionqueueentry','motion/cubismmotion','motion/cubismexpressionmotion','math/cubismmatrix44','rendering/cubismshader_webgl','physics/cubismphysics','effect/cubismpose']
await build({stdin:{contents:modules.map(x=>'export * from "./'+x+'.ts"').join('\n'),resolveDir:path.resolve(dir,'src')},bundle:true,format:'esm',minify:true,legalComments:'inline',banner:{js:'/* Cubism Web Framework 5-r.5 © Live2D Inc. See LICENSE.md */'},outfile:path.join(out,'framework.js')})
await cp(path.join(dir,'Shaders','WebGL'),path.join(out,'shaders'),{recursive:true})
await copyFile(path.join(dir,'LICENSE.md'),path.join(out,'LICENSE.md'))
await copyFile(core,path.join(out,'live2dcubismcore.min.js'))
