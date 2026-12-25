'use strict'
const $=s=>document.querySelector(s),canvas=$('canvas'),ctx=canvas.getContext('2d'),panel=$('#panel'),tip=$('#tip'),search=$('#search'),results=$('#results')
const {sin,cos,sqrt,PI}=Math
let all=[],nodes=[],links=[],edges=[],byId={},group='All',current=null,hover=null,yaw=-.09,pitch=.045,zoom=1,last='',down,frame,timer,mode='',busy=false
function say(t){$('#notice').textContent=t;clearTimeout(timer);timer=setTimeout(()=>$('#notice').textContent='',4500)}
function el(parent,tag,text,fn){let b=document.createElement(tag);b.textContent=text;parent.append(b);if(fn)b.onclick=fn;return b}
let panX=0,panY=0;function reset(){panX=panY=0;yaw=-.09;pitch=.045;zoom=1;draw()}
$('#surface').onclick=()=>{
 surface.opacity=surface.opacity===1?.35:surface.opacity===.35?0:1
 $('#surface').textContent=surface.opacity===1?'Anatomy':surface.opacity?'Translucent':'Network'
 draw()
}
function layout(){
 nodes=all.filter(n=>group==='All'||(n.group===group))
 let set=new Set(nodes)
 links=edges.filter(([a,b])=>set.has(a)&&set.has(b))
 $('#stats').textContent=nodes.length+' notes  ·  '+links.length.toLocaleString()+' links'
 for(let b of $('#groups').children)b.classList.toggle('active',b.textContent===group)
 const used=new Set()
 for(let n of all){
  let hash=2166136261
  for(let ch of n.id)hash=Math.imul(hash^ch.codePointAt(0),16777619)
  let i=(hash>>>0)%surface.points.length
  if(used.size===surface.points.length)used.clear()
  while(used.has(i))i=(i+1)%surface.points.length
  used.add(i);Object.assign(n,surface.points[i])
 }
 hover=null;tip.hidden=true;draw()
}
function draw(){if(!frame)frame=requestAnimationFrame(render)}
function render(){
 frame=0
 const w=innerWidth,h=innerHeight,D=Math.min(devicePixelRatio,2),width=w-(panel.hidden||w<750?0:365)
 if(canvas.width!==Math.round(w*D)||canvas.height!==Math.round(h*D)){canvas.width=Math.round(w*D);canvas.height=Math.round(h*D);canvas.style.width=w+'px';canvas.style.height=h+'px'}
 ctx.setTransform(D,0,0,D,0,0);ctx.clearRect(0,0,w,h)
 let focus=hover||current,scale=Math.min(width*.318,(h-165)*.357)*zoom
 surface.paint(w,h,width/2+panX,h/2+32+panY,scale)
 for(let n of nodes){
 let x=n.x*cos(yaw)+n.z*sin(yaw),z=n.z*cos(yaw)-n.x*sin(yaw),y=n.y*cos(pitch)-z*sin(pitch)
 n.depth=n.y*sin(pitch)+z*cos(pitch)
 let f=5/(5-n.depth)
 n.X=width/2+panX+x*scale*f;n.Y=h/2+32+panY+y*scale*f
 n.near=surface.visible(n)
 n.r=(1.25+Math.min(3.2,sqrt(n.adj.size)*.52))*f*Math.min(1.7,sqrt(zoom))
 }
 ctx.lineWidth=.85
 for(let j=0;j<3;j++){
 ctx.beginPath()
 for(let [a,b] of links){
  if((focus&&(a===focus||b===focus)?2:a.near&&b.near?1:0)!==j)continue
  ctx.moveTo(a.X,a.Y);ctx.lineTo(b.X,b.Y)
 }
 ctx.strokeStyle=j===2?'#e7dfff':focus?'#c5baff0a':j===1?'#c3b7ff77':surface.opacity===1?'#b8a8ff11':'#b8a8ff42'
 ctx.stroke()
 }
 const sorted=[...nodes].sort((a,b)=>a.depth-b.depth)
 for(let n of sorted){
 let on=n===focus,lit=on||focus?.adj.has(n)
 ctx.globalAlpha=lit?1:focus?.14:n.near?1:surface.opacity===1?.17:.55
 if(lit||n.near&&n.r>2.5){
  ctx.fillStyle='#d9cfff33';ctx.beginPath();ctx.arc(n.X,n.Y,n.r*2.4,0,PI*2);ctx.fill()
 }
 ctx.beginPath();ctx.arc(n.X,n.Y,on?n.r+3:n.r,0,PI*2);ctx.fillStyle=lit||n.near?'#fffaff':'#c2b3ff';ctx.fill()
 if(on){ctx.beginPath();ctx.arc(n.X,n.Y,n.r+8,0,PI*2);ctx.strokeStyle='#d1c8ff';ctx.stroke()}
 }
 ctx.globalAlpha=1;ctx.font='500 13px Segoe UI'
 let used=[]
 for(let n of (focus?[focus,...focus.adj].filter(n=>nodes.includes(n)):[...nodes].sort((a,b)=>score(b)-score(a)))){
 if(used.length>=(focus?9:5))break
 if(!focus&&(!n.near||!n.adj.size))continue
 let label=n.title.length>28?n.title.slice(0,26)+'…':n.title,x=n.X+n.r+9,y=n.Y,l=ctx.measureText(label).width
 if(x<5||x+l>width-12||y<122||y>h-70||used.some(([u,v,t])=>Math.abs(y-v)<28&&x<u+t+16&&u<x+l+16))continue
 used.push([x,y,l]);ctx.fillStyle='#09090ded';ctx.beginPath();ctx.roundRect(x-5,y-11,l+10,23,6);ctx.fill();ctx.fillStyle='#efedf8';ctx.fillText(label,x,y+5)
 }
}
function score(n){return (n.id==='Home'?1000:0)+n.adj.size}
function hit(e){let best=6,target=null;for(let n of nodes){let d=Math.hypot(e.clientX-n.X,e.clientY-n.Y)-n.r+(n.near?0:4);if(d<best){target=n;best=d}}return target}
canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);down=[e.clientX,e.clientY,yaw,pitch,e.shiftKey,panX,panY];hover=null;tip.hidden=true}
canvas.onpointermove=e=>{
 if(down?.[4]){panX=down[5]+e.clientX-down[0];panY=down[6]+e.clientY-down[1]}else if(down){yaw=down[2]+(e.clientX-down[0])*.009;pitch=down[3]+(e.clientY-down[1])*.009}
 else {hover=hit(e);tip.hidden=!hover;canvas.style.cursor=hover?'pointer':'grab';if(hover){tip.textContent=hover.title;tip.style.left=Math.min(innerWidth-290,e.clientX+16)+'px';tip.style.top=e.clientY+15+'px'}}
 draw()
}
canvas.onpointerleave=()=>{hover=null;tip.hidden=true;draw()}
canvas.onpointercancel=()=>down=null
canvas.onpointerup=e=>{if(down&&Math.hypot(e.clientX-down[0],e.clientY-down[1])<5){let n=hit(e);if(n)select(n);else closePanel()}down=null;draw()}
function magnify(f){zoom=Math.max(.35,Math.min(5,zoom*f));draw()}
canvas.onwheel=e=>magnify(Math.exp(-e.deltaY*.001))
$('#minus').onclick=()=>magnify(.8);$('#plus').onclick=()=>magnify(1.25);$('#reset').onclick=reset
function closePanel(){panel.hidden=true;current=null;mode='';draw()}
function begin(title){panel.hidden=false;panel.replaceChildren();let row=el(panel,'div','');row.className='row';el(row,'small',title);el(row,'button','Close',closePanel).className='push';draw()}
function item(parent,n){let b=el(parent,'button',n.title,()=>select(n));b.className='item';el(b,'small',n.group==='Sessions'?n.id.split('/')[1]:n.group+' · '+n.adj.size+' links')}
async function select(n){
 search.value='';results.replaceChildren();hover=null;tip.hidden=true
 if(zoom>1.6||panX||panY)reset();if(!nodes.includes(n)){group='All';layout()}
 current=n;mode='note';begin(n.group+'  /  '+n.adj.size+' links')
 el(panel,'h2',n.title);el(panel,'small',(n.author||'Editor unknown')+' · '+new Date(n.t).toLocaleDateString())
 let pre=el(panel,'pre','Loading…'),row=el(panel,'div','');row.className='row'
 let a=el(row,'a','Open in Obsidian');a.href='obsidian://open?vault='+encodeURIComponent(vaultName)+'&file='+encodeURIComponent(n.id)
 let copy=el(row,'button','Copy note',async()=>{try{await navigator.clipboard.writeText(n.title+'\n'+pre.textContent);say('Copied to clipboard')}catch{say('Clipboard unavailable')}});copy.disabled=true
 el(panel,'h3','Linked notes');for(let j of n.adj)item(panel,j)
 try{let body=await api('read',{id:n.id});pre.textContent=body.replace(/^---\r?\n[\s\S]*?\r?\n---\s*/,'');copy.disabled=false}catch{pre.textContent='Could not load note.'}
}
search.oninput=()=>{results.replaceChildren();let q=search.value.trim().toLowerCase();if(q){for(let n of all.filter(n=>n.id.toLowerCase().includes(q)).sort((a,b)=>a.title.length-b.title.length).slice(0,40))item(results,n);if(!results.children.length)el(results,'small','No matching notes')}}
document.onkeydown=e=>{if(e.key==='Escape'){search.value='';results.replaceChildren();search.blur();closePanel()}if(e.key==='/'&&document.activeElement!==search){e.preventDefault();search.focus()}if(e.key==='Enter'&&document.activeElement===search)results.querySelector('button')?.click()}
document.addEventListener('click',e=>{if(!search.parentNode.contains(e.target))results.replaceChildren()})
async function refresh(){
 if(busy)return
 busy=true
 try{
 const g=await api('graph');$('#state').textContent='Local · '+vaultName
 let fingerprint=JSON.stringify(g.notes)
 if(fingerprint===last)return
 let id=current?.id;all=g.notes;byId=Object.fromEntries(all.map(n=>[n.id,n]))
 for(let n of all)n.adj=new Set()
 edges=g.edges.map(([a,b])=>{let x=byId[a],y=byId[b];x.adj.add(y);y.adj.add(x);return [x,y]})
 $('#groups').replaceChildren()
 const groups=[...new Set(all.map(n=>n.group))]
 if(!groups.includes(group))group='All'
 for(let g of ['All',...groups])el($('#groups'),'button',g,()=>{group=g;closePanel();reset();layout()})
 layout();if(id){if(byId[id])select(byId[id]);else closePanel()}
 last=fingerprint
 }catch{$('#state').textContent='Reopen vault to reconnect'}finally{busy=false}
}
onresize=draw;draw()
setInterval(()=>{if(directory&&!document.hidden)refresh()},20000)
