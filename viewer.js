'use strict'
const $=s=>document.querySelector(s),canvas=$('canvas'),ctx=canvas.getContext('2d'),panel=$('#panel'),tip=$('#tip'),search=$('#search'),results=$('#results')
const {sin,cos,sqrt,PI}=Math
let all=[],nodes=[],links=[],edges=[],byId={},group='All',current=null,hover=null,yaw=-.09,pitch=.045,zoom=1,last='',down,frame,timer,mode='',busy=false
function say(t){$('#notice').textContent=t;clearTimeout(timer);timer=setTimeout(()=>$('#notice').textContent='',4500)}
function el(parent,tag,text,fn){let b=document.createElement(tag);b.textContent=text;parent.append(b);if(fn)b.onclick=fn;return b}
let panX=0,panY=0,aim=null,region=null,hint=null,spot=null,marks=null
function reset(){aim=null;panX=panY=0;yaw=-.09;pitch=.045;zoom=1;draw()}
// The region to light up: under the pointer in the list, else picked there, else home of the open note.
const lit=()=>hint??region??current?.region??spot??-1
const left=()=>cinema||innerWidth<=1040?0:250,right=()=>panel.hidden||innerWidth<750?0:365
const size=()=>Math.min((innerWidth-left()-right())*.318,(innerHeight-165)*.357)
function glide(k){
 const mix=(a,b)=>a+(b-a)*k,left=Math.hypot(aim.yaw-yaw,aim.pitch-pitch,aim.zoom-zoom)
 yaw=mix(yaw,aim.yaw);pitch=mix(pitch,aim.pitch);zoom=mix(zoom,aim.zoom);panX=mix(panX,aim.panX);panY=mix(panY,aim.panY)
 if(k===1||left<.003)aim=null
 draw()
}
// Turn a region to the viewer. The ones inside need a closer look and an angle that separates left from right.
function fly(r,to){
 yaw=Math.atan2(sin(yaw),cos(yaw))
 aim={yaw:-.09,pitch:.045,zoom:1,panX:0,panY:0}
 if(r!==null){
  const spots=surface.pool(r,64),x=spots.reduce((s,p)=>s+p.x,0)/spots.length,y=spots.reduce((s,p)=>s+p.y,0)/spots.length
  aim.zoom=to
  if(to>2){
   Object.assign(aim,{yaw:.8,pitch:.2})
   aim.panX=-x*cos(.8)*size()*to;aim.panY=-(y*cos(.2)+x*sin(.8)*sin(.2))*size()*to
  }else{aim.yaw-=x*.95;aim.pitch+=y*.55}
 }
 if(smallMotion)glide(1);else draw()
}
function visit(r){
 r=region===r?null:r
 closePanel();region=r;group='All';layout();fly(r,r>5?2.1:1.12)
}
$('#surface').onclick=()=>{
 surface.opacity=surface.opacity===1?.35:surface.opacity===.35?0:1
 $('#surface').textContent=surface.opacity===1?'Anatomy':surface.opacity?'Glass':'Network'
 draw()
}
// Motion is a visual guide along existing edges. It represents no live events.
const smallMotion=matchMedia('(prefers-reduced-motion: reduce)').matches
let pulses=!smallMotion,cinema=false,rotating=false,stamp=0,filmTime=null
const halo=document.createElement('canvas')
halo.width=halo.height=80
{
 const c=halo.getContext('2d'),g=c.createRadialGradient(40,40,0,40,40,40)
 for(const [r,color] of [[0,'#ffffff'],[.09,'#eeeaff'],[.2,'#c5acff95'],[.45,'#927aff35'],[1,'#836aff00']])g.addColorStop(r,color)
 c.fillStyle=g;c.fillRect(0,0,80,80)
}
function glow(x,y,r){ctx.drawImage(halo,x-r,y-r,r*2,r*2)}
function toggleMotion(){
 pulses=!pulses
 $('#motion').textContent=pulses?'Pause pulses':'Play pulses'
 draw()
}
function showMode(){
 cinema=!cinema
 document.body.classList.toggle('cinema',cinema)
 closePanel();search.value='';results.replaceChildren();hover=null;tip.hidden=true
 rotating=(cinema||playing)&&!smallMotion
 stamp=0;reset()
}
$('#show').onclick=showMode
$('#leave').onclick=showMode
$('#motion').onclick=toggleMotion
$('#motion').textContent=pulses?'Pause pulses':'Play pulses'
// Keep motion on a transparent layer. A pulse tick never resamples the mesh.
const overlay=document.createElement('canvas'),fx=overlay.getContext('2d')
overlay.style.pointerEvents='none'
overlay.setAttribute('aria-hidden','true')
canvas.after(overlay)
let trails=[],pulseScale=1,level='Auto',slow=navigator.hardwareConcurrency<=4,lag=0,fine=1
const economy=()=>level==='Eco'||(level==='Auto'&&slow)
function quality(){
 level=level==='Auto'?'Eco':level==='Eco'?'High':'Auto'
 $('#quality').textContent=level
 if(level==='High'){fine=1;surface.plain=false}
 draw()
}
$('#quality').onclick=quality
// Breadth-first sweep over actual links, restricted to the current folder view.
let wave=null
function ripple(seed){
 if(!seed||!nodes.length)return
 const allowed=new Set(nodes),seen=new Set([seed]),queue=[[seed,0]]
 for(let i=0;i<queue.length;i++){
  const [node,hop]=queue[i]
  for(let next of node.adj)if(allowed.has(next)&&!seen.has(next)){
   seen.add(next);queue.push([next,hop+1])
  }
 }
 wave={queue,step:Math.min(320,2800/Math.max(1,queue.at(-1)[1])),start:performance.now()}
 trace(wave.start)
}
$('#wave').onclick=()=>ripple(current||nodes.reduce((best,n)=>!best||n.adj.size>best.adj.size?n:best,null))
function sweep(now){
 if(!wave)return
 const {queue,start,step}=wave
 const age=now-start
 if(age>queue.at(-1)[1]*step+820){wave=null;return}
 fx.save()
 fx.globalCompositeOperation='lighter'
 const stride=Math.max(1,Math.ceil(queue.length/(economy()?700:2700)))
 for(let i=0;i<queue.length;i+=stride){
  const [n,hop]=queue[i],u=(age-hop*step)/820
  if(u<0)break
  if(u>=1)continue
  const r=(n.r+3)*(4+3*u)
  fx.globalAlpha=(1-u)**2
  fx.drawImage(halo,n.X-r,n.Y-r,2*r,2*r)
  if(!i||n.adj.size>=10){
   fx.strokeStyle='#ede5ff';fx.lineWidth=1.4
   fx.beginPath();fx.arc(n.X,n.Y,n.r+u*(i?23:61),0,2*PI);fx.stroke()
  }
 }
 fx.restore()
}

