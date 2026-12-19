import fs from 'node:fs'
import path from 'node:path'
import {zipSync} from 'fflate'
import {puppet,parameters} from './puppets.mjs'
import {atlas} from './atlas.mjs'
import {physics,clips} from './clips.mjs'
const out=path.resolve(import.meta.dirname,'../../Live2D')
for(const [name,teacher] of [['小橘',false],['林老师',true]]){
 const files={}
 function save(file,data){
  const dest=path.join(out,name,file)
  fs.mkdirSync(path.dirname(dest),{recursive:true})
  files[file]=Buffer.isBuffer(data)?data:Buffer.from(JSON.stringify(data,null,2))
  fs.writeFileSync(dest,files[file])
 }
 const refs={Moc:name+'.moc3',Textures:['textures/parts.png','textures/features.png'],Physics:'sway.physics3.json',DisplayInfo:'params.cdi3.json',Motions:{},Expressions:[]}
 save(refs.Moc,puppet(teacher))
 save(refs.Textures[0],fs.readFileSync(path.join(import.meta.dirname,'../assets',teacher?'teacher.png':'parts.png')))
 save(refs.Textures[1],await atlas(teacher))
 save(refs.Physics,physics())
 clips(refs,save)
 save(refs.DisplayInfo,{Version:3,Parameters:Object.keys(parameters).map(Id=>({Id,GroupId:'',Name:Id.substring(5)})),Parts:[{Id:'PartRoot',Name:name}],ParameterGroups:[]})
 save(name+'.model3.json',{Version:3,FileReferences:refs,Groups:[{Target:'Parameter',Name:'EyeBlink',Ids:['ParamEyeLOpen','ParamEyeROpen']},{Target:'Parameter',Name:'LipSync',Ids:['ParamMouthOpenY']}],HitAreas:[]})
 fs.writeFileSync(path.join(out,name+'.zip'),zipSync(files,{level:6}))
 console.log(name,files[refs.Moc].length,'bytes')
}
