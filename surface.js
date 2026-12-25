// Anatomy and graph share a camera. Cache the shaded surface while inspecting notes.
const surface=(()=>{
 const buffer=Uint8Array.from(atob(anatomy),c=>c.charCodeAt(0)).buffer
 const count=new Uint32Array(buffer)[0],p=new Int16Array(buffer,8,3*count)
 const normals=new Int8Array(buffer,8+6*count,4*count),faces=new Uint32Array(buffer,8+10*count)
 const X=new Float32Array(count),Y=X.slice(),Z=X.slice(),light=X.slice()
 const layer=document.createElement('canvas'),c=layer.getContext('2d')
 let key='',depth,ratio
 // A repeatable traversal keeps note positions independent of the active filter.
 const points=[]
 for(let i=0;i<count;i++){
  let j=i*7919%count
  if(normals[4*j+3]<88)continue
  points.push({x:p[3*j]/18000,y:p[3*j+1]/18000,z:p[3*j+2]/18000})
 }
 // Coarse geometry for orbiting, clustered once in object space.
 const cells=new Map(),compact=[],remap=new Uint32Array(count),tri=[]
 for(let i=0;i<count;i++){
  const j=i*3
  const key=((p[j]+32768)>>10)*4096+((p[j+1]+32768)>>10)*64+((p[j+2]+32768)>>10)
  if(!cells.has(key)){cells.set(key,i);compact.push(i)}
  remap[i]=cells.get(key)
 }
 for(let i=0;i<faces.length;i+=3){
  const a=remap[faces[i]],b=remap[faces[i+1]],d=remap[faces[i+2]]
  if(a!==b&&b!==d&&a!==d)tri.push(a,b,d)
 }
 const coarse=Uint32Array.from(tri)
 cells.clear();tri.length=0
 let pixels,W=0,H=0
 function paint(w,h,cx,cy,scale){
  const draft=filmTime===null&&(!!down||rotating)&&level!=='High'
  const mesh=draft?coarse:faces
  const signature=[w,h,cx,cy,scale,yaw,pitch,draft,level,economy()].join('/')
  if(signature!==key){
   key=signature
   const cap=draft?(economy()?680:980):economy()?1260:2200
   ratio=Math.min(draft?.87:economy()?1:1.6,cap/w,cap/h)
   if(W!==Math.ceil(w*ratio)||H!==Math.ceil(h*ratio)){
    W=layer.width=Math.ceil(w*ratio);H=layer.height=Math.ceil(h*ratio)
    pixels=c.createImageData(W,H);depth=new Float32Array(W*H)
   }
   const data=pixels.data
   data.fill(0);depth.fill(-10)
   const co=cos(yaw),si=sin(yaw),cp=cos(pitch),sp=sin(pitch)
   for(let index=0;index<(draft?compact.length:count);index++){
    const i=draft?compact[index]:index
    const j=i*3,m=i*4,x=p[j]/18000,y=p[j+1]/18000,z=p[j+2]/18000
    const a=z*co-x*si,b=Z[i]=y*sp+a*cp,f=scale*5/(5-b)
    X[i]=(cx+(x*co+z*si)*f)*ratio
    Y[i]=(cy+(y*cp-a*sp)*f)*ratio
    const nx=normals[m]/126,ny=normals[m+1]/126,nz=normals[m+2]/126
    const u=nz*co-nx*si,v=ny*sp+u*cp
    const lambert=Math.max(0,-.38*(nx*co+nz*si)-.65*(ny*cp-u*sp)+.62*v)
    light[i]=(6+111*lambert+176*(1-Math.abs(v))**3)*(.17+.83*normals[m+3]/126)
   }
   // Depth-tested triangle rasterization, also available on machines without WebGL.
   for(let i=0;i<mesh.length;i+=3){
    const a=mesh[i],b=mesh[i+1],d=mesh[i+2],x=X[a],y=Y[a]
    const ux=X[b]-x,uy=Y[b]-y,vx=X[d]-x,vy=Y[d]-y,det=ux*vy-uy*vx
    if(Math.abs(det)<.0001)continue
    const l=Math.max(0,Math.ceil(Math.min(x,X[b],X[d]))),r=Math.min(W-1,Math.max(x,X[b],X[d]))
    const t=Math.max(0,Math.ceil(Math.min(y,Y[b],Y[d]))),bt=Math.min(H-1,Math.max(y,Y[b],Y[d]))
    for(let row=t;row<=bt;row++){
     for(let col=l;col<=r;col++){
      const s=((col-x)*vy-(row-y)*vx)/det,q=((row-y)*ux-(col-x)*uy)/det
      if(s<0||q<0||s+q>1)continue
      let k=row*W+col,z=Z[a]+s*(Z[b]-Z[a])+q*(Z[d]-Z[a])
      if(z<=depth[k])continue
      depth[k]=z
      let val=light[a]+s*(light[b]-light[a])+q*(light[d]-light[a])
      k*=4;data[k]=val*.73;data[k+1]=val*.75;data[k+2]=val*1.39+10;data[k+3]=255
     }
    }
   }
   // Highlight depth breaks at the silhouette and along the cortical folds.
   for(let k=W+1;k<depth.length-W-1;k++){
    const z=depth[k]
    if(z===-10)continue
    const edge=z-Math.min(depth[k-1],depth[k+1],depth[k-W],depth[k+W])
    if(edge>.045){
     const amount=edge>5?120:Math.min(55,edge*110)
     data[k*4]+=amount*.73;data[k*4+1]+=amount*.72;data[k*4+2]+=amount
    }
   }
   c.putImageData(pixels,0,0)
  }
  ctx.globalAlpha=surface.opacity
  if(surface.opacity>0){
   if(!draft&&!economy()){
    ctx.save();ctx.shadowColor='#8673ff75';ctx.shadowBlur=28;ctx.drawImage(layer,0,0,w,h);ctx.restore()
   }else ctx.drawImage(layer,0,0,w,h)
  }
  ctx.globalAlpha=1
 }
 function visible(n){
  return n.depth+.065>=(depth[Math.round(n.Y*ratio)*layer.width+Math.round(n.X*ratio)]??-10)
 }
 return {points,paint,visible,opacity:1}
})()
