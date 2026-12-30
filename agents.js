// Agents: Claude Code, Codex and Antigravity write a log of their own work. This file reads the new lines and
// shows each agent walking through the notes and files it opens. It only reads, and it never changes an agent.

// One line of a log becomes the steps in it: what the agent did, and to which file.
const FILE=/\.(md|txt|[mc]?[jt]sx?|py|rs|go|java|kt|swift|c|h|cpp|cs|rb|php|sh|ps1|sql|s?css|html|vue|svelte|json|ya?ml|toml|csv|svg|png|jpe?g|webp|gif|mp4|mp3|wav|pdf|docx|pptx|xlsx|ipynb)$/i
const KINDS=[['web',/web|fetch|url|browser/i],['edit',/write|edit|patch|replace_file/i],['read',/read|view/i],['run',/bash|shell|exec|command/i],['search',/grep|glob|search|find/i]]
// shortcut: paths built from shell variables stay partial, resolve them if people miss files in long commands
const inCommand=s=>[...new Set((s.match(/"[^"\n]+"|'[^'\n]+'|[^\s"'|;<>()=,`]+/g)??[]).map(p=>p.replace(/^["']|["']$/g,'')).filter(p=>FILE.test(p)&&!/[*?\n]|^https?:/.test(p)))].slice(0,6)
function stepsOf(tool,input,t,cwd){
 const kind=KINDS.find(([,test])=>test.test(tool))?.[0]
 if(!kind)return []
 const one=file=>({t,cwd,kind,file})
 if(typeof input==='string')return [...input.matchAll(/^\*\*\* (?:Add|Update|Delete) File: (.+)$/gm)].map(m=>one(m[1].trim()))
 input??={}
 const command=input.command??input.cmd??input.CommandLine
 if(command){const files=inCommand([command].flat().at(-1));return files.length?files.map(one):[one()]}
 const file=['file_path','notebook_path','Path','path','AbsolutePath','TargetFile'].map(k=>input[k]).find(v=>typeof v==='string')??(byId[input.id]&&input.id)
 if(/read|edit/.test(kind)&&!file)return []
 return [one(kind==='web'||kind==='search'?undefined:file)]
}
function readLine(line){
 if(!/"tool_use"|"item_completed"|_call"|"tool_calls"/.test(line))return []
 let d;try{d=JSON.parse(line)}catch{return []}
 const t=Date.parse(d.timestamp??d.created_at)||Date.now(),p=d.payload
 if(Array.isArray(d.message?.content))return d.message.content.filter(b=>b.type==='tool_use').flatMap(b=>stepsOf(b.name,b.input,t,d.cwd))
 if(Array.isArray(d.tool_calls))return d.tool_calls.flatMap(c=>{
  const args={}
  for(const [k,v] of Object.entries(c.args??{}))try{args[k]=JSON.parse(v)}catch{args[k]=v}
  return stepsOf(c.name==='call_mcp_tool'?args.ToolName??'':c.name,c.name==='call_mcp_tool'?args.Arguments:args,t)
 })
 if(p?.type==='item_completed'){
  const i=p.item??{},cwd=i.cwd
  if(i.type==='FileChange')return Object.keys(i.changes??{}).map(file=>({t,cwd,kind:'edit',file}))
  if(i.type==='ImageView')return [{t,cwd,kind:'read',file:i.path}]
  if(i.type==='McpToolCall')return stepsOf(i.tool??'',i.arguments,t,cwd)
  if(i.type==='CommandExecution'){
   const read=(i.parsed_cmd??[]).filter(c=>c.type==='read'&&c.path)
   return read.length?read.map(c=>({t,cwd,kind:'read',file:c.path})):stepsOf('shell',{command:i.command},t,cwd)
  }
 }
 if(p?.type==='custom_tool_call'&&p.name==='apply_patch')return stepsOf('patch',String(p.input),t)
 return []
}

// A file outside the vault has no note, so it stands for a while in the region for that kind of work.
const files=new Map()
const HOMES=[[3,/\.(s?css|svg|png|jpe?g|webp|gif|mp4|html)$/i],[2,/\.(mp3|wav)$/i],[6,/\.(md|txt|pdf|docx|pptx|csv|xlsx)$/i],[8,/\.(json|ya?ml|toml)$/i],[4,/./]]
function placeOf({file,cwd=''}){
 if(!file)return null
 const clean=s=>{s=s.replace(/^file:\/+(?=[a-z]:)/i,'').replace(/^file:\/\//,'');try{s=decodeURIComponent(s)}catch{}return s.replace(/\\/g,'/')}
 let path=clean(file)
 if(byId[path])return path
 if(!/^([a-z]:)?\/|^[~$]/i.test(path))path=clean(cwd)+'/'+path.replace(/^\.\//,'')
 const root='/'+vault.name().toLowerCase()+'/',at=path.toLowerCase().lastIndexOf(root)
 if(at>=0&&/\.md$/i.test(path)){
  const id=path.slice(at+root.length,-3).toLowerCase(),n=all.find(n=>n.id.toLowerCase()===id)
  if(n)return n.id
 }
 const key='file:'+path,title=path.split('/').at(-1)
 if(!title)return null
 if(!files.has(key)){
  const region=HOMES.find(([,test])=>test.test(title))[0],spots=surface.pool(region,64)
  let h=7;for(const c of path)h=(h*31+c.codePointAt(0))%99991
  files.set(key,{...spots[h%spots.length],id:key,title,region,r:3})
  if(files.size>200)files.delete(files.keys().next().value)
 }
 return key
}
const spotAt=id=>byId[id]??files.get(id)

// Each log is one walker. New steps wait in a queue, so a burst of work is still easy to follow.
const crew=new Map(),IDLE=9e4,GONE=36e5
const DOING={read:'reading ',edit:'editing ',run:'running '},STILL={run:'running a command',search:'searching',web:'on the web'}
const DONE={read:'Read',edit:'Edited',run:'Command',search:'Search',web:'Web'}
function feed(key,agent,steps){
 let w=crew.get(key)
 // A log that is read twice must not repeat its steps.
 const since=w?.last??0;steps=steps.filter(s=>s.t>since)
 if(!steps.length)return
 if(!w)crew.set(key,w={agent,project:'',steps:[],queue:[],hops:[],at:null,to:null,start:0,time:0,last:0,kind:'read'})
 for(const s of steps){
  const id=placeOf(s),old=w.steps.at(-1)
  if(s.cwd)w.project=s.cwd.replace(/[\\/]+$/,'').split(/[\\/]/).at(-1)
  w.last=Math.max(w.last,s.t)
  if(old&&old.id===id&&old.kind===s.kind&&s.t-old.t<3000)continue
  const next={id,kind:s.kind,t:s.t};w.steps.push(next)
  if(w.steps.length>60)w.steps.shift()
  if(Date.now()-s.t>2e4)arrive(w,next,0);else w.queue.push(next)
 }
 if(w.queue.length>40)for(const s of w.queue.splice(0,w.queue.length-40))arrive(w,s,0)
 showCrew();draw()
}
function arrive(w,s,now){
 w.kind=s.kind;w.still=!s.id
 if(s.id&&s.id!==w.at){w.hops.push({from:w.at,to:s.id,kind:s.kind,now});w.at=s.id}
 else if(s.id)w.hops.push({from:null,to:s.id,kind:s.kind,now})
 if(w.hops.length>9)w.hops.shift()
}
const working=w=>Date.now()-w.last<IDLE
const present=()=>step===null?[...crew.values()].filter(w=>(w.at||w.queue.length)&&Date.now()-w.last<9e5):[]
const walking=()=>present().some(w=>working(w)||w.queue.length)
// Everything the walkers touch needs a place on screen, also when a filter hides the note.
const touring=()=>present().flatMap(w=>[w.at,w.to?.id,...w.queue.map(s=>s.id),...w.hops.flatMap(h=>[h.from,h.to])].map(spotAt).filter(Boolean))
const bend=(a,b)=>[(a.X+b.X)/2-(b.Y-a.Y)*.16,(a.Y+b.Y)/2+(b.X-a.X)*.16]
const along=(a,b,s)=>{const [x,y]=bend(a,b),v=1-s;return [v*v*a.X+2*s*v*x+s*s*b.X,v*v*a.Y+2*s*v*y+s*s*b.Y]}
function walk(now){
 const list=present();if(!list.length)return
 const tags=[],used=[]
 fx.save();fx.lineCap='round'
 for(const w of list){
  if(w.to&&now-w.start>=w.time){arrive(w,w.to,now);w.to=null}
  while(!w.to&&w.queue.length){
   const next=w.queue.shift()
   if(!next.id||next.id===w.at||!w.at||smallMotion){arrive(w,next,now);continue}
   w.to=next;w.start=now;w.time=Math.max(260,1150/(1+w.queue.length*.35))
  }
  const on=working(w)?1:.4,here=spotAt(w.at)
  if(!here||here.X===undefined)continue
  w.hops.forEach((h,i)=>{
   const a=spotAt(h.from),b=spotAt(h.to),k=(i+1)/w.hops.length
   if(b?.X===undefined)return
   if(a&&a.X!==undefined){
    fx.globalAlpha=on*k*.75;fx.strokeStyle='#cfc4ff';fx.lineWidth=.8+1.8*k
    fx.beginPath();fx.moveTo(a.X,a.Y);fx.quadraticCurveTo(...bend(a,b),b.X,b.Y);fx.stroke()
   }
   fx.globalAlpha=on*(.35+.65*k);fx.fillStyle='#fff'
   fx.beginPath();fx.arc(b.X,b.Y,h.kind==='edit'?5:3,0,2*PI);fx.fill()
   if(h.kind==='edit'){fx.strokeStyle='#cec7ff';fx.lineWidth=1.6;fx.beginPath();fx.arc(b.X,b.Y,9,0,2*PI);fx.stroke()}
   const u=(now-h.now)/1100
   if(h.now&&u<1){fx.globalAlpha=(1-u)**2;glowOn(fx,b.X,b.Y,h.kind==='edit'?70:42);fx.strokeStyle='#ede5ff';fx.lineWidth=1.5;fx.beginPath();fx.arc(b.X,b.Y,6+u*(h.kind==='edit'?52:30),0,2*PI);fx.stroke()}
  })
  let x=here.X,y=here.Y,goal=here,kind=w.kind,still=w.still
  const to=spotAt(w.to?.id)
  if(to&&to.X!==undefined){
   const u=Math.min(1,(now-w.start)/w.time),s=u*u*(3-2*u)
   for(let k=7;k>=0;k--){const [tx,ty]=along(here,to,Math.max(0,s-k*.028));fx.globalAlpha=.9/(1+k*.8);glowOn(fx,tx,ty,20-k*1.6)}
   ;[x,y]=along(here,to,s);goal=to;kind=w.to.kind;still=false
  }
  fx.globalAlpha=on;glowOn(fx,x,y,working(w)?25+4*sin(now*.004):18);fx.fillStyle='#fff';fx.beginPath();fx.arc(x,y,5.5,0,2*PI);fx.fill()
  tags.push([x,y,on,w.agent,goal,kind,still,working(w)])
 }
 // Name tags come last, on top of every trail. A tag moves up until it covers no other tag.
 for(const [x,y,on,name,goal,kind,still,busy] of tags){
  const title=goal.title.length>26?goal.title.slice(0,24)+'…':goal.title
  const doing=!busy?'was at '+title:still?STILL[kind]:DOING[kind]+title
  fx.font='600 13px Segoe UI';const nw=fx.measureText(name).width;fx.font='500 13px Segoe UI';const dw=fx.measureText(doing).width,width=nw+dw+34
  const tx=Math.max(left()+8,Math.min(innerWidth-(right()&&right()+24)-width-8,x-width/2));let ty=y-46
  while(used.some(([a,b,c])=>Math.abs(b-ty)<30&&a<tx+width+6&&tx<a+c+6))ty-=31
  used.push([tx,ty,width])
  fx.globalAlpha=on;fx.fillStyle='#0b0b10f2';fx.beginPath();fx.roundRect(tx,ty,width,27,13.5);fx.fill()
  fx.fillStyle='#cec7ff';fx.beginPath();fx.roundRect(tx,ty,nw+20,27,13.5);fx.fill()
  fx.fillStyle='#140f29';fx.font='600 13px Segoe UI';fx.fillText(name,tx+10,ty+18)
  fx.fillStyle='#f1effa';fx.font='500 13px Segoe UI';fx.fillText(doing,tx+nw+26,ty+18)
 }
 fx.restore()
}
const glowOn=(g,x,y,r)=>g.drawImage(halo,x-r,y-r,r*2,r*2)

// The panel lists the agents of the last hour and their steps.
function agents(){
 if(step!==null)timeline(false)
 closePanel();region=null;group='All';mode='agents';marks=new Map();layout()
 begin('Live');el(panel,'h2','Agents in your brain');el(panel,'div','').id='crew';vault.connect?.();showCrew()
}
function showCrew(){
 const list=[...crew.values()].filter(w=>Date.now()-w.last<GONE).sort((a,b)=>b.last-a.last),busy=list.filter(working).length
 $('#agents').textContent='Agents'+(busy?' · '+busy:'');$('#agents').classList.toggle('active',!!busy)
 if(mode!=='agents')return
 marks=new Map(list.flatMap(w=>w.steps.slice(-9)).filter(s=>byId[s.id]).map(s=>[s.id,'']))
 const box=$('#crew'),sign=JSON.stringify([all.length,vault.waiting(),list.map(w=>[w.project,working(w),Math.round((Date.now()-w.last)/6e4),w.steps.slice(-7)])])
 if(box.dataset.sign===sign)return
 box.dataset.sign=sign;box.replaceChildren()
 if(!list.length)el(box,'p',vault.waiting())
 for(const w of list.slice(0,6)){
  const mins=Math.round((Date.now()-w.last)/6e4),head=el(box,'h3',w.agent+(w.project?' · '+w.project:''))
  el(head,'small',working(w)?'working now':mins+' min ago')
  for(const s of w.steps.slice(-7).reverse()){
   const n=spotAt(s.id),b=el(box,'button',n?.title??DONE[s.kind],()=>byId[s.id]&&select(byId[s.id]));b.className='item';b.disabled=!byId[s.id]
   el(b,'small',(n?DONE[s.kind]+' · '+REGIONS[n.region][0]+' · ':'')+new Date(s.t).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'}))
  }
 }
 draw()
}
document.querySelector('#agents').onclick=()=>mode==='agents'?closePanel():agents()

// Ask for new log lines every two seconds while the page is visible.
let looking=false
async function watch(){
 if(looking||document.hidden||!all.length)return
 looking=true
 try{for(const {key,agent,text} of await vault.logs())feed(key,agent,text.split('\n').flatMap(readLine))}
 catch{}finally{looking=false}
 showCrew()
}
