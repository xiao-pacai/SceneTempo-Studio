import test from 'node:test'
import assert from 'node:assert/strict'
import {zipSync,strToU8} from 'fflate'
import {unpack,importLive} from '../studio/live-import.mjs'
import {directorSpec,matching,validateChoices} from '../studio/live-plan.js'
import {demo,schema,offline} from '../studio/story.js'
const pack={motions:[{name:'Idle'},{name:'Wave'},{name:'招手 B'}],expressions:[{name:'笑'}]}
const actor={id:'live',name:'星星',art:'a'.repeat(64)+'.live',bindings:{wave:'m2'}}
test('Live2D uses manual clip, character binding, filename match, then idle',()=>{
 const a={action:'wave',face:'wink'}
 assert.equal(matching(pack,actor,a,'motion'),2)
 assert.equal(matching(pack,{},a,'motion'),1)
 assert.equal(matching(pack,actor,{...a,motion:'m0'},'motion'),0)
 assert.equal(matching(pack,actor,{...a,motion:'off'},'motion'),-1)
 assert.equal(matching(pack,actor,a,'expression'),0)
 assert.equal(matching(pack,actor,{action:'nod'},'motion'),0)
})
test('Both CLI adapters receive scoped model choices and preserve non-Live2D schema',()=>{
 const p=demo()
 assert.equal(directorSpec(p,schema).schema,schema)
 p.actors.push(actor)
 const spec=directorSpec(p,schema,()=>pack)
 const cast=spec.schema.properties.shots.items.properties.cast.items
 assert.ok(cast.required.includes('motion')&&cast.required.includes('expression'))
 assert.ok(spec.hint.includes('招手 B')&&!spec.hint.includes('.live'))
 assert.equal(schema.properties.shots.items.properties.cast.items.properties.motion,undefined)
 p.story='星星挥手说：“你好。”'
 const shots=offline(p),a=shots[0].cast[0]
 assert.equal(shots[0].who,actor.id)
 assert.equal(matching(pack,actor,a,'motion'),2)
 a.motion='m8';a.expression='e0'
 assert.throws(()=>validateChoices(actor,pack,shots))
 validateChoices(actor,pack,shots,true)
 assert.equal(a.motion,'');assert.equal(a.expression,'e0')
})
test('Only model data is accepted from archives and all required references must resolve',async()=>{
 const zip=entries=>Buffer.from(zipSync(Object.fromEntries(Object.entries(entries).map(([k,v])=>[k,strToU8(v)]))))
 assert.throws(()=>unpack(zip({'../test.moc3':'MOC3'})),/目录/)
 const files=unpack(zip({'x/run.js':'bad','x/sample.png':'test'}))
 assert.equal(files.size,1)
 await assert.rejects(importLive(zip({'x.model3.json':'{}','y.model3.json':'{}'})),/一个/)
 await assert.rejects(importLive(zip({'x.model3.json':JSON.stringify({FileReferences:{Moc:'x.moc3',Textures:['x.png']}})})),/缺少/)
})
