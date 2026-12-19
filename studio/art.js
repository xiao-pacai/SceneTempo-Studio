export function paintKit(g){
const ink='#512636', cream='#fff8dd', teal='#23767a'
const {sin,cos,PI,exp}=Math
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x))
const ease=x=>clamp(x)**2*(3-2*clamp(x))
function local(x,y,r,s,fn){g.save();g.translate(x,y);g.rotate(r);g.scale(s,s);fn();g.restore()}
function paint(fill,edge,w){if(fill){g.fillStyle=fill;g.fill()}if(edge){g.strokeStyle=edge;g.lineWidth=w;g.stroke()}}
function dot(x,y,a,b,col,edge,w){g.beginPath();g.ellipse(x,y,a,b,0,0,PI*2);paint(col,edge,w)}
function path(d,col,edge,w){let p=new Path2D(d);if(col){g.fillStyle=col;g.fill(p)}if(edge){g.strokeStyle=edge;g.lineWidth=w;g.stroke(p)}}
function rect(x,y,w,h,r,col,edge,l){g.beginPath();g.roundRect(x,y,w,h,r);paint(col,edge,l)}
function label(str,x,y,size,color,edge,w=5,font='Microsoft YaHei'){
 g.font='900 '+size+'px "'+font+'", sans-serif';g.textAlign='center';g.textBaseline='middle'
 if(edge){g.lineWidth=w;g.strokeStyle=edge;g.strokeText(str,x,y)}
 g.fillStyle=color;g.fillText(str,x,y)
}
function star(x,y,s,r=0,col='#ffdc51',edge=cream){
 local(x,y,r,s/50,()=>path('M0 -55 Q6 -9 43 0 Q6 7 0 55 Q-7 7 -43 0 Q-6 -9 0 -55Z',col,edge,6))
}
function eye(side,mode,t,blink){
 local(side*143,0,0,1,()=>{
 g.scale(side,1)
 const happy=mode==='wink'&&side===1
 if(mode==='sleep'||happy||blink<.09){
  path(happy?'M-63 20 Q-10 -61 71 5 Q92 7 100 -11 Q94 24 68 28 Q0 -17 -63 20Z':'M-68 2 Q-8 51 66 4 L87 -9 Q93 8 75 18 L95 16 Q71 42 53 34 Q-16 68 -68 2Z',ink)
  path('M-48 -45 Q-10 -68 28 -52',null,'#9c5138',7);return
 }
 if(mode==='blank'){
   dot(0,0,57,60,'#fffaf0',ink,7);dot(-3,3,9,13,ink)
   path('M-41 -70 L55 -76',null,ink,8);return
 }
 const shock=mode==='shock', think=mode==='think'
 g.scale(1,blink)
 const gaze=think?side*17:mode==='awake'?-side*12:0
 const rise=think?-14:mode==='awake'?-6:0
 path(think?'M-49 -81 Q-22 -94 36 -111':'M-47 -92 Q-4 -116 41 -98',null,'#a24d32',7)
 dot(0,0,82,shock?89:78,'#fffff6','#c88163',4)
 local(gaze,rise,0,shock?.72:1,()=>{
 let grad=g.createLinearGradient(0,-75,0,75)
 for(let [k,col] of [[0,'#211831'],[.35,'#343253'],[.62,'#116a70'],[.83,'#28bfad'],[1,'#b4f8ce']])grad.addColorStop(k,col)
 dot(0,0,61,74,grad,ink,7);dot(0,-10,34,53,'#241b34')
 path('M-49 27 Q0 93 51 23 Q44 54 27 62 Q-17 86 -49 27Z','#87f5d3')
 dot(29,42,9,7,'#ffefa2');dot(-30,39,7,6,'#fff9b3')
 dot(21*side,-38,22,18,'white');dot(43*side,-13,8,7,'white')
 if(mode==='star')star(-8,2,44+6*sin(12*t),.12,'#ffdb35','white')
 else dot(-19*side,13,7,6,'#fff')
 })
 path(shock?'M-84 -4 C-87 -118 79 -137 85 -1 C52 -111 -62 -87 -84 -4Z':'M-85 -10 C-78 -84 -12 -102 49 -79 Q82 -65 98 -95 Q100 -72 86 -61 L106 -65 Q99 -42 83 -42 L86 7 Q65 -61 6 -63 Q-61 -68 -85 -10Z',ink)
 })
}
function face(mode,t,talk,teacher=false){
 const blink=clamp((Math.abs((t+.21)%2.58-1.3)-.012)*11)
 local(522,696,0,1,()=>{
  eye(-1,mode,t,blink);eye(1,mode,t,blink);if(teacher){for(const d of [-1,1])dot(d*143,8,108,96,'#c2f8ff12','#54383a',10);path('M-35 2 Q0 -13 35 2',null,'#54383a',10)}
  if(mode==='sleep')dot(0,111,17,10+8*(1+sin(t*4)),'#914337',ink,6)
  else if(mode==='blank')path('M-33 124 L32 124',null,ink,9)
  else if(mode==='think' && !talk)path('M-21 117 Q-2 102 22 119',null,ink,9)
  else if(mode==='shock')dot(0,111,34,26+talk*30,'#b54742',ink,8)
  else if(talk>.06||mode==='star'){
    let h=19+talk*65
    path('M-49 92 Q0 102 49 92 Q38 '+(92+h*1.94)+' 0 '+(92+h)+' Q-37 '+(92+h*1.94)+' -49 92Z','#9c3840',ink,7)
    dot(0,92+h*.82,21,h*.24,'#ff8c88')
    path('M19 99 L33 99 L25 113Z','white')
  }else path('M-43 102 Q-23 130 0 100 Q21 130 43 102',null,ink,8)
 })
}
function desk(){
 let gl=g.createLinearGradient(0,565,0,720)
 gl.addColorStop(0,'#efac73');gl.addColorStop(.65,'#ffcf97');gl.addColorStop(1,'#b0603c')
 path('M210 570 L1070 570 1210 745 70 745Z',gl,'#93512e',6)
 path('M212 575 H1068',null,'#ffe7ab',5)
 path('M171 620 H1109 M116 690 H1164',null,'#b4623d55',2)
 dot(638,594,266,23,'#9c433337')
 for(let s of [-1,1])local(640,0,0,1,()=>{
 g.scale(s,1)
 path('M0 603 Q68 581 189 598 L239 684 Q78 669 0 699Z','#c38050','#845037',5)
 path('M0 599 Q68 575 187 593 L235 676 Q78 659 0 692Z','#fffae5','#a96643',3)
 for(let k=0;k<6;k++)path('M18 '+(605+k*12)+' Q100 '+(588+k*12)+' '+(177+k*6)+' '+(602+k*12),null,'#bbbbb2',1.7)
 })
 local(935,640,-.44,1,()=>{rect(-64,0,150,14,4,'#458987',ink,2);rect(63,0,21,14,2,'#f38379',ink,2);path('M-64 0 L-85 7 -64 14Z','#ffdfa1',ink,2)})
}
function mesh(art,sx,sy,w,h,scale,cols,rows,pad){
 const source=document.createElement('canvas'),layer=document.createElement('canvas')
 const W=source.width=Math.ceil(w*scale),H=source.height=Math.ceil(h*scale)
 const ctx=source.getContext('2d',{willReadFrequently:true})
 ctx.drawImage(art,sx,sy,w,h,0,0,W,H)
 const pixels=new Uint32Array(ctx.getImageData(0,0,W,H).data.buffer)
 const lw=layer.width=W+2*pad,lh=layer.height=H+2*pad
 const paint=layer.getContext('2d'),image=paint.createImageData(lw,lh),buf=new Uint32Array(image.data.buffer)
 let front,frontBuf,split=Infinity,originX=0,originY=0
 const vert=[]
 for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++)vert.push({x:i*w/cols,y:j*h/rows,u:i*(W-1)/cols,v:j*(H-1)/rows})
 function tri(A,B,C){
  const bx=B.X-A.X,by=B.Y-A.Y,cx=C.X-A.X,cy=C.Y-A.Y,area=bx*cy-cx*by
  if(area<=.0001)return
  const x0=Math.max(0,Math.ceil(Math.min(A.X,B.X,C.X))),x1=Math.min(lw-1,Math.floor(Math.max(A.X,B.X,C.X)))
  const y0=Math.max(0,Math.ceil(Math.min(A.Y,B.Y,C.Y))),y1=Math.min(lh-1,Math.floor(Math.max(A.Y,B.Y,C.Y)))
  const du=B.u-A.u,dv=B.v-A.v,eu=C.u-A.u,ev=C.v-A.v,db=cy/area,dc=-by/area
  for(let y=y0;y<=y1;y++){
   let b=((x0-A.X)*cy-(y-A.Y)*cx)/area,d=((y-A.Y)*bx-(x0-A.X)*by)/area
   for(let x=x0;x<=x1;x++,b+=db,d+=dc){
    if(b<-.00001||d<-.00001||b+d>1.00001)continue
    const sy=(A.v+b*dv+d*ev+.5)|0
    const p=pixels[sy*W+((A.u+b*du+d*eu+.5)|0)]
    if(p>>>24){
     buf[y*lw+x]=p
     if(sy>=split){
      const alpha=Math.min(1,(sy-split)/(48*scale))
      frontBuf[y*lw+x]=(p&0xffffff)|(((p>>>24)*alpha)<<24)
     }
    }
   }
  }
 }
 function render(deform,ox,oy,foregroundFrom=Infinity){
  split=foregroundFrom*scale
  if(Number.isFinite(split)){
   if(!front){front=paint.createImageData(lw,lh);frontBuf=new Uint32Array(front.data.buffer)}
   frontBuf.fill(0)
   originX=ox;originY=oy
  }
  buf.fill(0)
  for(const v of vert){
   const [x,y]=deform(v.x,v.y)
   v.X=x*scale+pad;v.Y=y*scale+pad
  }
  const step=cols+1
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
    const k=j*step+i
    tri(vert[k],vert[k+1],vert[k+step])
    tri(vert[k+step],vert[k+1],vert[k+step+1])
  }
  paint.putImageData(image,0,0)
  g.drawImage(layer,ox-pad/scale,oy-pad/scale,lw/scale,lh/scale)
 }
 render.foreground=(weight=1)=>{
  if(!Number.isFinite(split)||!weight)return
  paint.putImageData(front,0,0)
  g.save()
  g.globalAlpha*=weight
  g.drawImage(layer,originX-pad/scale,originY-pad/scale,lw/scale,lh/scale)
  g.restore()
 }
 return render
}

return {mesh,face,desk,path,local,star,dot,label,rect}
}