function trace(now){flow(now);if(filmTime===null)walk(now)}
function flow(now){
 const t=filmTime??now/1000
 const g=filmTime===null?fx:ctx
 if(g===fx)fx.clearRect(0,0,overlay.width,overlay.height)
 if(filmTime===null&&!down)sweep(now)
 if(marks&&mode!=='agents'&&g===fx&&!down){
  fx.save();fx.strokeStyle='#ede5ff'
  for(const id of marks.keys()){
   const n=byId[id],u=pulses?(t*.6+n?.r)%1:.4
   if(!nodes.includes(n))continue
   fx.globalAlpha=1-u;fx.beginPath();fx.arc(n.X,n.Y,n.r+4+13*u,0,2*PI);fx.stroke()
  }
  fx.restore()
 }
 if(!pulses||down)return
 g.save()
 g.globalCompositeOperation='lighter'
 for(const [a,b,x,y,idx,intensity] of trails){
  const u=(t*(.21+.04*(idx%6))+idx*.61803399)%1
  const r=Math.min(pulseScale*(intensity===2?16:10),4+.2*Math.hypot(a.X-b.X,a.Y-b.Y))
  for(let k=0;k<(economy()?1:3);k++){
   const s=u-k*.013,v=1-s
   if(s<0)continue
   g.globalAlpha=Math.min(1,Math.sin(s*PI)*intensity/(1+k*1.9))
   g.drawImage(halo,v*v*a.X+2*s*v*x+s*s*b.X-r,v*v*a.Y+2*s*v*y+s*s*b.Y-r,2*r,2*r)
  }
 }
 g.restore()
}
function clockTick(now){
 if(filmTime!==null)return
 if(!document.hidden&&!down&&(aim||rotating||playing||wave||walking()||pulses&&(trails.length||marks))&&now-stamp>=(economy()?48:aim||rotating||playing?0:30)){
  const dt=Math.min(90,now-stamp)
  if(playing)grow(dt)
  if(aim){
   glide(1-Math.exp(-dt*.007))
  }else if(rotating){yaw+=dt*.00018;draw()}
  else trace(now)
  stamp=now
 }
 requestAnimationFrame(clockTick)
}
requestAnimationFrame(clockTick)
function network(focus,scale,project,glass){
 trails=[]
 const light=economy()||down
 const maxLinks=light?4500:16000
 const stride=focus?1:Math.max(1,Math.ceil(links.length/maxLinks))
 const density=Math.max(.3,Math.min(1,Math.sqrt(2200/Math.max(1,links.length/stride))))
 const unit=pulseScale=Math.max(.7,Math.min(2.5,scale/320))
 const bins=[...Array(7)].map(()=>new Path2D())
 const rate=Math.max(1,Math.ceil(links.length/stride/(light?125:480)))
 for(let i=0;i<links.length;i+=stride){
  const [a,b]=links[i]
  const j=focus&&(a===focus||b===focus)||!focus&&mode!=='agents'&&marks?.has(a.id)&&marks.has(b.id)?3:Number(a.near)+Number(b.near)
  if(focus&&j!==3&&i%Math.max(1,Math.ceil(links.length/maxLinks)))continue
  const bend=.13*Math.sin(i*57.29)
  // Links between regions run through the middle like white matter. Links inside a region stay at the surface.
  const far=a.region!==b.region,bin=bins[j<3&&far?j+4:j]
  const [x,y]=far?project((a.x+b.x)*.17,(a.y+b.y)*.17,(a.z+b.z)*.17):[(a.X+b.X)*.5-(b.Y-a.Y)*bend,(a.Y+b.Y)*.5+(b.X-a.X)*bend]
  bin.moveTo(a.X,a.Y);bin.quadraticCurveTo(x,y,b.X,b.Y)
  if(j===3||(!focus&&!marks&&j>0&&(i/stride)%rate===0))trails.push([a,b,x,y,i,j===3?2:j===1?.54:1])
 }
 for(let j=0;j<7;j++){
  ctx.lineWidth=(j===3?1.55:.84)*unit
  ctx.strokeStyle=j===3?'#fcf4ff':'#c0b5ff'
  ctx.globalAlpha=j===3?.98:(focus||marks?.035:1)*density*(glass?1.45:1)*[.04,.14,.5,0,.012,.035,.085][j]
  if(j===3&&focus){ctx.shadowColor='#ab8bff';ctx.shadowBlur=9}
  ctx.stroke(bins[j]);ctx.shadowBlur=0
 }
 ctx.globalAlpha=1
 trace(performance.now())
}


