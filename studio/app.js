import {cast,shot,demo,moves,faces,cameras,offline,keepLocks,clone,clamp,id} from './story.js'
import {renderer,camera} from './rig.js'
import {isLive} from './live-plan.js'
import {liveEditor,liveDetail} from './live-panel.js'
const $=x=>document.getElementById(x)
const paths={
 undo:'M9 4L3 10L9 16M4 10H14Q21 10 21 20',redo:'M15 4L21 10L15 16M20 10H10Q3 10 3 20',
 folder:'M2 6Q2 4 4 4H9L12 7H20Q22 7 22 9V18Q22 20 20 20H4Q2 20 2 18Z',
 settings:'M3 6H7M11 6H21M3 18H13M17 18H21M9 3a3 3 0 1 0 .01 0M15 15a3 3 0 1 0 .01 0',
 up:'M12 16V3M6 9L12 3L18 9M3 15V20H21V15',
 write:'M5 5H3V21H19V17M8 12L18 2L22 6L12 16L7 17Z',
 person:'M12 3a4 4 0 1 0 .01 0M4 21v-2a8 6 0 0 1 16 0v2',
 photo:'M3 4H21V20H3ZM3 17L10 10L15 15L18 12L21 15M16 7v1',
 magic:'M3 18L15 6L18 9L6 21ZM11 10L14 13M6 3V9M3 6H9M19 14V20M16 17H22M20 2V5M18.5 3.5H21.5',
 film:'M3 8H21V21H3ZM3 8L2 4L20 1L21 5ZM8 3L11 6M14 2L17 5M10 12L15 15L10 18Z',
 focus:'M3 9V4H8M16 4H21V9M21 15V20H16M8 20H3V15M9 9H15V15H9Z',
 full:'M3 9V3H9M15 3H21V9M3 15V21H9M15 21H21V15',
 prev:'M5 5V19M19 5L8 12L19 19Z',next:'M19 5V19M5 5L16 12L5 19Z',play:'M6 3L20 12L6 21Z',pause:'M7 4V20M17 4V20',
 sound:'M3 9H7L13 4V20L7 15H3ZM16 8Q20 12 16 16M19 5Q25 12 19 19',
 muted:'M3 9H7L13 4V20L7 15H3ZM17 9L22 15M22 9L17 15',
 plus:'M12 4V20M4 12H20',copy:'M8 8H21V21H8ZM4 16H3V3H16V4',
 trash:'M3 6H21M9 6V3H15V6M5 6L6 21H18L19 6M10 10V17M14 10V17',
 lock:'M5 10H19V21H5ZM8 10V7a4 4 0 1 1 8 0V10',unlock:'M5 10H19V21H5ZM8 10V7a4 4 0 1 1 8 0',
 close:'M6 6L18 18M6 18L18 6'
}
const icon=k=>'<svg viewBox="0 0 24 24" fill="'+(['play','prev','next'].includes(k)?'currentColor':'none')+'" stroke="currentColor" stroke-width="'+(k==='pause'?4:1.8)+'" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[k]+'"/></svg>'
document.querySelectorAll('[data-icon]').forEach(b=>b.insertAdjacentHTML('afterbegin',icon(b.dataset.icon)))
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const opts=(o,v)=>Object.entries(o).map(([k,t])=>'<option value="'+esc(k)+'" '+(k===v?'selected':'')+'>'+esc(t)+'</option>').join('')
const names=list=>Object.fromEntries(list.map(a=>[a.id,a.name]))
let toastTimer
function toast(t){$('notice').hidden=false;$('notice').textContent=t;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('notice').hidden=true,4500)}
function modal(title,body){
 $('dialog').innerHTML='<div class="line"><h2>'+esc(title)+'</h2><button id="close">'+icon('close')+'</button></div>'+body
 $('close').onclick=closeModal
 if(!$('dialog').open)$('dialog').showModal()
}
function closeModal(){$('dialog').close()}
function fail(err){if($('dialog').open)modal('操作未完成','<p>'+esc(err.message)+'</p>');else toast(err.message)}
async function api(route,body){
 const res=await fetch('/api/'+route,body?{method:'POST',headers:{'X-Studio':'local'},body:body instanceof Blob?body:JSON.stringify(body)}:{})
 const json=await res.json()
 if(!res.ok)throw Error(json.error||'无法连接本地服务')
 return json
}
const status=await api('status'),render=renderer($('view'))
const loaded=await api('current')
let p=loaded||demo(),index=0,active=0,tab='story',time=0,playing=false,guides=false,drag=null,session=0,frame,preparing=false
let history=[],future=[],saveTimer,saveChain=Promise.resolve(),revision=0,jobId,provider=localStorage.director||'local'
const current=()=>p.shots[index],member=()=>current().cast[active],actor=x=>p.actors.find(a=>a.id===x)
const total=()=>p.shots.reduce((r,s)=>r+s.duration,0)
const start=i=>p.shots.slice(0,i).reduce((r,s)=>r+s.duration,0)
const number=i=>String(i+1).padStart(2,'0')
const format=t=>{const n=Math.round(t*10);return String(Math.floor(n/600)).padStart(2,'0')+':'+String(Math.floor(n/10)%60).padStart(2,'0')+'.'+n%10}
const audio=new Audio(),voices=new Map()
const audioKey=s=>JSON.stringify([s.line,actor(s.who)?.voice||'Kangkang'])
function draw(){
 const s=current()
 render.draw(p,s,time,p.mute?null:voices.get(audioKey(s))?.env)
 $('clock').textContent=format(start(index)+time)+' / '+format(total())
 $('seek').max=total();$('seek').value=start(index)+time
 const a=member(),box=$('outline')
 box.hidden=!a||playing||!guides
 if(a&&!box.hidden){
  const cam=camera(s,time),x=a.x*cam.z+cam.x/12.8,y=a.y*cam.z+cam.y/7.2,z=a.size/100*cam.z
  box.dataset.name=actor(a.id).name
  box.style.cssText='left:'+(x-18*z)+'%;top:'+(y-55*z)+'%;width:'+36*z+'%;height:'+84*z+'%'
 }
}
function snapshot(){return {p:clone(p),index,active}}
function buttons(){
 $('undo').disabled=!history.length;$('redo').disabled=!future.length
 $('mute').innerHTML=icon(p.mute?'muted':'sound');$('mute').classList.toggle('on',!p.mute)
 $('guides').classList.toggle('on',guides)
}
function remember(){
 pause();history.push(snapshot());if(history.length>55)history.shift();future=[];buttons()
}
function save(now=false){
 const rev=++revision
 $('saved').textContent='保存中…';clearTimeout(saveTimer)
 function write(){
  const data=clone(p)
  saveChain=saveChain.then(()=>api('current',{p:data})).then(()=>{if(revision===rev)$('saved').textContent='已保存'}).catch(e=>{$('saved').textContent='未保存';fail(e)})
 }
 if(now)write();else saveTimer=setTimeout(write,250)
}
window.addEventListener('pagehide',()=>{if($('saved')?.textContent==='保存中…')fetch('/api/current',{method:'POST',headers:{'X-Studio':'local'},body:JSON.stringify({p}),keepalive:true}).catch(()=>{})})
function change(fn){remember();fn();sync();save()}
function recover(source,target){
 if(!source.length)return
 pause();target.push(snapshot());const item=source.pop();p=item.p;index=item.index;active=item.active;time=.65;sync();save()
}
$('undo').onclick=()=>recover(history,future);$('redo').onclick=()=>recover(future,history)
function summary(){$('summary').textContent=p.shots.length+' 镜  ·  '+total().toFixed(1)+' 秒'}
const thumb=document.createElement('canvas');thumb.width=320;thumb.height=180
const small=renderer(thumb)
const portrait=document.createElement('canvas');portrait.width=portrait.height=256
const portraits=renderer(portrait)
async function preload(){await Promise.all([render.preload(p),small.preload(p),portraits.preload(p)])}
function tileDraw(i){
 const b=$('strip').children[i],s=p.shots[i]
 if(!b||!s)return
 small.draw(p,s,Math.min(s.duration*.5,.86),null,true)
 b.firstChild.getContext('2d').drawImage(thumb,0,0)
 b.querySelector('.seconds').textContent=+s.duration.toFixed(2)+'s'
 b.querySelector('.caption').textContent=s.title||'未命名'
}
let draggedIndex
function filmstrip(){
 const strip=$('strip'),x=strip.scrollLeft
 strip.innerHTML=p.shots.map((s,i)=>'<button draggable="true" class="tile"><canvas width="320" height="180"></canvas><span class="num">'+number(i)+'</span><span class="seconds"></span><span class="caption"></span></button>').join('')
 Array.from(strip.children).forEach((b,i)=>{
  tileDraw(i);b.onclick=()=>go(i)
  b.ondragstart=e=>{draggedIndex=i;e.dataTransfer.setData('text/plain',String(i))}
  b.ondragover=e=>e.preventDefault();b.ondragend=()=>draggedIndex=null
  b.ondrop=e=>{e.preventDefault();if(Number.isInteger(draggedIndex)&&i!==draggedIndex)change(()=>{p.shots.splice(i,0,p.shots.splice(draggedIndex,1)[0]);index=i;active=0})}
 })
 strip.scrollLeft=x;summary()
}
function highlight(){
 Array.from($('strip').children).forEach((b,i)=>b.classList.toggle('on',index===i))
 $('strip').children[index]?.scrollIntoView({block:'nearest',inline:'nearest'})
 $('shotName').textContent=number(index)+'   /   '+current().title
}
function go(i,t=.75){
 pause();index=clamp(i,0,p.shots.length-1);active=0;time=Math.min(current().duration,t);highlight();detail();draw()
}
function sync(){
 index=clamp(index,0,p.shots.length-1);active=clamp(active,0,Math.max(0,current().cast.length-1))
 time=Math.min(time,current().duration);$('title').value=p.title;$('story').value=p.story;$('counter').textContent=p.story.length+' 字'
 buttons();filmstrip();highlight();detail();draw();if(tab!=='story')library()
}
function bindText(el,set,after){
 let group=false
 el.onblur=()=>group=false
 el.oninput=()=>{if(!group){remember();group=true}else pause();set(el.value);after?.();save()}
}
bindText($('title'),v=>p.title=v)
bindText($('story'),v=>{p.story=v;$('counter').textContent=v.length+' 字'})
function field(label,key,items,value){return '<label>'+label+'<select id="'+key+'">'+opts(items,value)+'</select></label>'}
function detail(){
 const s=current(),a=member()
 $('detail').innerHTML='<div class="line"><h2>镜头设置</h2><button class="text accent" data-do="rewrite">'+icon('magic')+'重做本镜</button></div>'+
 '<div class="row"><label>镜头名<input id="shotTitle" maxlength="32" value="'+esc(s.title)+'"></label><label>时长（秒）<input id="duration" type="number" min=".5" max="45" step=".1" value="'+s.duration+'"></label></div>'+
 '<div class="row">'+field('场景','bg',names(p.backgrounds),s.bg)+field('运镜','camera',cameras,s.cam)+'</div><hr>'+
 '<div class="line"><h2>出镜人物</h2><button class="text" data-do="cast">'+icon('plus')+'人物</button></div>'+
 '<div class="chips">'+s.cast.map((a,i)=>'<button data-person="'+i+'" class="'+(i===active?'on':'')+'">'+esc(actor(a.id).name)+'</button>').join('')+'</div>'+
 (a?'<div class="row">'+field('动作','action',moves,a.action)+field('表情','face',faces,a.face)+'</div>'+
 liveDetail(actor(a.id),a,field,esc)+
 '<div class="param">大小<input type="range" id="size" min="15" max="180" value="'+a.size+'"><output id="sizeOut">'+a.size+'%</output></div>'+
 '<div class="line"><button id="lock" class="text '+(a.lock?'locked':'')+'">'+icon(a.lock?'lock':'unlock')+(a.lock?'保留位置':'锁定位置')+'</button><button class="text" id="flip">翻转</button><button id="remove" class="text">移出</button></div>':'<small>从人物库添加演员</small>')+
 '<hr><div class="row">'+field('说话者','who',{'':'旁白',...names(p.actors)},s.who)+'<label>动作延迟（秒）<input id="delay" type="number" min="0" max="45" step=".1" value="'+(s.delay||0)+'"></label></div>'+
 '<label>对白 / 旁白<textarea id="line" maxlength="80" placeholder="空白表示无对白">'+esc(s.line)+'</textarea></label>'
 document.querySelectorAll('[data-person]').forEach(b=>b.onclick=()=>{pause();active=+b.dataset.person;guides=true;buttons();detail();draw()})
 bindText($('shotTitle'),v=>s.title=v,()=>{highlight();tileDraw(index)})
 bindText($('line'),v=>s.line=v,()=>{draw();tileDraw(index)})
 for(const [el,key] of [['bg','bg'],['camera','cam'],['who','who']])$(el).onchange=e=>change(()=>s[key]=e.target.value)
 for(const key of ['duration','delay'])$(key).onchange=e=>change(()=>s[key]=clamp(+e.target.value,key==='delay'?0:.5,45))
 if(!a)return
 for(const key of ['action','face'])$(key).onchange=e=>change(()=>{
  a[key]=e.target.value;delete a[key==='action'?'motion':'expression'];time=Math.min(s.duration,(s.delay||0)+.75)
 })
 if($('motion')){
  for(const key of ['motion','expression'])$(key).onchange=e=>change(()=>{a[key]=e.target.value;time=Math.min(s.duration,(s.delay||0)+.75)})
  $('strength').onpointerdown=remember
  $('strength').oninput=e=>{pause();a.strength=+e.target.value;$('strengthOut').textContent=a.strength+'%';draw();tileDraw(index);save()}
 }
 $('size').onpointerdown=remember
 $('size').oninput=e=>{pause();a.size=+e.target.value;a.lock=true;guides=true;$('sizeOut').textContent=a.size+'%';draw();tileDraw(index);save()}
 $('size').onchange=()=>{detail();buttons()}
 $('lock').onclick=()=>change(()=>a.lock=!a.lock)
 $('flip').onclick=()=>change(()=>{a.flip=!a.flip;a.lock=true})
 $('remove').onclick=()=>change(()=>s.cast.splice(active,1))
}
function point(e){
 const r=$('view').getBoundingClientRect(),cam=camera(current(),time)
 return [((e.clientX-r.left)/r.width*1280-cam.x)/cam.z/12.8,((e.clientY-r.top)/r.height*720-cam.y)/cam.z/7.2]
}
$('view').onpointerdown=e=>{
 pause();const [x,y]=point(e)
 const idx=current().cast.findLastIndex(a=>Math.abs(x-a.x)<.19*a.size&&y>a.y-.55*a.size&&y<a.y+.31*a.size)
 if(idx<0){guides=false;buttons();draw();return}
 active=idx;guides=true;buttons();detail();draw()
 const a=member();drag={x,y,ox:a.x,oy:a.y,changed:false};$('view').setPointerCapture(e.pointerId)
}
$('view').onpointermove=e=>{
 if(!drag)return
 const [x,y]=point(e),a=member()
 if(!drag.changed){if(Math.hypot(x-drag.x,y-drag.y)<.3)return;remember();drag.changed=true}
 a.x=clamp(+(drag.ox+x-drag.x).toFixed(2),0,100);a.y=clamp(+(drag.oy+y-drag.y).toFixed(2),0,100);a.lock=true;draw()
}
$('view').onlostpointercapture=()=>{if(drag?.changed){detail();tileDraw(index);save()}drag=null}
$('guides').onclick=()=>{guides=!guides;buttons();draw()}
$('fullscreen').onclick=()=>document.fullscreenElement?document.exitFullscreen():$('monitor').requestFullscreen()
function pause(){session++;playing=false;preparing=false;cancelAnimationFrame(frame);audio.pause();$('play').innerHTML=icon('play')}
async function prep(doc,all=false){
 if(doc.mute)return []
 const tracks=await api('speech',{p:doc})
 tracks.forEach((v,i)=>{
  if(!v)return
  const s=doc.shots[i]
  voices.set(JSON.stringify([s.line,doc.actors.find(a=>a.id===s.who)?.voice||'Kangkang']),v)
  if(all)s.duration=Math.max(s.duration,Math.ceil((v.length+.3)*10)/10)
 })
 return tracks
}
async function play(single=false){
 if(playing||preparing){pause();draw();return}
 const token=++session
 preparing=true;$('play').textContent='…'
 try{
  const doc=clone(p),tracks=await prep(doc,true)
  if(token!==session)return
  p.shots.forEach((s,i)=>s.duration=doc.shots[i].duration)
  filmstrip();save();if(single)time=0
  if(index===p.shots.length-1&&time>=current().duration){index=0;time=0}
  if(time===.75&&!single&&index===0)time=0
  preparing=false;playing=true;$('play').innerHTML=icon('pause')
  let then=performance.now()-time*1000,voiced=false
  function enter(){highlight();detail();voiced=false;audio.pause();if(tracks[index])audio.src='/media/'+tracks[index].name}
  enter()
  function tick(now){
   if(token!==session)return
   time=Math.max(0,(now-then)/1000)
   if(time>=current().duration){
    time=current().duration
    if(single||index===p.shots.length-1){pause();draw();return}
    index++;active=0;time=0;then=now;enter()
   }
   if(tracks[index]&&!voiced&&time>=.1){
    voiced=true;audio.currentTime=time-.1;audio.play().catch(()=>{})
   }
   draw();frame=requestAnimationFrame(tick)
  }
  frame=requestAnimationFrame(tick)
 }catch(e){pause();fail(e)}
}
$('play').onclick=()=>play();$('single').onclick=()=>{pause();play(true)}
$('prev').onclick=()=>go(index-1,0);$('next').onclick=()=>go(index+1,0)
$('seek').oninput=e=>{const v=+e.target.value;let i=0;while(i+1<p.shots.length&&v>=start(i+1))i++;go(i,v-start(i))}
$('mute').onclick=()=>change(()=>p.mute=!p.mute)
document.onkeydown=e=>{
 if($('dialog').open||['INPUT','TEXTAREA','SELECT'].includes(e.target.tagName))return
 if(e.code==='Space'){e.preventDefault();play()}
 if(e.ctrlKey&&['z','y'].includes(e.key)){e.preventDefault();$(e.key==='z'?'undo':'redo').click()}
}
function choose(t){
 tab=t
 document.querySelectorAll('[data-tab]').forEach(b=>b.classList.toggle('on',b.dataset.tab===tab))
 $('storyPane').hidden=tab!=='story';$('library').hidden=tab==='story'
 if(tab!=='story')library()
}
document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>choose(b.dataset.tab))
function library(){
 const actorMode=tab==='actors',list=p[tab],name=actorMode?'人物':'场景'
 $('library').innerHTML='<div class="line"><h2>'+name+'库</h2><button class="text accent" id="create">'+icon('plus')+'添加'+name+'</button></div>'+
 (actorMode?'<button class="big soft" id="createLive">'+icon('up')+'导入 Live2D 模型</button>':'')+
 list.map((a,i)=>'<div class="card">'+(actorMode?'<canvas width="256" height="256"></canvas>':'<img alt="" style="'+(a.dusk?'filter:brightness(.7) hue-rotate(315deg)':'')+'" src="'+(a.art.includes('.')?'/media/'+a.art:'/assets/'+a.art+'.png')+'">')+
 '<div class="line"><strong>'+esc(a.name)+'</strong><button class="text" data-edit="'+i+'">编辑</button></div><div class="line"><small>'+(actorMode?(isLive(a)?'Live2D · Cubism':a.art.includes('.')?'立绘 · 整体运动':'骨骼演员'):(a.desk?'含课桌':'纯背景'))+'</small><button class="soft text" data-use="'+i+'">'+(actorMode?(current().cast.some(c=>c.id===a.id)?'选中人物':'加入本镜'):(current().bg===a.id?'已使用':'应用本镜'))+'</button></div></div>').join('')
 if(actorMode)$('createLive').onclick=()=>editAsset(null,true)
 if(actorMode)document.querySelectorAll('.card canvas').forEach((c,i)=>{portraits.portrait(list[i]);c.getContext('2d').drawImage(portrait,0,0)})
 $('create').onclick=()=>editAsset()
 document.querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>editAsset(list[b.dataset.edit]))
 document.querySelectorAll('[data-use]').forEach(b=>b.onclick=()=>{
  const asset=list[b.dataset.use],arr=current().cast
  if(!actorMode){change(()=>current().bg=asset.id);return}
  let found=arr.findIndex(a=>a.id===asset.id)
  if(found>=0){active=found;guides=true;pause();detail();draw();buttons();return}
  if(arr.length>=6)return toast('单镜最多 6 人')
  change(()=>{
   if(arr.length===1&&!arr[0].lock){arr[0].x=28;arr[0].size=82}
   arr.push(cast(asset.id,arr.length?Math.abs(arr[0].x-72)<20?28:72:50,'idle','awake',arr.length?80:94))
   active=arr.length-1;guides=true
  })
 })
}
function editAsset(old,live=false){
 pause()
 const isActor=tab==='actors',a=clone(old||{name:'',id:id(),art:isActor?'parts':'classroom',voice:'Yaoyao',desk:false})
 modal((old?'编辑':'添加')+(isActor?'人物':'场景'),'<label>名称<input id="assetName" maxlength="24" value="'+esc(a.name)+'"></label>'+
 (isActor?field('人物外观','appearance',{parts:'小橘 · 动画模板',teacher:'林老师 · 动画模板',live:'Live2D · Cubism 模型',upload:'自定义立绘'},live||isLive(a)?'live':a.art.includes('.')?'upload':a.art)+field('中文声线','voice',{Yaoyao:'瑶瑶',Huihui:'慧慧',Kangkang:'康康'},a.voice):'<label><input type="checkbox" id="desk" '+(a.desk?'checked':'')+'> 前景显示课桌</label><label><input type="checkbox" id="dusk" '+(a.dusk?'checked':'')+'> 傍晚色调</label>')+
 '<button id="pick" class="big soft">上传'+(isActor?'透明人物立绘':'背景图片')+'</button>'+
 '<section id="liveSettings" hidden><div class="row"><button class="big soft" id="pickFolder">选择模型文件夹</button><button class="big soft" id="pickZip">选择 ZIP 包</button></div><div id="liveSummary"></div></section>'+
 '<p id="info" role="status">'+(isActor?'':'建议使用 16:9 横版背景。')+'</p>'+
 '<button class="big primary" id="apply">保存到素材库</button>'+(old?'<button id="delAsset" class="big">移除素材</button>':''))
 const applyAppearance=isActor?liveEditor(a,api,field,esc,status):null
 $('pick').onclick=()=>$('upload').click()
 $('upload').onchange=async e=>{
  const file=e.target.files[0];e.target.value='';if(!file)return
  try{
   const im=await createImageBitmap(file);if(im.width*im.height>25000000)throw Error('图片尺寸过大');im.close()
   a.art=(await api('media',file)).name
   if(isActor)$('appearance').value='upload'
   $('info').textContent=file.name+' · 已载入'
  }catch(e){$('info').textContent=e.message}
 }
 if(old)$('delAsset').onclick=()=>{
  if(p[tab].length===1||p.shots.some(s=>s.bg===a.id||s.who===a.id||s.cast.some(b=>b.id===a.id)))return $('info').textContent='请先解除镜头引用，并至少保留一项素材。'
  change(()=>p[tab]=p[tab].filter(b=>b.id!==a.id));closeModal()
 }
 $('apply').onclick=async()=>{
  a.name=$('assetName').value.trim()
  if(!a.name)return $('info').textContent='请填写名称'
  if(isActor){
   try{applyAppearance()}catch(err){$('info').textContent=err.message;return}
   a.voice=$('voice').value
  }else{a.desk=$('desk').checked;a.dusk=$('dusk').checked}
  const next=clone(p);if(old)next[tab][p[tab].indexOf(old)]=a;else next[tab].push(a)
  if(old&&old.art!==a.art)for(const s of next.shots)for(const item of s.cast)if(item.id===a.id){
   delete item.motion;delete item.expression;delete item.strength
  }
  try{await api('check',{p:next});await preloadFor(next);change(()=>p=next);closeModal()}catch(e){fail(e)}
 }
}
async function preloadFor(next){await Promise.all([render.preload(next),small.preload(next),portraits.preload(next)])}
function setProvider(value){
 provider=value;localStorage.director=value;$('provider').value=value
 $('help').textContent=value==='local'?'按句子、角色名和动作关键词编排，不联网。':'点击生成时将故事和素材名称交给本机 '+(value==='agy'?'Antigravity':'Codex')+'，使用当前账号额度。'
}
function settings(){
 modal('模型与配音','<p>选择导演后，仅在点击生成时调用模型。留空使用对应工具的默认模型。</p>'+
 field('分镜导演','driver',{local:'离线 · 规则分镜',codex:'Codex',agy:'Antigravity'},provider)+
 ['codex','agy'].map(k=>'<label>'+(k==='agy'?'Antigravity':'Codex')+' · '+(status[k]?'检测到命令行工具':'未找到可执行文件')+'<input id="model-'+k+'" placeholder="默认模型" value="'+esc(localStorage['model-'+k])+'"></label>').join('')+
 '<label><input type="checkbox" id="speech" '+(p.mute?'':'checked')+'> 使用 Windows 中文配音与音量口型</label><p>首次使用需要在对应 CLI 中完成登录。'+(status.video?'FFmpeg 已就绪。':'未检测到 FFmpeg。')+'</p><button class="primary big" id="apply">保存设置</button>')
 $('apply').onclick=()=>{
  for(const k of ['codex','agy'])localStorage['model-'+k]=$('model-'+k).value.trim()
  setProvider($('driver').value);change(()=>p.mute=!$('speech').checked);closeModal()
 }
}
function projects(){
 modal('项目文件','<p>当前工程自动保存在本机。另存的 JSON 引用本机素材，跨设备请一并复制 studio/data/media 文件夹。</p><button class="primary big" id="download">另存项目 JSON</button><button class="soft big" id="load">打开项目</button><button class="soft big" id="new">新建空白项目</button><button class="big" id="example">载入《小橘的午后》</button>')
 $('dialog').insertAdjacentHTML('beforeend','<hr><button class="big" id="stop">保存并关闭本机服务</button>')
 $('example').insertAdjacentHTML('afterend','<button id="exampleLive" class="big soft">载入《举手的理由》 · Live2D</button><a class="big text" style="display:block;text-align:center;padding-top:12px" href="/live-preview.html" target="_blank" rel="noopener">独立试演小橘和林老师 ↗</a>')
 $('exampleLive').onclick=async()=>{
  if(!status.live2d)return fail(Error('请按 README 运行 npm run setup:live2d 后重启服务。'))
  try{const {exampleLive}=await import('./live-example.js');await replace(clone(exampleLive))}catch(e){fail(e)}
 }
 $('stop').onclick=async()=>{
  try{
   if(planning)throw Error('请等分镜生成完成再退出。')
   save(true);await saveChain
   if($('saved').textContent!=='已保存')throw Error('未能保存，服务仍在运行。')
   await api('stop',{p})
   document.body.innerHTML='<div style="padding:32px">项目已保存，服务已关闭。可关闭此页，双击「启动幕序.cmd」重新启动。</div>'
  }catch(e){fail(e)}
 }
 $('download').onclick=()=>{
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(p,null,2)],{type:'application/json'}));a.download=(p.title||'幕序')+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
 }
 $('load').onclick=()=>$('import').click()
 $('new').onclick=()=>replace({...p,title:'未命名短剧',story:'',shots:[shot('开场',[cast(p.actors[0].id)],'','',3,'still',p.backgrounds[0].id)]})
 $('example').onclick=()=>replace(demo())
}
async function replace(next){
 try{
  await api('check',{p:next});await preloadFor(next)
  change(()=>{p=next;index=active=0;time=.75;choose('story')});closeModal();toast('项目已切换，可撤销恢复。')
 }catch(e){fail(e)}
}
$('import').onchange=async e=>{
 const f=e.target.files[0];e.target.value='';if(!f)return
 try{await replace(JSON.parse(await f.text()))}catch(e){fail(e)}
}
function rewrite(){
 const local=provider==='local'
 modal('重做第 '+number(index)+' 镜','<p>'+(local?'输入这一镜的新剧情，例如「小橘挥手说：明天见！」。离线模式按关键词重新编排第一句。':'输入导演要求，例如「把表情改为惊讶，保持台词」。')+' 已锁定的位置会保留。</p><textarea rows="4" id="instruction"></textarea><button id="apply" class="big primary">只重做本镜</button>')
 $('apply').onclick=()=>{const v=$('instruction').value.trim();if(v)plan(false,v)}
}
let planning=false
async function plan(produce=false,instruction=''){
 if(planning)return
 pause()
 if(!p.story.trim()&&!instruction)return toast('请先输入故事。')
 const rev=revision,one=instruction?current():null,ix=index
 planning=true
 modal('正在编排镜头','<p>'+(provider==='local'?'正在解析故事与人物…':'正在等待模型返回分镜，请勿关闭服务。')+'</p>')
 try{
  let result=provider==='local'?offline({...p,story:instruction||p.story}):await api('direct',{p,one,instruction,provider,model:localStorage['model-'+provider]})
  if(revision!==rev)throw Error('项目有新改动，未覆盖当前版本。')
  const next=clone(p)
  if(one){
   next.shots[ix]=keepLocks(one,{...result[0],id:one.id,bg:provider==='local'?one.bg:result[0].bg})
  }else next.shots=result.map((s,i)=>keepLocks(p.shots[i],s))
  await api('check',{p:next})
  if(revision!==rev)throw Error('项目有新改动，未覆盖当前版本。')
  change(()=>{p=next;index=one?ix:0;active=0;time=.75});closeModal()
  if(produce)exportMovie()
  else toast(one?'已重做当前镜头，可撤销。':'已编排 '+result.length+' 个镜头，可直接拖动人物。')
 }catch(e){fail(e)}finally{planning=false}
}
async function exportMovie(){
 pause()
 if(jobId)return showJob()
 try{
  modal('导出影片','<p>正在准备音轨与镜头…</p>')
  jobId=(await api('export',{p})).id;showJob();poll()
 }catch(e){fail(e)}
}
function showJob(){
 modal('导出影片','<p>1280 × 720　·　24 fps　·　MP4</p><progress id="progress" max="100" value="0"></progress><p id="state">正在导出，可关闭本窗口继续编辑。</p>')
}
async function poll(){
 try{
  const job=await api('job/'+jobId)
  if(job.error)throw Error(job.error)
  $('export').textContent='导出 '+job.progress+'%'
  if($('progress')){$('progress').value=job.progress;$('state').textContent=job.stage+'　'+job.progress+'%'}
  if(!job.file)return setTimeout(poll,650)
  jobId=null;$('export').innerHTML=icon('up')+'导出 MP4'
  const html='<p>视频已保存至项目的 studio/exports 目录。</p><a target="_blank" rel="noopener" href="/exports/'+job.file+'">播放成片 ↗</a><p>'+job.file+'</p>'
  if($('progress')&&$('dialog').open)modal('导出完成',html);else toast('已导出至 studio/exports/'+job.file)
 }catch(e){jobId=null;$('export').innerHTML=icon('up')+'导出 MP4';fail(e)}
}
document.addEventListener('click',e=>{
 const act=e.target.closest('[data-do]')?.dataset.do
 if(!act)return
 pause()
 if(act==='settings')settings()
 if(act==='rewrite')rewrite()
 if(act==='cast')choose('actors')
 if(act==='delete'){
  if(p.shots.length===1)return toast('至少保留一个镜头')
  change(()=>{p.shots.splice(index,1);active=0})
 }
 if(act==='copy'||act==='add'){
  if(p.shots.length>=60)return toast('每集最多 60 镜')
  change(()=>{
   const s=clone(current());s.id=id()
   if(act==='add'){s.title='新镜头';s.line='';s.duration=2.5;s.delay=0;s.cast.forEach(a=>{a.action='idle';a.face='awake';delete a.motion;delete a.expression;delete a.strength})}
   p.shots.splice(++index,0,s);active=0;time=.75
  })
 }
})
$('provider').onchange=e=>setProvider(e.target.value)
$('plan').onclick=()=>plan();$('produce').onclick=()=>plan(true);$('export').onclick=exportMovie
$('settings').onclick=()=>{pause();settings()};$('project').onclick=()=>{pause();projects()}
setProvider(provider)
try{await preload();sync();save(true);window.studioReady=true}
catch(e){
 await preloadFor({...p,actors:p.actors.filter(a=>!isLive(a))})
 sync();$('saved').textContent='素材待修复'
 modal('部分素材未加载','<p>'+esc(e.message)+'</p><p>请检查图形加速或素材目录，也可从人物库重新导入模型。原工程未被覆盖。</p>')
}
