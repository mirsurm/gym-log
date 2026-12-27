// Saves everything on this device, in IndexedDB. Documents live at paths such as
// exercises/ID, exercises/ID/logs/DATE, body/MONDAY and settings/sections.
{
const NAME='gym-log',STORE='docs',mem=new Map(),listeners=new Set();
let conn=null;
const connect=()=>new Promise((ok,no)=>{const q=indexedDB.open(NAME,1);
  q.onupgradeneeded=()=>q.result.createObjectStore(STORE);
  q.onsuccess=()=>{conn=q.result;conn.onclose=()=>{conn=null};conn.onversionchange=()=>{conn.close();conn=null};ok(conn)};q.onerror=()=>no(q.error)});
const attempt=(mode,work)=>new Promise((ok,no)=>{const tx=conn.transaction(STORE,mode),out=work(tx.objectStore(STORE));
  tx.oncomplete=()=>ok(out);tx.onerror=tx.onabort=()=>no(tx.error)});
// iPhones can drop the connection while the app is in the background, so a failed step reconnects and tries once more.
async function run(mode,work){try{if(!conn)await connect();return await attempt(mode,work)}catch{conn=null;await connect();return attempt(mode,work)}}
const changed=path=>{for(const l of [...listeners])if(l.wants(path))l.tell()};
const copy=x=>x===undefined?undefined:JSON.parse(JSON.stringify(x));
const snap=path=>({id:path.split('/').pop(),exists:mem.has(path),data:()=>copy(mem.get(path)),metadata:{fromCache:false,hasPendingWrites:false}});
const listen=(wants,make,next)=>{const l={wants,tell:()=>next(make())};listeners.add(l);queueMicrotask(()=>listeners.has(l)&&l.tell());return()=>listeners.delete(l)};
const doc=path=>({id:path.split('/').pop(),path,
  async set(data){const d=copy(data);await run('readwrite',s=>{s.put(d,path)});mem.set(path,d);changed(path)},
  async delete(){await run('readwrite',s=>{s.delete(path)});mem.delete(path);changed(path)},
  onSnapshot:next=>listen(p=>p===path,()=>snap(path),next)});
const collection=(path,order,max)=>{const inside=p=>p.startsWith(path+'/')&&!p.slice(path.length+1).includes('/');return {
  doc:id=>doc(path+'/'+(id||crypto.randomUUID())),orderBy:(field,dir)=>collection(path,[field,dir],max),limit:n=>collection(path,order,n),
  onSnapshot:next=>listen(inside,()=>{let docs=[...mem.keys()].filter(inside).sort().map(snap);
    if(order){const [f,dir]=order,val=new Map(docs.map(d=>[d,mem.get(path+'/'+d.id)[f]]));docs.sort((a,b)=>(val.get(a)-val.get(b))*(dir==='desc'?-1:1))}
    if(max)docs=docs.slice(0,max);return {docs,size:docs.length,empty:!docs.length,metadata:{fromCache:false,hasPendingWrites:false}}},next)}};
window.openStore=async()=>{
  await run('readonly',s=>{const k=s.getAllKeys(),v=s.getAll();v.onsuccess=()=>{mem.clear();k.result.forEach((p,i)=>mem.set(p,v.result[i]))}});
  navigator.storage?.persist?.().catch(()=>{});
  return {doc,collection,dump:()=>copy(Object.fromEntries(mem)),
    // All or nothing: one transaction clears the old data and writes the new.
    replaceAll:docs=>run('readwrite',s=>{s.clear();for(const p in docs)s.put(docs[p],p)})}};
}
