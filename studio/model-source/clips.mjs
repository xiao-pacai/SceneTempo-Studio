const moves={
 idle:[3.6,{AngleZ:[0,1,0,-1,0],AngleY:[0,4,0,-2,0],EyeBallX:[0,.25,.25,0,0]}],
 wave:[2.5,{ArmL:[0,.38,.54,.51,.55,.51,.54,.45,0],ElbowL:[0,.31,.63,.36,.63,.36,.63,.43,0],AngleZ:[0,6,9,6,8,6,7,5,0],AngleX:[0,10,15,12,0],EyeBallX:[0,.45,.35,.55,0]}],
 raise:[2.8,{ArmR:[0,.53,.94,.84,.86,.87,.84,.86,.87,.85,.86],ElbowR:[0,.29,.53,.4,.44,.42,.47,.4,.45,.45,.43],AngleZ:[0,-9,-5,-7,-4],AngleY:[0,12,3,8,6]}],
 jump:[2.4,{ArmL:[[0,0],[.09,-.06],[.18,.27],[.32,.71],[.48,.62],[.72,.59],[1.1,.62],[2.4,.57]],ArmR:[[0,0],[.13,-.045],[.22,.25],[.36,.74],[.53,.61],[.8,.57],[1.2,.63],[2.4,.58]],ElbowL:[[0,0],[.13,.02],[.32,.36],[.47,.55],[.64,.37],[.95,.46],[2.4,.41]],ElbowR:[[0,0],[.16,0],[.34,.33],[.52,.54],[.73,.39],[.97,.47],[2.4,.42]],AngleZ:[0,8,-5,3,-2,0,1,0,0],AngleY:[-7,17,-4,5,2,0,0,2,0],EyeBallX:[0,0,-.45,-.45,-.3]}],
 listen:[2.6,{AngleX:[0,-23,-19,-24,-22],AngleZ:[0,-8,-5,-6,-7],EyeBallX:[0,-.55,-.48,-.6,-.54]}],
 tilt:[2.5,{ArmR:[0,.17,-.05,-.1,-.08,-.1,-.09,-.1],ElbowR:[0,.66,1,.99,.99,1,.99,1],AngleZ:[0,11,9,12,9],AngleY:[0,-12,-9,-10,-6],EyeBallX:[0,.45,.5,.2,0]}],
 nod:[2.4,{AngleY:[0,-24,12,-23,6,0,0],AngleZ:[0,2,-2,1,0],AngleX:[0,6,3,0]}],
 shake:[2.45,{AngleX:[0,-26,25,-24,18,-6,0],AngleZ:[0,-8,6,-5,4,-2,0],EyeBallX:[0,-.8,.7,-.65,.6,0,0]}],
 freeze:[2.2,{AngleZ:[0,4,4,4,4],EyeBallX:[0,0,0,-.65,0]}],
 nap:[3.2,{AngleZ:[-10,-12,-10],AngleY:[-23,-27,-23],ArmL:[-.59,-.6,-.59],ArmR:[-.56,-.57,-.56],ElbowL:[.67,.68,.67],ElbowR:[.58,.59,.58]}]
}
const expressions={
 awake:{MouthForm:0},sleep:{EyeLOpen:0,EyeROpen:0,Surprise:1,MouthOpenY:.24},
 wink:{EyeROpen:0,Smile:1,BrowRY:.2},star:{Spark:1,MouthOpenY:.34,BrowRY:.45,BrowLY:.45},
 shock:{Surprise:1,EyeLOpen:1.22,EyeROpen:1.22,BrowLY:1,BrowRY:1,MouthOpenY:.56},
 think:{BrowLY:-.72,BrowRY:.7,MouthForm:-1},blank:{EyeLOpen:.83,EyeROpen:.83,MouthForm:1}
}
function curve(name,keys,d){
 const points=Array.isArray(keys[0])?keys:keys.map((v,i)=>[i*d/(keys.length-1),v])
 const Segments=[0,points[0][1]]
 for(let i=1;i<points.length;i++){
  const [t0,v0]=points[i-1],[t,v]=points[i]
  Segments.push(1,t0+(t-t0)/3,v0,t-(t-t0)/3,v,t,v)
 }
 return {Target:'Parameter',Id:'Param'+name,Segments}
}
export function clips(ref,save){
 for(const [name,[d,tracks]] of Object.entries(moves)){
  const File='motions/'+name+'.motion3.json'
  ref.Motions[name]=[{File,FadeInTime:.18,FadeOutTime:.25}]
  const Curves=Object.entries({...tracks,Breath:[0,1,0]}).map(([n,k])=>curve(n,k,d))
  const count=Curves.reduce((v,c)=>v+(c.Segments.length-2)/7,0)
  save(File,{Version:3,Meta:{Duration:d,Fps:30,Loop:['idle','wave','nod','nap','shake'].includes(name),AreBeziersRestricted:true,CurveCount:Curves.length,TotalSegmentCount:count,TotalPointCount:Curves.length+count*3,UserDataCount:0,TotalUserDataSize:0},Curves,UserData:[]})
 }
 for(const [Name,values] of Object.entries(expressions)){
  const File='expressions/'+Name+'.exp3.json'
  ref.Expressions.push({Name,File})
  save(File,{Type:'Live2D Expression',FadeInTime:.16,FadeOutTime:.22,Parameters:Object.entries(values).map(([key,Value])=>({Id:'Param'+key,Value,Blend:'Overwrite'}))})
 }
}
export function physics(){
 const PhysicsSettings=['HairSwing','Cloth'].map((dst,i)=>({
  Id:'PhysicsSetting'+(i+1),
  Input:['AngleX','AngleZ'].map((param,j)=>({Source:{Target:'Parameter',Id:'Param'+param},Weight:j?60:40,Type:j?'Angle':'X',Reflect:false})),
  Output:[{Destination:{Target:'Parameter',Id:'Param'+dst},VertexIndex:1,Scale:i?2.3:3.7,Weight:100,Type:'Angle',Reflect:false}],
  Vertices:[{Position:{X:0,Y:0},Mobility:1,Delay:1,Acceleration:1,Radius:0},{Position:{X:0,Y:14},Mobility:i?.83:.93,Delay:i?.95:.79,Acceleration:1.45,Radius:14}],
  Normalization:{Position:{Minimum:-9,Default:0,Maximum:9},Angle:{Minimum:-13,Default:0,Maximum:13}}
 }))
 return {Version:3,Meta:{Fps:30,PhysicsSettingCount:2,TotalInputCount:4,TotalOutputCount:2,VertexCount:4,EffectiveForces:{Gravity:{X:0,Y:-1},Wind:{X:0,Y:0}},PhysicsDictionary:PhysicsSettings.map(({Id},i)=>({Id,Name:i?'衣摆':'发梢'}))},PhysicsSettings}
}