// Topic notes take evenly spread places in their region. Linked notes gather around them, so clusters grow side by side.
function place(){
 const groups=REGIONS.map(()=>[])
 for(const n of all)groups[n.region=regionOf(n)].push(n)
 groups.forEach((list,r)=>{
  let size=16;while(size<list.length*1.05)size=Math.ceil(size*1.25)
  const spots=surface.pool(r,size),ranks=new Map(),done=new Set();let free=spots.slice()
  for(const n of list){
   n.root=topicOf(n)
   if(n.root?.region!==r)n.root=[...n.adj].filter(j=>j.region===r&&!isIndex(j)&&(j.adj.size-n.adj.size||(j.id<n.id?1:-1))>0).sort((a,b)=>b.adj.size-a.adj.size||(a.id<b.id?-1:1))[0]
   n.rank=n.root?(ranks.get(n.root)??0)+1:0;ranks.set(n.root,n.rank)
  }
  const near=(list,p)=>{
   let best=0
   for(let i=0,d=1/0;i<list.length;i++){
    const q=list[i],e=(q.x-p.x)**2+(q.y-p.y)**2+(q.z-p.z)**2
    if(e<d){d=e;best=i}
   }
   return best
  }
  const seeds=spots.slice(0,Math.max(1,list.filter(n=>!n.root).length)),patches=seeds.map(()=>({x:0,y:0,z:0,k:0}))
  for(const q of spots){const c=patches[near(seeds,q)];c.x+=q.x;c.y+=q.y;c.z+=q.z;c.k++}
  for(const c of patches){c.x/=c.k;c.y/=c.k;c.z/=c.k}
  function put(n){
   if(done.has(n))return
   done.add(n);if(n.root)put(n.root)
   if(!free.length)free=spots.slice()
   Object.assign(n,free.splice(near(free,n.root??patches.shift()),1)[0])
  }
  list.sort((a,b)=>a.rank-b.rank||b.adj.size-a.adj.size||(a.id<b.id?-1:1)).forEach(put)
 })
 $('#regions').replaceChildren()
 REGIONS.forEach(([name,job],r)=>{
  const b=el($('#regions'),'button',name,()=>visit(r));b.value=r
  el(b,'span','');el(b,'small',job)
  b.onpointerenter=()=>{hint=r;draw()};b.onpointerleave=()=>{hint=null;draw()}
 })
}
function layout(){
 wave=null
 const shown=all.filter(n=>step===null||n.order<step)
 nodes=shown.filter(n=>(region!==null?n.region===region:group==='All'||vault.member(n,group)))
 let set=new Set(nodes)
 links=edges.filter(([a,b])=>set.has(a)&&set.has(b))
 $('#stats').textContent=nodes.length+' notes  ·  '+links.length.toLocaleString()+' links'
 for(let b of $('#groups').children)b.classList.toggle('active',region===null&&b.textContent===group)
 for(let b of $('#regions').children){
  b.classList.toggle('active',+b.value===region&&region!==null)
  b.children[0].textContent=shown.filter(n=>n.region===+b.value).length
 }
 hover=null;tip.hidden=true;draw()
}
function draw(){if(!frame)frame=requestAnimationFrame(render)}
// Slow frames switch Auto to the light mesh first, then lower the resolution of the anatomy, and end with dots.
let probed=false
function render(){
 const begun=performance.now()
 paintScene()
 const spent=performance.now()-begun
 if(level!=='High'&&filmTime===null&&(down||rotating||aim)){
  lag=spent>(economy()?34:42)?lag+1:Math.max(0,lag-1)
  if(lag>=3){lag=0;if(!economy())slow=true;else if(fine>.4)fine=Math.max(.4,fine*.75);else surface.plain=true}
 }
 // Time a few extra frames at the start, so weak computers never begin with a stutter.
 if(!probed&&all.length){
  probed=true
  setTimeout(()=>{
   // The best of three, because the first frames also pay for start-up work.
   const time=()=>Math.min(...[1,2,3].map(()=>{const t=performance.now();yaw+=1e-6;paintScene();return performance.now()-t}))
   if(time()>42){slow=true;if(time()>70)surface.plain=true;draw()}
  },400)
 }
}
const dust=Array.from({length:150},(_,i)=>{const y=1-(2*i+1)/150,a=i*2.39996;return [sqrt(1-y*y)*cos(a),y,sqrt(1-y*y)*sin(a),i*.618%1]})
function backdrop(w,h,cx,cy){
 if(economy())return
 const co=cos(yaw*.35),si=sin(yaw*.35),far=Math.hypot(w,h)*.62
 ctx.fillStyle='#d5ceff'
 for(const [x,y,z,k] of dust){
  const d=z*co-x*si;if(d>.25)continue
  const r=.7+1.3*k;ctx.globalAlpha=.16+.44*k*k
  ctx.beginPath();ctx.arc(cx+(x*co+z*si)*far,cy+(y-pitch*.2)*far*.8,r,0,2*PI);ctx.fill()
 }
 ctx.globalAlpha=1
}
function paintScene(){
 frame=0
 const on=lit(),glass=!surface.solid(on),cy=innerHeight/2+(step===null?32:12)+panY
 const w=innerWidth,h=innerHeight,D=Math.min(devicePixelRatio,economy()?1:2),width=w-right(),mid=(left()+width)/2
 if(canvas.width!==Math.round(w*D)||canvas.height!==Math.round(h*D)){canvas.width=Math.round(w*D);canvas.height=Math.round(h*D);canvas.style.width=w+'px';canvas.style.height=h+'px'}
 if(overlay.width!==canvas.width||overlay.height!==canvas.height){
  overlay.width=canvas.width;overlay.height=canvas.height
 }
 overlay.style.width=w+'px';overlay.style.height=h+'px'
 fx.setTransform(D,0,0,D,0,0)
 ctx.setTransform(D,0,0,D,0,0);ctx.clearRect(0,0,w,h)
 let focus=hover||current,scale=size()*zoom
 backdrop(w,h,mid,cy)
 surface.paint(w,h,mid+panX,cy,scale,on)
 const co=cos(yaw),si=sin(yaw),cp=cos(pitch),sp=sin(pitch)
 function project(x,y,z){
  const a=z*co-x*si,depth=y*sp+a*cp,f=5/(5-depth)
  return [mid+panX+(x*co+z*si)*scale*f,cy+(y*cp-a*sp)*scale*f,depth,f]
 }
 for(let n of nodes){
 let f;[n.X,n.Y,n.depth,f]=project(n.x,n.y,n.z)
 n.fresh=step===null?0:Math.max(0,1-(step-n.order)/Math.max(1.6,900*pace()))
 n.near=n.region>5?glass:surface.visible(n)
 n.r=(1.25+Math.min(3.2,sqrt(n.adj.size)*.52))*f*Math.min(1.7,sqrt(zoom))+4*n.fresh
 }
 for(const n of touring())[n.X,n.Y]=project(n.x,n.y,n.z)
 network(focus,scale,project,glass)
 const sorted=down||economy()?nodes:[...nodes].sort((a,b)=>a.depth-b.depth)
 for(let n of sorted){
 let on=n===focus,lit=on||focus?.adj.has(n)||!focus&&marks?.has(n.id)
 ctx.globalAlpha=lit||n.fresh?1:focus||marks?.1:n.near?1:glass?.4:.17
 if(lit||n.fresh||n.near&&n.r>(economy()?3.4:2.35)){
  glow(n.X,n.Y,n.r*5);ctx.fillStyle='#d9cfff33';ctx.beginPath();ctx.arc(n.X,n.Y,n.r*2.4,0,PI*2);ctx.fill()
 }
 if(!lit&&nodes.length>4000&&(!n.near||down)){
  ctx.fillStyle='#c7b9ff';ctx.fillRect(n.X-1,n.Y-1,2,2);continue
 }
 ctx.beginPath();ctx.arc(n.X,n.Y,on?n.r+3:n.r,0,PI*2);ctx.fillStyle=on?'#ffffff':lit?'#e2deff':n.near?'#fafaff':'#b6a9ff';ctx.fill()
 if(on){glow(n.X,n.Y,36);ctx.beginPath();ctx.arc(n.X,n.Y,n.r+8,0,PI*2);ctx.strokeStyle='#d1c8ff';ctx.stroke()}
 }
 ctx.globalAlpha=1;if(cinema||down)return;ctx.font='500 13px Segoe UI'
 // A slow timeline has time to name each new note.
 const calm=step!==null&&pace()<.012
 let used=[],seen=new Set()
 for(let n of (focus?[focus,...focus.adj].filter(n=>nodes.includes(n)):marks?[...marks.keys()].map(id=>byId[id]).filter(n=>nodes.includes(n)):[...nodes].sort((a,b)=>score(b)-score(a)+calm*1e4*(b.fresh-a.fresh)))){
 if(used.length>=(marks?14:9))break
 if(!focus&&!marks&&!(calm&&n.fresh)&&(!n.near||!n.adj.size||region===null&&(n.adj.size<4||seen.has(n.region))))continue
 let label=(n.title.length>28?n.title.slice(0,26)+'…':n.title)+(!focus&&marks?.get(n.id)?' · '+marks.get(n.id):''),x=n.X+n.r+9,y=n.Y,l=ctx.measureText(label).width
 if(x<left()+5||x+l>width-12||y<122||y>h-70||used.some(([u,v,t])=>Math.abs(y-v)<28&&x<u+t+16&&u<x+l+16))continue
 used.push([x,y,l]);seen.add(n.region);ctx.fillStyle='#09090ded';ctx.beginPath();ctx.roundRect(x-5,y-11,l+10,23,6);ctx.fill();ctx.fillStyle='#efedf8';ctx.fillText(label,x,y+5)
 }
}
function score(n){return (n.id==='Home'?1000:0)+n.adj.size/(isIndex(n)?9:1)}
function hit(e){let best=6,target=null;for(let n of nodes){let d=Math.hypot(e.clientX-n.X,e.clientY-n.Y)-n.r+(n.near?0:4);if(d<best){target=n;best=d}}return target}
canvas.onpointerdown=e=>{rotating=false;aim=null;canvas.setPointerCapture(e.pointerId);down=[e.clientX,e.clientY,yaw,pitch,e.shiftKey,panX,panY];hover=null;tip.hidden=true}
canvas.onpointermove=e=>{
 if(down?.[4]){panX=down[5]+e.clientX-down[0];panY=down[6]+e.clientY-down[1]}else if(down){yaw=down[2]+(e.clientX-down[0])*.0065;pitch=Math.max(-1.54,Math.min(1.54,down[3]-(e.clientY-down[1])*.0065))}
 else if(!cinema){const old=hover;hover=hit(e);tip.hidden=!hover;canvas.style.cursor=hover?'pointer':'grab';if(hover){tip.textContent=hover.title+' · '+REGIONS[hover.region][0];tip.style.left=Math.min(innerWidth-290,e.clientX+16)+'px';tip.style.top=e.clientY+15+'px'}if(old===hover)return}
 draw()
}
canvas.onpointerleave=()=>{hover=null;tip.hidden=true;draw()}
canvas.onpointercancel=()=>{down=null;draw()}
canvas.onpointerup=e=>{if(cinema&&!down)return;if(!cinema&&down&&Math.hypot(e.clientX-down[0],e.clientY-down[1])<5){let n=hit(e);if(n)select(n);else closePanel()}down=null;draw()}
function magnify(f){aim=null;zoom=Math.max(.35,Math.min(5,zoom*f));draw()}
canvas.onwheel=e=>magnify(Math.exp(-e.deltaY*.001))
$('#minus').onclick=()=>magnify(.8);$('#plus').onclick=()=>magnify(1.25);$('#reset').onclick=reset
function closePanel(){panel.hidden=true;current=marks=spot=null;mode='';draw()}
function begin(title){panel.hidden=false;panel.replaceChildren();let row=el(panel,'div','');row.className='row';el(row,'small',title);el(row,'button','Close',closePanel).className='push';draw()}
function item(parent,n){let b=el(parent,'button',n.title,()=>select(n));b.className='item';el(b,'small',n.group==='Sessions'?n.id.split('/')[1]:n.group+' · '+n.adj.size+' links')}
async function select(n){
 n=byId[n.id]??n
 search.value='';results.replaceChildren();hover=null;tip.hidden=true
 if(region===null&&(zoom>1.6||panX||panY))reset();if(!nodes.includes(n)){group='All';region=null;if(step!==null)timeline(false);layout()}
 current=n;if(!smallMotion&&pulses)ripple(n);mode='note';begin(REGIONS[n.region][0]+'  /  '+n.group+'  /  '+n.adj.size+' links')
 el(panel,'h2',n.title);el(panel,'small',(n.author||'Editor unknown')+(n.t?' · '+new Date(n.t).toLocaleDateString():''))
 let pre=el(panel,'pre','Loading…'),row=el(panel,'div','');row.className='row'
 let a=el(row,'a','Open in Obsidian');const href=vault.link(n);if(href)a.href=href;else a.remove()
 let copy=el(row,'button','Copy note',async()=>{try{await navigator.clipboard.writeText(n.title+'\n'+pre.textContent);say('Copied to clipboard')}catch{say('Clipboard unavailable')}});copy.disabled=true
 vault.settings?.(n);el(panel,'h3','Linked notes');for(let j of n.adj)item(panel,j)
 try{let body=await vault.read(n.id);pre.textContent=body.replace(/^---\r?\n[\s\S]*?\r?\n---\s*/,'');copy.disabled=false}catch{pre.textContent='Could not load note.'}
}
search.oninput=()=>{
 results.replaceChildren()
 const text=search.value.trim(),q=text.toLowerCase()
 if(!q)return
 const question=()=>{const b=el(results,'button','Ask the brain',()=>ask(text));b.className='item';el(b,'small',text)}
 if(/[\s?]/.test(text))question()
 for(const n of all.filter(n=>n.id.toLowerCase().includes(q)).sort((a,b)=>a.title.length-b.title.length).slice(0,40))item(results,n)
 if(!/[\s?]/.test(text))question()
}
document.onkeydown=e=>{
 if(cinema){
  if(e.key==='Escape'||e.key.toLowerCase()==='f')showMode()
  if(e.key===' '){e.preventDefault();if(step===null)rotating=!rotating;else play(!playing);stamp=0;draw()}
  return
 }
 if(e.key.toLowerCase()==='f'&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.target.closest('input,textarea,select,dialog')){showMode();return}
 if($('dialog[open]'))return;if(e.key==='Escape'){search.value='';results.replaceChildren();search.blur();if(region!==null)visit(region);else closePanel()}if(e.key==='/'&&document.activeElement!==search){e.preventDefault();search.focus()}if(e.key==='Enter'&&document.activeElement===search)results.querySelector('button')?.click()}
