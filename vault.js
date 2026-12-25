// The browser grants read access only to the chosen folder.
let vaultName='',directory,handles=new Map(),records=new Map()
async function choose(){
 if(!window.showDirectoryPicker)return say('Open this file with desktop Chrome or Edge.')
 try{
  const dir=await showDirectoryPicker({mode:'read'})
  directory=dir;vaultName=dir.name;records.clear();last='';closePanel()
  $('#state').textContent='Reading '+vaultName
  await refresh()
 }catch(e){if(e.name!=='AbortError')say('Could not open this folder.')}
}
async function api(part,{id}={}){
 if(part==='read')return (await handles.get(id).getFile()).text()
 if(!directory)return {notes:[],edges:[]}
 const notes=[],names=new Map(),next=new Map(),files=new Map()
 async function walk(dir,prefix=''){
  for await(const [name,handle] of dir.entries()){
   if(name.startsWith('.'))continue
   if(handle.kind==='directory'){await walk(handle,prefix+name+'/');continue}
   if(!/\.md$/i.test(name))continue
   const title=name.slice(0,-3),id=prefix+title,file=await handle.getFile(),t=file.lastModified
   let rec=records.get(id)
   if(!rec||rec.t!==t||rec.size!==file.size){
    let body=(await file.text()).replace(/\x60{3}[\s\S]*?\x60{3}|\x60[^\x60\n]+\x60/g,'')
    const refs=[...body.matchAll(/\[\[([^\]|#\n]+)[^\]\n]*\]\]|\]\(([^)\n]+\.md)(?:#.*?)?\)/gi)].map(m=>{
     let ref=(m[1]||m[2]).trim()
     try{ref=decodeURIComponent(ref)}catch{}
     return ref.replace(/\.md$/i,'')
    })
    rec={t,size:file.size,refs,author:body.slice(0,600).match(/^updated_by: *(.+)$/m)?.[1]||''}
   }
   next.set(id,rec);files.set(id,handle)
   notes.push({id,title,t,author:rec.author,group:prefix.split('/')[0]||'Root'})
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
document.querySelector('#choose').onclick=choose
document.querySelector('#reload').onclick=()=>directory?refresh():choose()
