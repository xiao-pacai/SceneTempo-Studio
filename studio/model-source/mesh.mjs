import {generateMoc3} from './moc3writer.mjs'

// Coordinates in scene pixels relative to the base of the neck. Each drawable has
// independent parameter axes. Adjacent segments share real rows of control points.
export function buildModel(parameters,meshes){
 const side=760
 const project={canvas:{width:side,height:side},nodes:[],parameters:Object.entries(parameters).map(([id,[def,...keys]])=>({id,default:def,min:keys[0],max:keys.at(-1)}))}
 const regions=new Map()
 for(const m of meshes){
  const [x,y,w,h]=m.rect,[cols,rows]=m.grid,[tw,th]=m.texture?[1024,1024]:[1536,1024]
  const vertices=[],triangles=[],uvs=[]
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
   const u=i/cols,v=j/rows,k=vertices.length
   vertices.push({x:w*u,y:h*v})
   uvs.push((x+w*u)/tw,(y+h*v)/th)
   if(i<cols&&j<rows)triangles.push([k,k+cols+1,k+1],[k+1,k+cols+1,k+cols+2])
  }
  regions.set(m.id,{atlasIndex:m.texture||0,srcWidth:1,srcHeight:1,srcX:0,srcY:0,cropW:1,cropH:1,width:1,height:1,x:0,y:0})
  project.nodes.push({id:m.id,type:'part',mesh:{vertices,triangles,uvs}})
 }
 return Buffer.from(generateMoc3({project,regions,atlasSize:1,numAtlases:2,keyforms(s,c){
  const array=(name,values=[])=>{s.set(name,values);return values}
  const seq=n=>Array.from({length:n},(_,i)=>i)
  const axes=Object.keys(parameters)
  array('art_mesh.ids',meshes.map(m=>m.id))
  array('draw_order_group_object.indices',seq(meshes.length))
  array('parameter.keyform_binding_begin_indices',seq(axes.length))
  array('parameter.keyform_binding_counts',axes.map(()=>1))
  const ks=array('keys.values'),offsets=array('keyform_binding.keys_begin_indices'),lengths=array('keyform_binding.keys_counts')
  for(const id of axes){
   offsets.push(ks.length);ks.push(...parameters[id].slice(1));lengths.push(parameters[id].length-1)
  }
  const ix=array('keyform_binding_index.indices'),bands=array('keyform_binding_band.begin_indices'),dims=array('keyform_binding_band.counts')
  const start=array('art_mesh.keyform_begin_indices'),count=array('art_mesh.keyform_counts')
  const xy=array('keyform_position.xys'),at=array('art_mesh_keyform.keyform_position_begin_indices')
  const alpha=array('art_mesh_keyform.opacities'),orders=array('art_mesh_keyform.draw_orders')
  for(const [i,m] of meshes.entries()){
   bands.push(ix.length);dims.push(m.axes.length)
   const combos=m.axes.reduce((n,k)=>n*(parameters[k].length-1),1)
   start.push(at.length);count.push(combos)
   for(const key of m.axes)ix.push(axes.indexOf(key))
   for(let n=0;n<combos;n++){
    let index=n,p={}
    for(const key of m.axes){
     const len=parameters[key].length-1
     p[key]=parameters[key][1+index%len];index=Math.floor(index/len)
    }
    at.push(xy.length);alpha.push(m.alpha?m.alpha(p):1);orders.push(500)
    for(const {x,y} of project.nodes[i].mesh.vertices){
     const [X,Y]=m.map(x,y,p)
     if(!Number.isFinite(X+Y))throw Error('Invalid vertex '+m.id)
     xy.push(X/side,(Y+106)/side)
    }
   }
  }
  bands.push(0);dims.push(0)
  c[9]=at.length;c[10]=xy.length;c[11]=ix.length;c[12]=bands.length;c[13]=axes.length;c[14]=ks.length
 }}))
}
