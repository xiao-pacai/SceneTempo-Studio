import {buildModel} from './mesh.mjs'
const clamp=x=>Math.max(0,Math.min(1,x)),smooth=x=>clamp(x)**2*(3-2*clamp(x))
const deg=Math.PI/180,rotate=(x,y,degrees)=>[x*Math.cos(degrees*deg)-y*Math.sin(degrees*deg),y*Math.cos(degrees*deg)+x*Math.sin(degrees*deg)]
const range=(a,b,d)=>Array.from({length:Math.round((b-a)/d)+1},(_,i)=>a+i*d)
export const parameters={
 ParamAngleX:[0,-30,0,30],ParamAngleY:[0,-30,0,30],ParamAngleZ:[0,-24,-12,0,12,24],
 ParamBreath:[0,0,1],ParamHairSwing:[0,-1,0,1],ParamCloth:[0,-1,0,1],
 ParamEyeLOpen:[1,0,.15,1,1.25],ParamEyeROpen:[1,0,.15,1,1.25],
 ParamEyeBallX:[0,-1,0,1],ParamBrowLY:[0,-1,0,1],ParamBrowRY:[0,-1,0,1],
 ParamMouthOpenY:[0,0,.1,.55,1],ParamMouthForm:[0,-1,0,1],
 ParamSpark:[0,0,1],ParamSurprise:[0,0,1],ParamSmile:[0,0,1],
 ParamArmL:[0,...range(-1,1,.25)],ParamArmR:[0,...range(-1,1,.25)],
 ParamElbowL:[0,...range(0,1,.125)],ParamElbowR:[0,...range(0,1,.125)]
}
export function puppet(teacher){
 const meshes=[]
 function add(id,rect,grid,axes,map,alpha,texture=0){
  meshes.push({id,rect,grid,axes:axes.map(x=>'Param'+x),map,alpha,texture})
 }
 function sleeve(side,front){
  const name=side>0?'R':'L',arm='Arm'+name,elbow='Elbow'+name
  const top=front?170:0
  add((front?'Forearm':'Sleeve')+name,[side<0?1057:1305,498+top,210,480-top],[10,front?26:40],[arm,elbow],(x,y,p)=>{
   const a=p['Param'+arm],b=p['Param'+elbow]
   // Two links, in degrees relative to hanging sleeves. Rotate each ring of cloth
   // through the bend; tighten the inside of the fold while preserving the outside.
   const fold=smooth((-a-.25)/.25)
   const upper=-side*(18+a*(a<0?68:92)),bend=-side*(8+145*b)*(1-2*fold)
   const dy=y+top-228,correction=-side*(teacher?(side<0?3:5):9)*Math.max(-1,Math.min(1,-dy/140))
   const dx=(x-105-correction)*(.84+.12*clamp(Math.abs(dy)/135))
   const zone=122-42*b,t=smooth((dy+zone)/(2*zone))
   const [fx,fy]=rotate(0,dy,bend),[wx,wy]=rotate(dx,0,bend*t)
   const [u,v]=rotate(.62*(wx+fx*t),.62*(163+wy+dy*(1-t)+fy*t),upper)
   return [side*87+u,33+v-11*clamp(a)]
  },front?p=>smooth((p['Param'+elbow]-.18)/.16):undefined)
 }
 for(const side of [-1,1])sleeve(side,false)
 add('Pleats',[590,470,420,300],[6,5],['Cloth'],(x,y,p)=>[(x-210)*.67+p.ParamCloth*10*y/300,144+y*.62],null,1)
 add('Jacket',[1059,32,450,435],[15,18],['Breath','Cloth'],(x,y,p)=>[
  (x-223)*(.66+.009*p.ParamBreath)+p.ParamCloth*9*(y/435)**2,
  (y-63)*.66-5*(1-y/435)*p.ParamBreath-p.ParamCloth*4*(x-225)/225*(y/435)**2])
 const head=['AngleX','AngleY','AngleZ']
 function transform(x,y,p,surface=1){
  const ax=p.ParamAngleX/30,ay=p.ParamAngleY/30
  const [u,v]=rotate(x+surface*ax*16,y-9*surface*ay,p.ParamAngleZ)
  return [u+ax*5,v+3*Math.abs(ax)]
 }
 add('Head',[0,0,1056,986],[32,32],[...head,'HairSwing'],(x,y,p)=>{
  const edge=smooth((Math.abs(x-525)-243)/223)
  const curl=smooth((157-y)/152)*smooth((170-Math.abs(x-525))/110)
  const swing=p.ParamHairSwing*(edge*smooth((y-300)/635)*14+curl*17)
  const X=(x-525)*.425,Y=(y-933)*.425
  return transform(X+swing,Y-swing*(x-525)/1300,p,.48-.58*edge)
 })
 function feature(id,rect,cx,cy,axes,fn,alpha,mirror=1,grid=[1,1]){
  add(id,rect,grid,[...head,...axes],(x,y,p)=>{
   const [dx,dy]=fn((x-rect[2]/2)*mirror,y-rect[3]/2,p)
   return transform((cx+dx-525)*.425,(cy+dy-933)*.425,p)
  },alpha,1)
 }
 for(const side of [-1,1]){
  const suffix=side<0?'L':'R',eye='Eye'+suffix+'Open',brow='Brow'+suffix+'Y',cx=522+side*143
  const open=p=>p['Param'+eye],visible=p=>clamp(open(p)/.15)
  feature('Sclera'+suffix,[0,0,256,256],cx,696,[eye],(x,y,p)=>[x,y*open(p)],visible,side)
  feature('Iris'+suffix,[272,20,200,200],cx-side*8,698,[eye,'EyeBallX','Surprise'],(x,y,p)=>{
   const m=1-p.ParamSurprise*.28
   return [x*m+13*p.ParamEyeBallX,y*m*Math.min(1,open(p))]
  },visible)
  feature('Twinkle'+suffix,[510,50,140,140],cx-side*8,696,[eye,'Spark','EyeBallX'],(x,y,p)=>[x*.86+13*p.ParamEyeBallX,y*.86*open(p)],p=>visible(p)*p.ParamSpark)
  feature('Lid'+suffix,[700,112,224,104],cx,697,[eye,'Smile'],(x,y,p)=>[x,y*(1-2*p.ParamSmile)],p=>1-visible(p),side)
  feature('Brow'+suffix,[737,22,156,76],cx,598,[brow],(x,y,p)=>[x,y-p['Param'+brow]*17],null,side)
 }
 const mouth=['MouthOpenY','MouthForm'],closed=p=>1-clamp(p.ParamMouthOpenY*10)
 feature('Smile',[68,276,130,94],522,805,mouth,(x,y)=>[x,y],p=>closed(p)*(1-Math.abs(p.ParamMouthForm)))
 feature('Pout',[656,275,132,94],522,805,mouth,(x,y)=>[x,y],p=>closed(p)*Math.max(0,-p.ParamMouthForm))
 feature('Neutral',[292,817,120,70],522,805,mouth,(x,y)=>[x,y],p=>closed(p)*Math.max(0,p.ParamMouthForm))
 for(const round of [false,true]){
  feature(round?'RoundMouth':'Talking',round?[455,260,126,126]:[280,258,140,130],522,805,['MouthOpenY','Surprise'],
   (x,y,p)=>[x*(.72+.27*p.ParamMouthOpenY),y*(.13+.76*p.ParamMouthOpenY)+8*p.ParamMouthOpenY],
   p=>(1-closed(p))*(round?p.ParamSurprise:1-p.ParamSurprise))
 }
 if(teacher)feature('Frames',[5,445,560,260],522,698,[],(x,y)=>[x,y])
 for(const side of [-1,1])sleeve(side,true)
 return buildModel(parameters,meshes)
}
