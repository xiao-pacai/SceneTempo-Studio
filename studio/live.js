import {matching,isLive} from './live-plan.js'
const cache=new Map(),pending=new Map(),side=900
const sleep=ms=>new Promise(r=>setTimeout(r,ms))
let runtime
async function boot(){
 const surface=document.createElement('canvas')
 surface.width=surface.height=side
 const gl=surface.getContext('webgl',{alpha:true,premultipliedAlpha:true,preserveDrawingBuffer:true,antialias:true})
 if(!gl)throw Error('Live2D 需要 WebGL，请启用浏览器图形加速后重试')
 await new Promise((resolve,reject)=>{
  const script=document.createElement('script')
  script.src='/vendor/live2dcubismcore.min.js'
  script.onload=resolve;script.onerror=()=>reject(Error('未安装 Live2D，请按 README 运行 npm run setup:live2d 后重启服务'))
  document.head.append(script)
 })
 for(let i=0;i<100;i++){
  try{if(window.Live2DCubismCore.Version.csmGetVersion())break}catch{}
  await sleep(20)
 }
 const sdk=await import('./vendor/framework.js')
 sdk.CubismFramework.startUp()
 sdk.CubismFramework.initialize()
 return {sdk,gl,surface}
}
async function resource(name){
 if(!/^[a-f0-9]{64}\.(?:live|moc3|png|json)$/.test(name))throw Error('无效的 Live2D 文件名')
 const res=await fetch('/media/'+name)
 if(!res.ok)throw Error('缺少 Live2D 资源，请检查本机 studio/data/media')
 return res
}
export const liveInfo=a=>cache.get(a?.art)
export async function preloadLive(a){
 if(!isLive(a))return
 const key=a.art
 if(cache.has(key))return cache.get(key)
 if(!pending.has(key))pending.set(key,load(key).then(data=>{cache.set(key,data);return data}).finally(()=>pending.delete(key)))
 return pending.get(key)
}
const clip01=v=>Math.max(0,Math.min(1,v))
async function load(key){
 const pack=await (await resource(key)).json()
 const {gl,sdk,surface}=await (runtime??=boot())
 const user=new sdk.CubismUserModel(),textures=[]
 const bytes=async id=>(await resource(id)).arrayBuffer()
 try{
  user.loadModel(await bytes(pack.moc),true)
  const model=user.getModel()
  if(!model)throw Error('Cubism Core 无法读取此 MOC3，请核对模型版本和完整性')
  const core=model.getModel(),ids=Array.from(core.parameters.ids),parts=core.parts.opacities.slice()
  const accepted=(list,re)=>list.some(id=>ids.includes(id))?list.filter(id=>ids.includes(id)):ids.filter(id=>re.test(id))
  const lips=accepted(pack.lips,/^(?:param_?)?mouth_?open_?y$/i)
  const eyes=accepted(pack.eyes,/^param_?eye_?[lr]_?open$/i)
  const handles=list=>list.map(id=>sdk.CubismFramework.getIdManager().getId(id))
  const clips=async (items,expression)=>Promise.all(items.map(async item=>{
   const b=await bytes(item.file)
   const c=expression?sdk.CubismExpressionMotion.create(b,b.byteLength):sdk.CubismMotion.create(b,b.byteLength,null,null,true)
   if(!c)throw Error('无法解析 '+item.name)
   if(!expression){
    c.setEffectIds(handles(eyes),handles(lips))
    if(!(c.getLoopDuration()>0))throw Error('动作时长无效 '+item.name)
   }
   return c
  }))
  const motions=await clips(pack.motions,false),expressions=await clips(pack.expressions,true)
  const physical=pack.physics&&await bytes(pack.physics),poseData=pack.pose&&await bytes(pack.pose)
  const pose=poseData&&sdk.CubismPose.create(poseData,poseData.byteLength)
  user.createRenderer(side,side)
  const renderer=user.getRenderer()
  renderer.startUp(gl)
  renderer.setIsPremultipliedAlpha(true)
  renderer.loadShaders('/vendor/shaders/')
  const shader=sdk.CubismShaderManager_WebGL.getInstance().getShader(gl)
  for(let i=0;!shader._isShaderLoaded&&i<500;i++)await sleep(20)
  if(!shader._isShaderLoaded)throw Error('Cubism 着色器加载失败，请更新浏览器或显卡驱动')
  for(const [i,file] of pack.textures.entries()){
   const im=new Image(),url=URL.createObjectURL(await (await resource(file)).blob())
   try{im.src=url;await im.decode()}finally{URL.revokeObjectURL(url)}
   if(Math.max(im.width,im.height)>gl.getParameter(gl.MAX_TEXTURE_SIZE))throw Error('显卡不支持此贴图分辨率')
   const tex=gl.createTexture();textures.push(tex)
   gl.bindTexture(gl.TEXTURE_2D,tex)
   gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true)
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,im)
   for(const axis of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,axis,gl.CLAMP_TO_EDGE)
   for(const f of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,f,gl.LINEAR)
   gl.bindTexture(gl.TEXTURE_2D,null)
   renderer.bindTexture(i,tex)
  }
  // Fit the authored canvas around its own origin, keeping one WebGL surface for all actors.
  const matrix=new sdk.CubismMatrix44(),ci=core.canvasinfo
  const w=model.getCanvasWidth(),h=model.getCanvasHeight(),k=2/Math.max(w,h)
  const mat=matrix.getArray()
  mat[0]=mat[5]=k
  mat[12]=(ci.CanvasOriginX/ci.PixelsPerUnit-w/2)*k
  mat[13]=(h/2-ci.CanvasOriginY/ci.PixelsPerUnit)*k
  const entry=new sdk.CubismMotionQueueEntry()
  entry.setIsStarted(true);entry.setStartTime(0);entry.setFadeInStartTime(-10);entry.setEndTime(-1)
  const indices=new Map(ids.map((name,i)=>[name,i]))
  function set(name,value,weight=1){
   const i=indices.get(name)
   if(i!==undefined)model.setParameterValueByIndex(i,value,weight)
  }
  function add(name,value){
   const i=indices.get(name)
   if(i!==undefined)model.addParameterValueByIndex(i,value)
  }
  function normal(name,value){
   const i=indices.get(name)
   if(i===undefined)return
   const neutral=model.getParameterDefaultValue(i)
   const end=value<0?model.getParameterMinimumValue(i):model.getParameterMaximumValue(i)
   set(name,neutral+(end-neutral)*clip01(Math.abs(value)))
  }
  let physics,lastFrame=-1,lastKey='',lastShot=null
  function draw(g,actor,a,t,delay,env,shot,cheap){
   if(gl.isContextLost())throw Error('Live2D 图形上下文丢失，请刷新页面')
   const mi=matching(pack,actor,a,'motion'),ei=matching(pack,actor,a,'expression')
   const motion=motions[mi],expression=expressions[ei],strength=(a.strength??100)/100
   const manual=a.motion||actor.bindings?.[a.action]
   const manualFace=a.expression||actor.bindings?.[a.face]
   const lipsUsed=actor.lip==='off'?[]:actor.lip?[actor.lip]:lips
   const stamp=JSON.stringify([actor.id,a,delay,mi,ei,actor.lip,!!env,shot?.line,actor.voice])
   function sample(now){
    model.loadParameters()
    const u=now-delay,blend=a.action==='nap'&&delay===0?1:clip01(u*4),weight=blend*strength
    if(motion&&u>=0){
     const d=motion.getLoopDuration(),loop=motion.getLoop()||/idle|待机|待機/i.test(pack.motions[mi].name)
     motion.doUpdateParameters(model,loop?u%d:Math.min(u,d-.00001),Math.min(1,weight),entry)
     if(weight>1)for(let i=0;i<ids.length;i++){
      const neutral=model.getParameterDefaultValue(i)
      model.setParameterValueByIndex(i,neutral+(model.getParameterValueByIndex(i)-neutral)*weight)
     }
    }
    if(!motion)set('ParamBreath',.5-.45*Math.cos(now*2.5))
    if(!manual&&weight>0){
     const s=Math.sin(u*5),v=Math.sin(u*9)
     switch(a.action){
      case 'nod':add('ParamAngleY',-14*s*weight);break
      case 'shake':add('ParamAngleX',20*s*weight);break
      case 'nap':add('ParamAngleY',-20*weight);add('ParamAngleZ',-11*weight);break
      case 'listen':case 'tilt':add('ParamAngleZ',(a.action==='tilt'?13:-9)*weight);break
      case 'jump':add('ParamAngleY',12*weight);add('ParamBodyAngleY',7*weight);break
      case 'wave':add('ParamBodyAngleZ',5*s*weight);break
      case 'raise':add('ParamAngleZ',-6*weight);break
     }
     // Only synthesize arm parameters if a purpose-built clip was not found.
     if(!motion||/idle|待机|待機/i.test(pack.motions[mi].name)){
      if(['wave','raise','jump'].includes(a.action))normal('ParamArmR',weight*(a.action==='wave'?.76+.23*v:.91))
      if(a.action==='jump')normal('ParamArmL',weight*.88)
     }
    }
    if(expression)expression.doUpdateParameters(model,now,1,entry)
    else if(manualFace!=='off'){
     if(a.face==='sleep')eyes.forEach(id=>set(id,0))
     if(a.face==='wink'){set('ParamEyeROpen',0);set('ParamMouthForm',1)}
     if(a.face==='star'){set('ParamMouthForm',1);set('ParamEyeLSmile',1);set('ParamEyeRSmile',1)}
     if(a.face==='shock'){set('ParamBrowLY',.9);set('ParamBrowRY',.9);set('ParamMouthOpenY',.36)}
     if(a.face==='think'){set('ParamBrowLY',-.55);set('ParamBrowRY',.45);set('ParamMouthForm',-.5)}
     if(a.face==='blank')set('ParamMouthForm',0)
    }
    const blink=clip01(1-Math.abs(now%3.1-1.47)*10)
    if(blink)for(const id of eyes)set(id,0,blink)
    if(env&&lipsUsed.length){
     const i=Math.floor((now-.1)*30)
     const value=i<0?0:clip01((env[i]||0)*.78+(env[i-1]||0)*.22)
     for(const id of lipsUsed)set(id,value)
    }
   }
   // Rebuild secondary motion on seeks. Simulation uses shot time, never wall time.
   const frame=Math.max(0,Math.round(t*24))
   if(cheap||lastShot!==shot||stamp!==lastKey||frame<lastFrame){
    core.parts.opacities.set(parts)
    model.loadParameters();pose?.reset(model)
    lastFrame=-1;lastKey=stamp;lastShot=shot
    physics?.release()
    physics=!cheap&&physical?sdk.CubismPhysics.create(physical,physical.byteLength):null
   }
   if(cheap||!physics&&!pose){sample(t);lastFrame=frame}
   else for(let f=lastFrame+1;f<=frame;f++){
    sample(f/24)
    if(!f)physics?.stabilization(model)
    else physics?.evaluate(model,1/24)
    pose?.updateParameters(model,1/24)
    lastFrame=f
   }
   if(cheap)lastShot=null
   model.update()
   gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,side,side)
   gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT)
   renderer.setMvpMatrix(matrix);renderer.setRenderState(null,[0,0,side,side]);renderer.drawModel()
   const size=Math.min(670*Math.max(w,h)/h,735*Math.max(w,h)/w)
   const lift=a.action==='jump'?-48*Math.sin(clip01((t-delay)/.56)*Math.PI)*strength:0
   g.save()
   const z=a.size/100
   g.translate(a.x*12.8,a.y*7.2+(lift-105)*z)
   g.scale(a.flip?-z:z,z)
   g.drawImage(surface,-size/2,-size/2,size,size)
   g.restore()
  }
  return {pack,ids,lips,draw,readParameter:id=>indices.has(id)?model.getParameterValueByIndex(indices.get(id)):undefined}
 }catch(err){
  textures.forEach(tex=>gl.deleteTexture(tex))
  if(user.getModel())user.release()
  throw Error('Live2D 加载失败 · '+err.message)
 }
}