document.addEventListener('click',e=>{if(!search.parentNode.contains(e.target))results.replaceChildren()})

// Timeline: notes appear one by one in the order they were made, so quiet months don't stall it.
let step=null,playing=false
// Notes per millisecond at the chosen speed.
const pace=()=>all.length/$('#speed').value
function sortByDate(){
 // A note without a date of its own is as old as the first dated note it links to.
 for(const n of all)n.born=Math.min(n.made,...(n.day?[n]:[...n.adj]).map(j=>Date.parse(j.day)||1/0))
 for(const [i,n] of [...all].sort((a,b)=>a.born-b.born||(a.id<b.id?-1:1)).entries())n.order=i
 $('#step').max=all.length
}
function showDay(){
 const n=all.find(n=>n.order===Math.max(0,Math.ceil(step)-1))
 $('#step').value=step
 $('#day').textContent=n?new Date(n.born).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'})+' · '+Math.ceil(step)+' notes':''
}
function play(on){
 playing=on;stamp=performance.now();rotating=(on||cinema)&&!smallMotion
 if(on&&step>=all.length)step=0
 $('#play').textContent=on?'Pause':'Play'
}
function grow(dt){
 const before=Math.ceil(step);step=Math.min(all.length,step+dt*pace())
 if(step===all.length)play(false)
 if(Math.ceil(step)===before)return draw()
 layout();showDay()
}
function timeline(open){
 closePanel();step=open?0:null;play(open);$('#time').hidden=!open;$('#timeline').classList.toggle('active',open)
 region=null;group='All';layout();if(open)showDay()
}
$('#timeline').onclick=()=>timeline(step===null)
$('#play').onclick=()=>play(!playing)
$('#step').oninput=e=>{play(false);step=+e.target.value;layout();showDay()}

