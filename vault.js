// The browser grants read access only to the chosen folder.
let vaultName='',directory,handles=new Map(),records=new Map()
const vault={
 every:20000,live:()=>!!directory&&!directory.files,lost:'Reopen vault to reconnect',
 state:()=>directory?'Local · '+vaultName:'Demo · Sample notes',
 graph:()=>directory?scan():sample(),
 read:async id=>directory?(await handles.get(id).getFile()).text():sampleText(id),
 texts:async()=>Object.fromEntries(all.map(n=>[n.id,records.get(n.id)?.text??sampleText(n.id)])),
 groups:all=>[...new Set(all.map(n=>n.group))],
 member:(n,g)=>n.group===g,
 name:()=>vaultName||'Sample',
 waiting:()=>sources.size?'Connected. Nothing has happened in the last hour. Ask your agent to do something and watch it here.':'See which notes and files your agents open, while they work.',
 logs:readLogs,connect:connectAgents,
 link:n=>directory?'obsidian://open?vault='+encodeURIComponent(vaultName)+'&file='+encodeURIComponent(n.id):null,
 // Let people move a folder to another region. The choice stays in this browser.
 settings(n){
  if(!n.id.includes('/'))return
  const top=n.id.split('/')[0],label=el(panel,'label','Keep the folder “'+top+'” in the '),pick=el(label,'select','')
  REGIONS.forEach(([name],i)=>{el(pick,'option',name).value=i})
  pick.value=n.region
  pick.onchange=()=>{
   chosen[top]=+pick.value
   try{localStorage.setItem(regionKey(),JSON.stringify(chosen))}catch{say('This choice lasts until you close the tab.')}
   place();layout();select(n)
  }
 }
}
function loadRegions(){
 try{chosen=Object.fromEntries(Object.entries(JSON.parse(localStorage.getItem(regionKey()))??{}).filter(([,r])=>REGIONS[r]))}catch{chosen={}}
}
// Firefox and Safari have no folder handles. They hand over a list of files, read once.
function pickFiles(){
 return new Promise((done,fail)=>{
  const input=document.createElement('input')
  input.type='file';input.webkitdirectory=true
  input.oncancel=()=>fail(new DOMException('','AbortError'))
  input.onchange=()=>{
   const folder=name=>({kind:'directory',name,files:new Map(),async *entries(){yield* this.files}}),root=folder(input.files[0]?.webkitRelativePath.split('/')[0]??'Vault')
   for(const file of input.files){
    let dir=root;const path=file.webkitRelativePath.split('/').slice(1),name=path.pop()
    for(const part of path){if(!dir.files.has(part))dir.files.set(part,folder(part));dir=dir.files.get(part)}
    dir.files.set(name,{kind:'file',getFile:async()=>file})
   }
   done(root)
  }
  input.click()
 })
}
async function choose(){
 try{
  if(busy)return
  const dir=await(window.showDirectoryPicker?showDirectoryPicker({mode:'read'}):pickFiles())
  if(step!==null)timeline(false)
  directory=dir;vaultName=dir.name;loadRegions();records.clear();handles.clear();last='';closePanel()
  search.value='';results.replaceChildren();panel.replaceChildren()
  all=[];byId=Object.create(null);edges=[];group='All';region=null;$('#groups').replaceChildren();layout()
  $('#state').textContent='Reading '+vaultName
  await refresh()
 }catch(e){if(e.name!=='AbortError')say('Could not open this folder.')}
}
async function scan(){
 const notes=[],names=new Map(),next=new Map(),files=new Map()
 async function walk(dir,prefix=''){
  for await(const [name,handle] of dir.entries()){
   if(name.startsWith('.'))continue
   if(handle.kind==='directory'){await walk(handle,prefix+name+'/');continue}
   if(!/\.md$/i.test(name))continue
   const title=name.slice(0,-3),id=prefix+title,file=await handle.getFile(),t=file.lastModified
   let rec=records.get(id)
   if(!rec||rec.t!==t||rec.size!==file.size){
    const text=await file.text(),head=text.slice(0,600),body=text.replace(/\x60{3}[\s\S]*?\x60{3}|\x60[^\x60\n]+\x60/g,'')
    const refs=[...body.matchAll(/\[\[([^\]|#\n]+)[^\]\n]*\]\]|\]\(([^)\n]+\.md)(?:#.*?)?\)/gi)].map(m=>{
     let ref=(m[1]||m[2]).trim()
     try{ref=decodeURIComponent(ref)}catch{}
     return ref.replace(/\.md$/i,'')
    })
    // A date in the name or in the created or date property beats the file time.
    const day=(name.match(/\d{4}-\d\d-\d\d/)??head.match(/^(?:created|date): *["']?(\d{4}-\d\d-\d\d)/m))?.at(-1)??''
    rec={t,size:file.size,refs,text,day,author:head.match(/^updated_by: *(.+)$/m)?.[1]||''}
   }
   next.set(id,rec);files.set(id,handle)
   notes.push({id,title,t,made:t,day:rec.day,author:rec.author,group:prefix.split('/')[0]||'Root'})
   for(const k of new Set([id.toLowerCase(),title.toLowerCase()]))names.set(k,names.has(k)?null:id)
  }
 }
 await walk(directory)
 const seen=new Set(),edges=[]
 notes.sort((a,b)=>a.id.localeCompare(b.id))
 for(const {id} of notes)for(const ref of next.get(id).refs){
  const parts=id.split('/').slice(0,-1)
  for(let bit of ref.split('/')){if(bit==='..')parts.pop();else if(bit&&bit!=='.')parts.push(bit)}
  const to=names.get(parts.join('/').toLowerCase())||names.get(ref.toLowerCase())
  if(!to||id===to)continue
  const pair=[id,to].sort(),k=JSON.stringify(pair)
  if(!seen.has(k)){seen.add(k);edges.push(pair)}
 }
 records=next;handles=files
 return {notes,edges}
}
// Agents keep their logs in a folder of your home folder. After you choose it, the page reads the new lines and nothing else.
const AGENTS={
 'Claude Code':{folder:'.claude',async *logs(root){yield* jsonl(await inside(root,'projects'),4)}},
 'Codex':{folder:'.codex',async *logs(root){yield* jsonl(await inside(root,'sessions'),4)}},
 'Antigravity':{folder:'.gemini',async *logs(root){
  for(const name of ['antigravity','antigravity-cli'])try{
   const brain=await (await root.getDirectoryHandle(name)).getDirectoryHandle('brain')
   for await(const [id,dir] of brain.entries())try{
    const logs=await (await dir.getDirectoryHandle('.system_generated')).getDirectoryHandle('logs')
    yield [name+'/'+id,await logs.getFileHandle('transcript.jsonl')]
   }catch{}
  }catch{}
 }}
}
const inside=(root,name)=>root.getDirectoryHandle(name).catch(()=>root)
async function* jsonl(dir,deep,prefix=''){
 for await(const [name,handle] of dir.entries()){
  if(handle.kind==='file'){if(name.endsWith('.jsonl'))yield [prefix+name,handle]}
  else if(deep&&name!=='tool-results')yield* jsonl(handle,deep-1,prefix+name+'/')
 }
}
const sources=new Map(),tails=new Map()
let listed=0,round=0
async function readLogs(){
 if(sources.size&&Date.now()-listed>15e3){
  listed=Date.now();round++
  for(const [agent,root] of sources)for await(const [name,handle] of AGENTS[agent].logs(root)){
   const key=agent+'/'+name,old=tails.get(key)
   // Logs older than a day rarely come back to life, so look at them less often.
   if(old&&old.t<Date.now()-864e5&&round%10)continue
   try{tails.set(key,{agent,handle,t:(await handle.getFile()).lastModified,at:old?.at})}catch{}
  }
 }
 const out=[]
 for(const [key,log] of tails){
  if(log.t<Date.now()-36e5)continue
  try{
   const file=await log.handle.getFile();log.t=file.lastModified
   if(!(log.at<=file.size))log.at=Math.max(0,file.size-4e5)
   if(log.at===file.size)continue
   const from=Math.max(log.at,file.size-4e6),bytes=new Uint8Array(await file.slice(from).arrayBuffer()),end=bytes.lastIndexOf(10)+1
   if(!end)continue
   log.at=from+end;out.push({key,agent:log.agent,text:new TextDecoder().decode(bytes.subarray(0,end))})
  }catch{tails.delete(key)}
 }
 return out
}
async function connect(agent){
 try{
  sources.set(agent,await showDirectoryPicker({mode:'read'}));listed=0;await watch()
  if(![...tails.values()].some(l=>l.agent===agent)){sources.delete(agent);say('No '+agent+' logs in this folder.')}
 }catch(e){if(e.name!=='AbortError')say('Could not open this folder.')}
 if(mode==='agents')agents()
}
function connectAgents(){
 if(window.showDirectoryPicker){
  el(panel,'h3','Connect')
  for(const [agent,{folder}] of Object.entries(AGENTS)){
   const b=el(panel,'button',agent,()=>connect(agent));b.className='item'
   el(b,'small',sources.has(agent)?'Connected':'Choose the '+folder+' folder in your home folder')
  }
  el(panel,'p','The logs hold your chats with the agent. The page only reads them, and nothing leaves this computer.')
 }else el(panel,'p','Live view needs desktop Chrome or Edge.')
 if(!directory)el(panel,'button','Watch a demo',demo)
}
// Made-up agents that walk through the sample notes.
let demoing=false
function demo(){
 if(demoing)return
 demoing=true
 const tours={
  'Claude Code':'read Index/Home|read Design/Typography|read Design/Color studies|search|read Projects/Night sky app|edit page.tsx|edit page.css|run|read Design/Poster ideas|edit page.css|edit logo.svg|run|read Projects/Telescope build|edit Projects/Night sky app',
  'Codex':'read Programming/Shaders|read Programming/Graph algorithms|edit stars.ts|run|edit stars.ts|read Study/Nebulae|edit stars.test.ts|run|read Programming/Small tools|edit config.json|run|edit Programming/Shaders',
  'Antigravity':'web|read Study/Lunar tides|read Study/Coral reefs|web|read Music/Film scores|edit Study/Lunar tides|read Travel/Mountain huts|web|edit Travel/Packing lists|read People/Reading group'
 }
 Object.entries(tours).forEach(([agent,tour],i)=>tour.split('|').forEach((s,k,{length})=>setTimeout(()=>{
  const [kind,...file]=s.split(' ')
  if(directory)return
  feed('demo '+agent,agent,[{t:Date.now(),cwd:'/demo',kind,file:file.join(' ')||undefined}])
  if(!i&&k===length-1)demoing=false
 },300+i*700+k*1900)))
}
document.querySelector('#choose').onclick=choose
document.querySelector('#reload').onclick=()=>vault.live()?refresh():choose()

// Sample notes are made in memory and never mixed with a chosen folder.
const sampleText=id=>'A sample note about '+id.split('/').at(-1).split(' · ')[0].toLowerCase()+' in '+id.split('/')[0]+'. Open your vault to explore your own notes.'
function sample(){
 const topics={Projects:[210,'Telescope build','Garden robot','Night sky app'],Travel:[170,'Lisbon in spring','Mountain huts','Packing lists'],Music:[130,'Piano practice','Film scores','Field recordings'],Design:[170,'Typography','Color studies','Poster ideas'],Programming:[190,'Small tools','Graph algorithms','Shaders'],Recipes:[100,'Bread','Soups','Spices'],Study:[150,'Nebulae','Lunar tides','Coral reefs'],People:[20,'Reading group'],Games:[110,'Chess','Puzzles'],Index:[12,'Home']}
 const notes=[],edges=[],hubs=[],now=Date.now()
 let seed=7
 const chance=()=>(seed=seed*48271%2147483647)/2147483647
 function add(group,title,when){
  const made=Math.round(when),n={id:group+'/'+title,title,group,author:['Ada','Lin','Sam'][Math.floor(chance()*3)],t:made,made,day:''}
  notes.push(n);return n
 }
 for(const [group,[size,...names]] of Object.entries(topics)){
  const own=names.map((title,i)=>add(group,title,now-864e5*(300-60*i-40*chance())))
  hubs.push(...own)
  let before=null
  for(let i=0;i<size-names.length;i++){
   const hub=own[Math.floor(chance()**1.4*own.length)]
   const n=add(group,hub.title+' · '+String(i+1).padStart(3,'0'),Math.min(now-6e4,hub.t+chance()**.6*(now-hub.t)))
   edges.push([n.id,hub.id])
   if(before&&chance()<.35)edges.push([n.id,before.id])
   if(chance()<.22)edges.push([n.id,hubs[Math.floor(chance()*hubs.length)].id])
   before=n
  }
 }
 for(const h of hubs)if(h.id!=='Index/Home')edges.push([h.id,'Index/Home'])
 const seen=new Set()
 return {notes,edges:edges.filter(([a,b])=>a!==b&&!seen.has(a+'|'+b)&&seen.add(a+'|'+b))}
}
