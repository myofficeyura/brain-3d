// Anatomy and graph share a camera. The GPU shades the surface, a small depth pass tells which notes face the viewer.
const surface=(()=>{
 const raw=Uint8Array.from(atob(anatomy),c=>c.charCodeAt(0)).buffer
 const [count,tris,outer]=new Uint32Array(raw,0,3),at=12+12*tris
 const p=new Int16Array(raw,at,3*count),normals=new Int8Array(raw,at+6*count,4*count),label=new Uint8Array(raw,at+10*count,count)
 const pools=new Map()
 // A light copy of the mesh: vertices in one small cell that face the same way become one.
 const faces=new Uint32Array(raw,12,3*tris),light=[],cells=new Map(),to=new Uint32Array(count)
 for(let i=0,j=0;i<count;i++,j+=3){
  const k=(p[j]+32768>>9)+128*((p[j+1]+32768>>9)+128*((p[j+2]+32768>>9)+128*(label[i]+16*((normals[4*i]>0)+2*(normals[4*i+1]>0)+4*(normals[4*i+2]>0)))))
  if(!cells.has(k))cells.set(k,i)
  to[i]=cells.get(k)
 }
 let lightOuter=0
 for(let i=0;i<3*tris;i+=3){
  const a=to[faces[i]],b=to[faces[i+1]],c=to[faces[i+2]]
  if(a!==b&&b!==c&&a!==c)light.push(a,b,c)
  if(i<3*outer)lightOuter=light.length
 }
 // Farthest-point sampling spreads places evenly over a region.
 function pool(region,size){
  const key=region+'/'+size
  if(!pools.has(key)){
   const own=[],out=[]
   for(let i=0;i<count;i++)if(label[i]===region&&(region>5||normals[4*i+3]>=88))own.push(i)
   const far=new Float32Array(own.length).fill(99)
   for(let next=0;out.length<Math.min(size,own.length);){
    const j=own[next]*3,x=p[j],y=p[j+1],z=p[j+2]
    out.push({x:x/18000,y:y/18000,z:z/18000});next=0
    for(let k=0;k<own.length;k++){
     const i=own[k]*3,d=((p[i]-x)**2+(p[i+1]-y)**2+(p[i+2]-z)**2)/324e6
     if(d<far[k])far[k]=d
     if(far[k]>far[next])next=k
    }
   }
   pools.set(key,out)
  }
  return pools.get(key)
 }
 const layer=document.createElement('canvas')
 let gl=layer.getContext('webgl2',{antialias:true,preserveDrawingBuffer:true,failIfMajorPerformanceCaveat:true})
 let key='',pixels,W=0,H=0,ratio=1,u
 const frame=gl?.createFramebuffer()
 if(gl){
  layer.addEventListener('webglcontextlost',()=>{gl=null;pixels=null;draw()})
  const program=gl.createProgram()
  for(const [type,code] of [[gl.VERTEX_SHADER,`#version 300 es
in vec3 p;in vec4 n;in float r;
uniform vec4 cam,view;uniform vec2 size;
out vec3 N,P;out float ao,on;
vec3 turn(vec3 q){float a=q.z*cam.x-q.x*cam.y;return vec3(q.x*cam.x+q.z*cam.y,q.y*cam.z-a*cam.w,q.y*cam.w+a*cam.z);}
void main(){
 P=turn(p/18000.);N=turn(n.xyz/126.);ao=n.w/126.;on=r==view.w?1.:0.;
 float w=1.-P.z/5.;
 gl_Position=vec4((view.x*2./size.x-1.)*w+P.x*view.z*2./size.x,(1.-view.y*2./size.y)*w-P.y*view.z*2./size.y,-P.z*.5*w,w);
}`],[gl.FRAGMENT_SHADER,`#version 300 es
precision highp float;
in vec3 N,P;in float ao,on;
uniform float focus;uniform int mode;
out vec4 o;
void main(){
 if(mode==3){float d=(P.z+2.)/4.*255.;o=vec4(floor(d)/255.,fract(d),0.,1.);return;}
 vec3 n=normalize(N),v=normalize(vec3(0.,0.,5.)-P),l=normalize(vec3(-.38,-.65,.66));
 float face=abs(dot(n,v)),rim=pow(1.-face,3.),fold=smoothstep(.12,.95,ao);
 float key=max(0.,dot(n,l)*.86+.14),fill=max(0.,dot(n,normalize(vec3(.75,.3,.25))));
 float shine=pow(max(0.,dot(n,normalize(l+v))),42.)*fold;
 vec3 c=mix(vec3(.018,.015,.06),vec3(.31,.305,.62),key*fold)+vec3(.08,.06,.20)*fill*fold;
 c+=vec3(.50,.48,.86)*rim*(.3+.7*fold)+vec3(.55,.55,.72)*shine*.26;
 if(mode==2)c=c*.95+vec3(.07,.055,.15);
 c*=mix(1.,.36,focus*(1.-on));
 c+=focus*on*(vec3(.05,.045,.09)+c*.22);
 float a=mode==1?clamp(.10+.62*pow(1.-face,1.6)+.22*(1.-fold)+.2*focus*on,0.,1.):1.;
 o=vec4(c*a,a);
}`]]){
   const s=gl.createShader(type);gl.shaderSource(s,code);gl.compileShader(s);gl.attachShader(program,s)
   if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s))
  }
  gl.linkProgram(program);gl.useProgram(program)
  u=Object.fromEntries(['cam','view','size','focus','mode'].map(k=>[k,gl.getUniformLocation(program,k)]))
  for(const [name,data,size,type] of [['p',p,3,gl.SHORT],['n',normals,4,gl.BYTE],['r',label,1,gl.UNSIGNED_BYTE]]){
   const i=gl.getAttribLocation(program,name)
   gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW)
   gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,size,type,false,0,0)
  }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer())
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,4*(3*tris+light.length),gl.STATIC_DRAW)
  gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER,0,faces);gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER,12*tris,new Uint32Array(light))
  gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA)
  gl.bindFramebuffer(gl.FRAMEBUFFER,frame)
  for(const [slot,format] of [[gl.COLOR_ATTACHMENT0,gl.RGBA8],[gl.DEPTH_ATTACHMENT,gl.DEPTH_COMPONENT16]]){
   const b=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,b)
   gl.renderbufferStorage(gl.RENDERBUFFER,format,1024,1024);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,slot,gl.RENDERBUFFER,b)
  }
 }
 const shell=eco=>eco?gl.drawElements(gl.TRIANGLES,lightOuter,gl.UNSIGNED_INT,12*tris):gl.drawElements(gl.TRIANGLES,3*outer,gl.UNSIGNED_INT,0)
 // Without a working graphics card the brain is drawn as dots, brighter at the rim and in the lit region.
 let dots
 function sketch(cx,cy,scale,lit){
  dots??=[...cells.values()].filter((i,k)=>label[i]<=5&&normals[4*i+3]>=50)
  const bins=[[],[],[],[]],skip=economy()&&(down||rotating)?2:1,co=cos(yaw),si=sin(yaw),cp=cos(pitch),sp=sin(pitch)
  for(let k=0;k<dots.length;k+=skip){
   const i=dots[k],x=p[3*i]/18000,y=p[3*i+1]/18000,z=p[3*i+2]/18000,a=z*co-x*si,depth=y*sp+a*cp
   const face=(normals[4*i+1]*sp+(normals[4*i+2]*co-normals[4*i]*si)*cp)/126
   if(face<-.05)continue
   const f=scale*5/(5-depth);bins[label[i]===lit?3:face<.3?2:face<.65?1:0].push(cx+(x*co+z*si)*f,cy+(y*cp-a*sp)*f)
  }
  ctx.save();ctx.fillStyle='#a49bff'
  bins.forEach((list,b)=>{
   ctx.globalAlpha=[.3,.5,.85,1][b]*(lit>=0&&b<3?.5:1);const r=Math.max(1.5,scale/140)
   for(let i=0;i<list.length;i+=2)ctx.fillRect(list[i]-r/2,list[i+1]-r/2,r,r)
  })
  ctx.restore()
 }
 function paint(w,h,cx,cy,scale,lit){
  const solid=surface.solid(lit),eco=economy(),signature=[w,h,cx,cy,scale,yaw,pitch,eco,fine,lit,solid].join('/')
  if(gl&&!surface.plain&&signature!==key){
   key=signature
   const D=eco?fine:Math.min(2,Math.max(1.5,devicePixelRatio))
   if(layer.width!==Math.round(w*D)||layer.height!==Math.round(h*D)){layer.width=Math.round(w*D);layer.height=Math.round(h*D)}
   gl.uniform4f(u.cam,cos(yaw),sin(yaw),cos(pitch),sin(pitch));gl.uniform4f(u.view,cx,cy,scale,lit)
   gl.uniform2f(u.size,w,h);gl.uniform1f(u.focus,lit<0?0:1)
   gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,layer.width,layer.height)
   gl.disable(gl.BLEND);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
   if(solid){gl.uniform1i(u.mode,0);shell(eco)}
   else{
    gl.uniform1i(u.mode,2)
    if(eco)gl.drawElements(gl.TRIANGLES,light.length-lightOuter,gl.UNSIGNED_INT,12*tris+4*lightOuter)
    else gl.drawElements(gl.TRIANGLES,3*(tris-outer),gl.UNSIGNED_INT,12*outer)
    // Only the nearest layer of glass is blended, so folds stay readable.
    gl.colorMask(false,false,false,false);shell(eco);gl.colorMask(true,true,true,true)
    gl.enable(gl.BLEND);gl.uniform1i(u.mode,1);shell(eco);gl.disable(gl.BLEND)
   }
   ratio=Math.min(eco?.2:.5,1024/w,1024/h);W=Math.floor(w*ratio);H=Math.floor(h*ratio)
   if(pixels?.length!==4*W*H)pixels=new Uint8Array(4*W*H)
   gl.bindFramebuffer(gl.FRAMEBUFFER,frame);gl.viewport(0,0,W,H)
   gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.uniform1i(u.mode,3);shell(true)
   gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
  }
  if(!surface.opacity)return
  if(!gl||surface.plain)return sketch(cx,cy,scale,lit)
  ctx.save()
  if(!eco){ctx.shadowColor='#8673ff60';ctx.shadowBlur=28}
  ctx.drawImage(layer,0,0,w,h);ctx.restore()
 }
 function visible(n){
  if(!gl||surface.plain)return n.depth>-.08
  const i=4*((H-1-Math.floor(n.Y*ratio))*W+Math.floor(n.X*ratio))
  return !pixels?.[i+3]||n.depth+.065>=(pixels[i]+pixels[i+1]/255)/255*4-2
 }
 return {pool,paint,visible,opacity:.35,plain:false,solid:lit=>surface.opacity===1&&lit<6}
})()
