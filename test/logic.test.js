import assert from 'node:assert/strict'
import {test} from 'node:test'
import {demo,cast,offline,validate,keepLocks} from '../studio/story.js'
import {evaluate} from '../studio/rig.js'

test('demo references live assets and renders a visible held pose',()=>{
 const p=demo()
 assert.equal(validate(p,p.shots).length,8)
 const pose=evaluate(p.shots[4].cast[0],.9)
 assert.ok(Math.abs(pose.local[5].rotation)>50)
 assert.ok(pose.world[5].tx>pose.world[4].tx)
 assert.equal(evaluate(cast('cat',56,'raise'),.1,.8).local[5].rotation,-9)
})
test('jump keeps shoulders inside the coat and elbows attached through the lift',()=>{
 const actor=cast('cat',50,'jump','shock',100)
 for(const flip of [false,true]){
  for(let i=0;i<=60;i++){
   const {world}=evaluate({...actor,flip},i/24)
   for(const n of [2,4]){
    const root=world[0],shoulder=world[n],elbow=world[n+1]
    assert.ok(Math.abs(shoulder.tx-root.tx)<95)
    assert.ok(shoulder.ty-root.ty>=20 && shoulder.ty-root.ty<=36)
    assert.ok(Math.abs(Math.hypot(elbow.tx-shoulder.tx,elbow.ty-shoulder.ty)-101)<.001)
   }
  }
 }
 const lift=evaluate(actor,.3).local
 assert.ok(lift[2].rotation>Math.abs(lift[4].rotation))
 assert.ok(lift[2].rotation>lift[3].rotation)
})
test('wave returns to its starting arm pose without snapping across the loop',()=>{
 const actor=cast('cat',50,'wave')
 const end=evaluate(actor,2.3999),start=evaluate(actor,2.4)
 for(const i of [2,3])assert.ok(Math.abs(end.local[i].rotation-start.local[i].rotation)<.1)
})
test('Chinese dialogue distinguishes speaker and addressee',()=>{
 const p=demo()
 p.story='林老师说：“小橘，举手回答！”小橘举手说：“我知道！”全班安静了两秒。'
 const s=offline(p);validate(p,s)
 assert.deepEqual(s.map(x=>x.who),['teach','cat',''])
 assert.equal(s[1].cast[0].action,'raise');assert.equal(s[2].duration,2)
})
test('custom background & quoted text',()=>{
 const p=demo();p.story='樱花庭院，小橘挥手说："明天见！"'
 const s=offline(p);assert.equal(s[0].bg,'yard');assert.equal(s[0].line,'明天见！')
})
test('reject unknown voices and invalid numbers',()=>{
 const p=demo();p.shots[1].who='none';assert.throws(()=>validate(p,p.shots))
 p.shots[1].who='cat';p.shots[1].cast[0].x=Infinity;assert.throws(()=>validate(p,p.shots))
})
test('manual composition survives a rewrite, while expressions can change',()=>{
 const p=demo();const a=p.shots[0].cast[0];a.x=32;a.lock=true
 const next=keepLocks(p.shots[0],p.shots[4])
 assert.equal(next.cast[0].face,'star');assert.equal(next.cast[0].x,32)
})
