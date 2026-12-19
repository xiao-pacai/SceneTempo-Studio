// SceneTempo / Rigby2D. Studio uses the upstream scene clip evaluator and pose hierarchy.
// Source art is Y-down. Treat all Rigby coordinates as stage pixels, then draw via Canvas.
import {Skeleton,Pose,Animation,setKey,transform} from '../src/core/index.js'
import {poseActor} from '../src/core/scene.js'
import {paintKit} from './art.js'
import {moves} from './story.js'
import {isLive} from './live-plan.js'
import {preloadLive,liveInfo} from './live.js'
function bone(doc,name,parent,x,y,r=0){
 doc.bones.push({name,parent,setup:transform(x,y,r),length:0,inherit:'normal',color:null,skinRequired:false})
 return doc.bones.length-1
}
const puppet=new Skeleton(),neck=bone(puppet,'neck',0,0,0)
for(const sign of [-1,1]){
 const key=sign===1?'R':'L'
 // The rotation centre sits below the collar, inside the coat, even at full extension.
 const upper=bone(puppet,'shoulder'+key,0,sign*89,32,-sign*19)
 bone(puppet,'elbow'+key,upper,0,101,-sign*9)
}
const hair=bone(puppet,'hair',neck,0,0),hem=bone(puppet,'hem',0,0,0)
for(const name of Object.keys(moves)){
 const ani=new Animation(name,2.4)
 const key=(idx,values,track='rotate')=>values.forEach((v,i)=>setKey(ani.boneTimelineMut(idx)[track],i*2.4/(values.length-1),v))
 const arc=(idx,angle)=>key(idx,[0,angle*1.07,angle,angle*.99,angle*1.04,angle])
 const nod=[0,8,-5,7,0,1,0]
 if(name==='nap'){
  key(neck,[-11,-9,-11])
  key(0,[[0,64],[0,72],[0,64]],'translate')
  // Foreshortened upper arms. The sleeves overlap, and the chin rests on top.
  key(2,[-88,-88]);key(4,[89,89]);key(3,[-45,-45]);key(5,[38,38])
  key(2,[[-19,-22],[-19,-27],[-19,-22]],'translate')
  key(4,[[19,-17],[19,-22],[19,-17]],'translate')
 }
 else if(name==='wave'||name==='raise'){
  const n=name==='wave'?2:4,dir=n===2?1:-1
  const wave=name==='wave'
  key(n,(wave?[0,46,49,47,46,48,45,36,0]:[0,73,84,79,80,79,79,79,79]).map(v=>v*dir))
  key(n+1,(wave?[0,68,98,70,99,70,96,68,0]:[0,54,65,58,59,59,59,59,59]).map(v=>v*dir))
  key(neck,[0,dir*8,dir*4,dir*8,0])
 }else if(name==='jump'){
  // Leading shoulders, trailing wrists. A little asymmetry prevents a rigid mirrored pose.
  for(const [n,sign] of [[2,1],[4,-1]]){
   const d=sign===1?0:.035
   const sequence=(joint,keys)=>keys.forEach(([when,v])=>setKey(ani.boneTimelineMut(joint).rotate,when+d,sign*v))
   sequence(n,[[0,0],[.07,-4],[.16,18],[.30,59],[.38,64],[.56,52],[.81,56],[1.3,54],[2.4,52]])
   sequence(n+1,[[0,0],[.12,3],[.23,26],[.38,68],[.49,72],[.66,58],[.93,64],[1.4,61],[2.4,60]])
   for(const [when,lift] of [[0,0],[.12,2],[.32,-9],[.54,-3],[.76,-5],[2.4,-3]])setKey(ani.boneTimelineMut(n).translate,when,[0,lift])
  }
  key(0,[[0,15],[0,-54],[0,3],[0,-8],[0,0],[0,0],[0,0],[0,0],[0,0]],'translate')
  key(neck,nod)
 }else if(name==='tilt'){arc(neck,10);arc(4,8);arc(5,-153)}
 else if(name==='listen')arc(neck,-9)
 else if(name==='nod'){key(neck,nod);key(neck,nod.map(y=>[0,y*2]),'translate')}
 else if(name==='shake')key(neck,nod.map(y=>-y*1.4))
 else if(name==='freeze')key(neck,[0,4,5,5])
 else key(neck,[-1,1,-1])
 key(hair,[0,7,-4,2,-1,0,0,0,0].map(v=>v*(name==='idle'?.28:1)))
 key(hem,[0,-4,5,-2,1,0,0,0])
 puppet.animations.push(ani)
}
export function evaluate(actor,t,delay=0){
 const stage=new Skeleton(),i=bone(stage,'place',0,actor.x*12.8,actor.y*7.2+3*Math.sin(t*4))
 stage.bones[i].setup.scale_x=stage.bones[i].setup.scale_y=actor.size/100
 const clip={animation:actor.action,start:delay,in:0,out:null,speed:1,loops:['wave','idle','nap','nod','shake'].includes(actor.action)?0:1,blend:0}
 return poseActor(stage,new Pose(stage),{bone:'place',flip:actor.flip,skin:null,clips:{shot:[clip]}},puppet,'shot',t,new Pose(puppet))
}
export function camera(s,t){
 const u=Math.min(1,t/s.duration),z=s.cam==='in'?1+u*.15:s.cam==='out'?1.15-u*.15:1
 return {z,x:640*(1-z)+(s.cam==='shake'?Math.sin(t*55)*Math.exp(-4*t)*14:0),y:360*(1-z)}
}
export function renderer(canvas){
 const g=canvas.getContext('2d'),K=paintKit(g),{mesh,face,desk,path,local,star,dot,label,rect}=K
 const imgs=new Map(),kits=new Map()
 async function preload(p){
  await Promise.all([...p.actors,...p.backgrounds].map(async a=>{
   if(isLive(a))return preloadLive(a)
   let im=imgs.get(a.art)
   if(!im){im=new Image();im.src=a.art.includes('.')?'/media/'+a.art:'/assets/'+a.art+'.png';imgs.set(a.art,im)}
   await im.decode()
  }))
 }
 function drawCharacter(a,model,t,delay,talk,cheap=false,env=null,shot=null){
  if(isLive(model)){
   const live=liveInfo(model)
   if(live)live.draw(g,model,a,t,delay,env,shot,cheap)
   return
  }
  const im=imgs.get(model.art)
  if(!im?.naturalWidth)return
  const pose=evaluate(a,t,delay),world=pose.world
  const part=(i,scale,fn)=>{const m=world[i];g.save();g.transform(m.a,m.b,m.c,m.d,m.tx,m.ty);g.scale(scale,scale);fn();g.restore()}
  if(model.art.includes('.')){
   part(0,1,()=>{const k=Math.min(680/im.height,590/im.width);g.drawImage(im,-im.width*k/2,-390,im.width*k,im.height*k)})
   return
  }
  if(!kits.has(model.art))kits.set(model.art,{
   head:mesh(im,0,0,1056,986,.53,32,32,88),
   body:mesh(im,1059,32,450,435,.74,18,22,60),
   arms:[1057,1305].map(x=>mesh(im,x,498,210,480,.85,18,48,235))
  })
  const kit=kits.get(model.art),hairSwing=pose.local[hair].rotation*7+Math.sin(t*4)*10,coat=pose.local[hem].rotation*6+Math.sin(t*4-.5)*7
  function arm(n,front=false){
   part(n,.62,()=>{
    const angle=pose.local[n+1].rotation*Math.PI/180
    const sleeve=kit.arms[(n-2)/2]
    const lift=Math.abs(pose.local[n].rotation)
    const folded=a.action==='nap',chin=n===4&&a.action==='tilt'
    const blend=chin?Math.min(1,Math.max(0,(Math.abs(pose.local[n+1].rotation)-70)/35)):
      folded?1:Math.max(0,Math.min(1,(lift-43)/18))
    if(front){sleeve.foreground(blend);return}
    const sign=n===2?1:-1
    const ca=Math.cos(angle),sa=Math.sin(angle)
    sleeve((x,y)=>{
     const dy=y-228
     const correct=sign*(model.art==='teacher'?(n===2?3:5):9)*Math.min(1,Math.max(-1,-dy/140))
     const dx=(x-105-correct)*(.84+.12*Math.min(1,Math.abs(dy)/135))
     const zone=chin?79:125
     const f=Math.min(1,Math.max(0,(dy+zone)/(zone*2))),w=f*f*(3-2*f)
     const theta=angle*w
     const cx=-w*sa*dy,cy=(1+w*(ca-1))*dy
     return [105+cx+dx*Math.cos(theta),228+cy+dx*Math.sin(theta)]
    },-105,-65,!blend?Infinity:folded?38:chin?202:147)
   })
  }
  const frontLeft=['wave','jump'].includes(a.action),frontRight=['raise','jump','tilt'].includes(a.action)
  arm(2);arm(4)
  part(0,1,()=>{
   path('M-94 136 L94 136 168 560 -168 560Z','#304951','#452733',4)
   for(let i=-2;i<=2;i++)path('M'+i*34+' 162 l'+(i*30-14)+' 395 h29Z','#1e3340')
  })
  part(0,.66,()=>{
   if(cheap)g.drawImage(im,1059,32,450,435,-223,-63,450,435)
   else kit.body((x,y)=>[x+coat*(y/435)**2,y-coat*.25*(x-225)/225*(y/435)**2],-223,-63)
  })
  if(a.action==='nap'){arm(2,true);arm(4,true)}
  part(neck,.425,()=>{
   if(cheap)g.drawImage(im,0,0,1056,986,-525,-933,1056,986)
   else kit.head((x,y)=>{
    const edge=Math.min(1,Math.max(0,(Math.abs(x-525)-247)/192)),w=edge*Math.max(0,(y-340)/650)
    return [x+hairSwing*(w+(y<145&&Math.abs(x-525)<140?(145-y)/200:0)),y-hairSwing*w*(x-525)/1150]
   },-525,-933)
   g.translate(-525,-933);face(a.face,t,talk,model.art==='teacher')
  })
  if(frontLeft)arm(2,true);if(frontRight)arm(4,true)
  part(0,1,()=>{
   if(a.face==='star')for(const j of [-1,1])star(j*232,-188+8*Math.sin(6*t),24+5*Math.cos(8*t))
   if(a.face==='shock')label('!',225,-245,87,'#f25b2e','#fffae5',9,'Arial')
   if(a.face==='think')label('?',-222,-218,72,'#247774','#fff8de',7,'Georgia')
   if(a.action==='nap')for(let j=0;j<3;j++)label('z',185+j*26,-148-35*j+Math.sin(5*t+j)*6,36+j*9,'#397376','#fffaf0',7,'Georgia')
  })
 }
 function draw(p,s,t,env,cheap=false){
  g.save();g.scale(canvas.width/1280,canvas.height/720);g.lineCap='round';g.lineJoin='round'
  const cam=camera(s,t);g.translate(cam.x,cam.y);g.scale(cam.z,cam.z)
  const bg=p.backgrounds.find(b=>b.id===s.bg),im=imgs.get(bg.art)
  g.fillStyle='#70544a';g.fillRect(-30,-30,1340,780)
  if(im?.naturalWidth){
   const k=Math.max(1320/im.width,756/im.height)
   g.drawImage(im,640-im.width*k/2,360-im.height*k/2,k*im.width,k*im.height)
  }
  g.fillStyle=bg.dusk?'#3729697d':'#60382924';g.fillRect(-30,-30,1340,780)
  for(let i=0;i<23;i++)dot((i*197+12*t)%1330,680-(i*91+20*t)%720,2+i%3,2+i%3,'#fff9ce88')
  const talk=env?.[Math.floor((t-.1)*30)]??0
  for(const a of s.cast)drawCharacter(a,p.actors.find(b=>b.id===a.id),t,s.delay||0,s.who===a.id?talk:0,cheap,s.who===a.id?env:null,s)
  if(bg.desk)desk()
  g.restore()
  if(s.line){
   g.save();g.scale(canvas.width/1280,canvas.height/720);g.lineJoin='round'
   const actor=p.actors.find(a=>a.id===s.who)
   const text=(actor?actor.name+'  ·  ':'')+s.line
   let lines=[text];if(text.length>26)lines=[text.slice(0,Math.ceil(text.length/2)),text.slice(Math.ceil(text.length/2))]
   lines.forEach((v,i)=>label(v,640,653-(lines.length-1-i)*50,Math.min(42,1090/v.length),'#fffdf2','#382533',9))
   g.restore()
  }
 }
 return {preload,draw,portrait:(actor)=>{g.save();g.scale(canvas.width/480,canvas.height/480);g.clearRect(0,0,480,480);g.translate(-400,isLive(actor)?-142:-23);drawCharacter({x:50,y:63,action:'idle',face:'awake',size:100},actor,.3,0,0,true);g.restore()}}
}
