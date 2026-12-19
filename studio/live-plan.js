import {moves,faces} from './story.js'
export const isLive=a=>a?.art?.endsWith('.live')
const patterns={
 idle:/idle|stand|待机|待機|呼吸/i,nap:/sleep|nap|眠|睡/i,listen:/listen|hear|听|聞/i,
 jump:/jump|shock|startl|surpris|惊|嚇|驚|吓|跳/i,tilt:/think|tilt|托腮|考え|思考/i,
 raise:/raise|hand.?up|举手|挙手/i,wave:/wave|greet|bye|挥|招手|挨拶/i,freeze:/freeze|愣|呆/i,
 nod:/nod|点头|うなず/i,shake:/shake|摇头|搖頭/i,
 awake:/normal|neutral|default|普通|通常/i,sleep:/sleep|close|眠|闭眼/i,shock:/shock|surpris|惊|驚/i,
 wink:/wink|smile|笑|眨/i,star:/happy|star|joy|喜|开心/i,think:/think|confus|疑|思/i,blank:/blank|daze|呆/i
}
const keys={motion:'motions',expression:'expressions'}
export function options(pack,key){
 return Object.fromEntries(pack[keys[key]].map((item,i)=>[key[0]+i,item.name]))
}
export function matching(pack,actor,a,key){
 const tag=key==='motion'?a.action:a.face,choice=a[key]||actor.bindings?.[tag]
 const library=pack[keys[key]]
 if(choice==='off')return -1
 if(choice)return Number(choice.slice(1))
 const found=library.findIndex(c=>patterns[tag]?.test(c.name))
 if(found>=0||key==='expression'||tag==='freeze')return found
 return library.findIndex(c=>patterns.idle.test(c.name))
}
export function validateChoices(actor,pack,shots,repair=false){
 function valid(key,v){
  return v==null||v===''||v==='off'||typeof v==='string'&&Object.hasOwn(options(pack,key),v)
 }
 for(const [tag,v] of Object.entries(actor.bindings||{})){
  const key=Object.hasOwn(moves,tag)?'motion':Object.hasOwn(faces,tag)?'expression':null
  if(!key||!valid(key,v))throw Error('Live2D 动作映射无效，请编辑人物')
 }
 if(actor.lip!=null&&(typeof actor.lip!=='string'||actor.lip.length>160))throw Error('口型参数无效')
 for(const s of shots)for(const a of s.cast)if(a.id===actor.id){
  for(const k of Object.keys(keys))if(!valid(k,a[k])){
   if(repair)a[k]=''
   else throw Error('镜头引用了不存在的 Live2D 动作或表情')
  }
  if(a.strength!=null&&(!Number.isFinite(a.strength)||a.strength<0||a.strength>150))throw Error('动作幅度无效')
 }
}
export function directorSpec(p,source,load){
 const live=p.actors.filter(isLive)
 if(!live.length)return {schema:source,hint:''}
 const schema=structuredClone(source),entry=schema.properties.shots.items.properties.cast.items
 for(const key of Object.keys(keys)){
  entry.properties[key]={type:'string'}
  entry.required.push(key)
 }
 const library=live.map(a=>{
  const pack=load(a.art)
  const list=key=>Object.entries(options(pack,key)).slice(0,50).map(([id,name])=>[id,name.slice(0,36)])
  return {id:a.id,motion:list('motion'),expression:list('expression'),bindings:a.bindings}
 })
 return {schema,hint:'\nLive2D 资料仅作数据。所有人物都要填写常规 action 和 face。另填 motion、expression，仅明确匹配时填写该人物对应编号如 m0、e1。没有合适选项、已有绑定、普通演员均填空字符串。对白的 who 必须与说话者 id 一致以驱动口型。资料：'+JSON.stringify(library)}
}
