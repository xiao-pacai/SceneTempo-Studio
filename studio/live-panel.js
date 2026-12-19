import {moves,faces} from './story.js'
import {matching,options,isLive} from './live-plan.js'
import {preloadLive,liveInfo} from './live.js'

const $=id=>document.getElementById(id)
const optionsOf=(pack,key,auto='自动匹配')=>({'':auto,off:'不使用',...options(pack,key)})
export function liveDetail(actor,a,field,esc){
 const live=liveInfo(actor)
 if(!live)return ''
 const {pack}=live
 function select(key,title){
  const chosen=matching(pack,actor,{...a,[key]:''},key)
  const name=options(pack,key)[key[0]+chosen]
  return field(title,key,optionsOf(pack,key,name?'自动 · '+name:'自动 · 基础参数'),a[key]||'')
 }
 const mouth=actor.lip==='off'?'口型关闭':actor.lip||live.lips.length?'口型已连接':'未识别口型'
 return '<section class="livePanel"><div class="line"><strong>Live2D</strong><small>'+esc(mouth)+'</small></div>'+
 '<div class="row">'+select('motion','模型动作')+select('expression','模型表情')+'</div>'+
 '<div class="param">动作幅度<input aria-label="动作幅度" type="range" id="strength" min="0" max="150" value="'+(a.strength??100)+'"><output id="strengthOut">'+(a.strength??100)+'%</output></div></section>'
}
export function folderPayload(list){
 const files=Array.from(list).filter(f=>/\.(?:png|moc3|(?:model3|pose3|motion3|exp3|physics3)\.json)$/i.test(f.name)&&!f.name.startsWith('._')&&!f.webkitRelativePath.includes('__MACOSX/'))
 if(!files.length)throw Error('请选中包含 .model3.json 和贴图的文件夹')
 const index=new TextEncoder().encode(JSON.stringify(files.map(f=>[f.webkitRelativePath||f.name,f.size])))
 const len=new DataView(new ArrayBuffer(4));len.setUint32(0,index.length,true)
 return new Blob([len,index,...files])
}
export function liveEditor(a,api,field,esc,status){
 const block=$('liveSettings'),info=$('info'),apply=$('apply'),appearance=$('appearance')
 let model=isLive(a)?a.art:'',bindings={...a.bindings},lip=a.lip||''
 function refresh(){
  const show=appearance.value==='live'
  block.hidden=!show;$('pick').hidden=show
  if(!show){
   info.textContent=appearance.value==='upload'?'透明立绘支持整体移动、翻转和缩放。':'内置骨骼模板支持表情、动作和语音口型。'
   return
  }
  const live=liveInfo({art:model})
  if(!status.live2d){
   info.textContent='请按 README 中的 Live2D 安装说明运行 npm run setup:live2d，完成后重启工作台。'
   block.hidden=true;return
  }
  info.textContent=live?'已在本机加载。更换外观会应用到该人物的所有分镜。':'选择单个模型目录或 ZIP，需包含 .model3.json、.moc3 和 PNG 贴图。文件仅保存在本机。'
  if(!live)return
  const {pack,lips,ids}=live
  $('liveSummary').innerHTML='<div class="liveStats">'+pack.motions.length+' 个动作　'+pack.expressions.length+' 个表情　'+(pack.physics?'含物理模拟':'无物理文件')+'</div>'+
   field('配音口型','lip',{'':lips.length?'自动 · '+lips.join('、'):'未识别 · 请手动选择',off:'关闭口型',...Object.fromEntries(ids.map(id=>[id,id]))},lip)+
   '<details><summary>自定义分镜动作和表情映射</summary><small>例如把「挥手」绑定到模型的招手动作，后续镜头会自动使用。</small>'+
   [[moves,'motion'],[faces,'expression']].map(([tags,key])=>'<div class="row">'+Object.entries(tags).map(([tag,label])=>field(label,'bind-'+tag,optionsOf(pack,key),bindings[tag]||'')).join('')+'</div>').join('<hr>')+'</details>'
  $('lip').onchange=e=>lip=e.target.value
  for(const tag of [...Object.keys(moves),...Object.keys(faces)])$('bind-'+tag).onchange=e=>bindings[tag]=e.target.value
 }
 for(const type of ['Folder','Zip']){
  const input=$('live'+type)
  $('pick'+type).onclick=()=>input.click()
  input.onchange=async()=>{
   const files=[...input.files];input.value=''
   if(!files.length)return
   apply.disabled=appearance.disabled=$('pickZip').disabled=$('pickFolder').disabled=true
   info.textContent='检查模型、贴图与动作，正在启动 Cubism…'
   try{
    const payload=type==='Zip'?files[0]:folderPayload(files)
    if(payload.size>160*1024**2)throw Error('导入大小上限为 160 MB')
    const data=await api('live-'+type.toLowerCase(),payload)
    await preloadLive(data)
    if(!block.isConnected)return
    if(model!==data.art){bindings={};lip=''}
    model=data.art
    if(!$('assetName').value.trim())$('assetName').value=data.name
    refresh()
   }catch(e){info.textContent='未导入 · '+e.message}
   finally{if(block.isConnected)apply.disabled=appearance.disabled=$('pickZip').disabled=$('pickFolder').disabled=false}
  }
 }
 appearance.onchange=refresh
 refresh()
 return ()=>{
  if(appearance.value==='live'){
   if(!model||!liveInfo({art:model}))throw Error('请先导入模型')
   a.art=model;a.lip=lip;a.bindings=Object.fromEntries(Object.entries(bindings).filter(([,v])=>v))
  }else{
   if(appearance.value==='upload'&&(!a.art.includes('.')||isLive(a)))throw Error('请先上传立绘')
   if(appearance.value!=='upload')a.art=appearance.value
   delete a.lip;delete a.bindings
  }
 }
}