// What changed: recent notes light up with the name of their last editor.
let days=1
function changes(){
 if(step!==null)timeline(false)
 const list=all.filter(n=>n.t>=Date.now()-days*864e5).sort((a,b)=>b.t-a.t),shown=list.slice(0,60)
 closePanel();region=null;group='All';mode='changes';marks=new Map(shown.map(n=>[n.id,n.author]));layout()
 begin('What changed');const row=el(panel,'div','');row.className='row';row.style.marginTop='14px'
 for(const [name,d] of [['24 hours',1],['7 days',7]])el(row,'button',name,()=>{days=d;changes()}).classList.toggle('active',d===days)
 if(!list.length)el(panel,'p','Nothing changed in this time.')
 for(const [who,own] of Map.groupBy(shown,n=>n.author||'Unknown editor')){
  el(panel,'h3',who+' · '+own.length)
  for(const n of own){
   const b=el(panel,'button',n.title,()=>select(n));b.className='item'
   el(b,'small',new Date(n.t).toLocaleString('en-GB',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})+' · '+REGIONS[n.region][0])
  }
 }
 if(list.length>shown.length)el(panel,'small','And '+(list.length-shown.length)+' older ones.')
}
$('#changes').onclick=changes

// Ask: rank notes by the beginnings of words, without accents. This suits languages that add endings, such as Azerbaijani.
const plain=s=>s.normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/ı/g,'i').replace(/ə/g,'e').replace(/[^\p{L}\p{N}]+/gu,' ')
const COMMON=new Set('the and for with what who when where why how which was were are did does have has that this from about bir hansi nece necedir nedir kim kimdir niye harada haqqinda var olan ile ucun menim mene meni men'.split(' '))
let texts=null,turn=0
async function find(q){
 texts??=Object.entries(await vault.texts()).filter(([id])=>byId[id]).map(([id,raw])=>({id,raw,title:' '+plain(byId[id].title),body:' '+plain(raw)}))
 const words=plain(q).split(' ').filter(w=>w.length>2&&!COMMON.has(w)),more=words.flatMap(w=>vault.translate?.(w)??[]),starts=new Map()
 for(const w of [...words,...more])for(const [part,weight] of [[w,2],[w.slice(0,6),1],[w.slice(0,4),.3]])starts.set(' '+part,Math.max(weight,starts.get(' '+part)??0))
 const average=texts.reduce((s,t)=>s+t.body.length,0)/texts.length,score=new Map()
 for(const [part,weight] of starts){
  const counts=texts.map(t=>t.body.split(part).length-1),rare=Math.log(1+texts.length/(1+counts.filter(Boolean).length))
  texts.forEach((t,i)=>{
   const c=counts[i],named=t.title.includes(part)?1.5:0
   if(c||named)score.set(t,(score.get(t)??0)+weight*rare*(c*2.2/(c+.3+.9*t.body.length/average)+named))
  })
 }
 const rank=([t,s])=>s*(vault.weight?.(byId[t.id])??1)
 const best=[...score].sort((a,b)=>rank(b)-rank(a)).slice(0,8).map(([t])=>t)
 const hits=l=>{const p=' '+plain(l);return [...starts].reduce((s,[part,w])=>s+(p.includes(part)?w:0),0)}
 return {words:[...words,...more],starts,notes:best.map(t=>{
  // The best passage is the run of three lines that covers most of the question.
  const lines=t.raw.replace(/^---\r?\n[\s\S]*?\r?\n---\s*/,'').split('\n').filter(l=>/[\p{L}\p{N}]/u.test(l)&&l[0]!=='#')
  let top=0,most=-1
  lines.forEach((l,i)=>{const h=hits(l)*1.5+hits(lines.slice(i,i+3).join(' '));if(h>most){most=h;top=i}})
  const text=lines.slice(top,top+3).join('\n').replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g,'$1').replace(/\[([^\]]*)\]\([^)]*\)/g,'$1').replace(/[*`>#]/g,'').replace(/^[-\s|]+|[\s|]+$/gm,'').replace(/\s*\|\s*/g,' · ')
  return {id:t.id,text:text.length>330?text.slice(0,330)+'…':text}
 })}
}
async function ask(q){
 const me=++turn,mine=()=>me===turn&&mode==='ask'
 if(step!==null)timeline(false)
 search.value='';results.replaceChildren();closePanel();region=null;group='All';mode='ask';layout()
 begin('Ask the brain');el(panel,'h2',q)
 const said=el(panel,'small','Searching…')
 try{
  const {words,starts,notes}=await find(q)
  if(!mine())return
  said.textContent=(notes.length?'Best passages':'Nothing found')+' in '+texts.length.toLocaleString()+' notes for: '+(words.join(', ')||'no searchable words')+'. The search runs on this computer.'
  marks=new Map(notes.map(h=>[h.id,'']));spot=byId[notes[0]?.id]?.region??null
  for(const h of notes){
   const n=byId[h.id],b=el(panel,'button',n.title,()=>select(n)),line=el(b,'small','');b.className='item'
   // Mark the words that matched.
   for(const bit of h.text.split(/([\p{L}\p{N}]+)/u))el(line,[...starts.keys()].some(p=>p.length>4&&(' '+plain(bit)).startsWith(p))?'mark':'span',bit)
   el(b,'small',REGIONS[n.region][0])
  }
  fly(spot,1.05)
 }catch{if(mine())said.textContent='Could not read the notes.'}
}

const views={changes,agents:showCrew}
async function refresh(){
 if(busy)return
 busy=true
 try{
  const g=await vault.graph();$('#state').textContent=vault.state()
  const fingerprint=JSON.stringify(g.notes)
  if(fingerprint===last)return
  const id=current?.id;all=g.notes;byId=Object.fromEntries(all.map(n=>[n.id,n]));texts=null
  for(const n of all)n.adj=new Set()
  edges=g.edges.map(([a,b])=>{const x=byId[a],y=byId[b];x.adj.add(y);y.adj.add(x);return [x,y]})
  sortByDate()
  const names=vault.groups(all)
  if(!names.includes(group))group='All'
  $('#groups').replaceChildren()
  for(const g of ['All',...names])el($('#groups'),'button',g,()=>{group=g;region=null;closePanel();reset();layout()})
  place();layout();last=fingerprint
  if(id){if(byId[id])select(byId[id]);else closePanel()}else views[mode]?.()
 }catch{$('#state').textContent=vault.lost}finally{busy=false}
}
onresize=draw;refresh();setInterval(watch,2000)
setInterval(()=>{if(vault.live()&&!document.hidden&&!playing&&!$('dialog[open]'))refresh()},vault.every)
