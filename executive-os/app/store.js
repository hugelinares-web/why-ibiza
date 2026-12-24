// Acceso a la base privada. Los datos importados y las correcciones del dueño viven separados: sincronizar nunca pisa una corrección.
import {COLLS,effective,oKey,isoLocal,arr} from './core.js';
export const S={db:null,raw:Object.fromEntries(COLLS.map(c=>[c,[]])),over:{},meta:{},log:[],eff:effective({},{}),ready:false,error:null,since:null};
const subs=new Set(); let tm=0;
export const onChange=f=>subs.add(f);
export const compute=()=>{S.eff=effective(S.raw,S.over)};
const bump=()=>{clearTimeout(tm);tm=setTimeout(()=>{compute();subs.forEach(f=>f())},50)};
const plain=o=>JSON.parse(JSON.stringify(o??null));
const docs=s=>s.docs.map(d=>({...plain(d.data()),id:d.id}));
// La carga masiva llega en paquetes (packs/{colección}-{n} = {coll,docs:{id:registro}}). Un registro suelto con el mismo id manda sobre el del paquete.
const loose=Object.fromEntries(COLLS.map(c=>[c,[]])); let packs=[];
const compose=()=>{ for(const c of COLLS){ const m=new Map(); for(const p of packs) if(p.coll===c) for(const [id,d] of Object.entries(p.docs||{})) m.set(id,{...d,id}); for(const d of loose[c]) m.set(d.id,d); S.raw[c]=[...m.values()]; } bump(); };
const body=({id,...d})=>d;
const setPack=p=>{const {id,...d}=p;return Object.keys(d.docs).length?S.db.doc('packs/'+id).set(d):S.db.doc('packs/'+id).delete()};
export const put=(coll,id,d)=>run(async()=>{ await S.db.doc(`${coll}/${id}`).set(plain(body({...d,id}))); });
const drop=(coll,id)=>run(async()=>{ if(loose[coll].some(d=>d.id===id)) await S.db.doc(`${coll}/${id}`).delete(); for(const p of packs) if(p.coll===coll&&p.docs?.[id]){ const n=plain(p); delete n.docs[id]; await setPack(n); packs=packs.map(x=>x===p?n:x); } });
export async function boot({visit:track=true}={}){
  try{S.db=await globalThis.claude?.use?.('db')}catch{S.db=null}
  if(!S.db){S.error='No hay conexión con tus datos.';bump();return}
  const need=new Set([...COLLS,'overrides','meta','packs']);
  const timer=setTimeout(()=>{if(need.size){S.error='Los datos tardan más de lo normal. La página sigue intentándolo.';bump()}},10000);
  const got=(c,snap)=>{ if(snap.metadata.fromCache&&!snap.docs.length) return; need.delete(c); if(!need.size){S.ready=true;S.error=null;clearTimeout(timer);if(track)visit()} bump(); };
  const err=e=>{S.error='No se pueden leer los datos ('+e.code+').';bump()};
  for(const c of COLLS) S.db.collection(c).onSnapshot(s=>{loose[c]=docs(s);compose();got(c,s)},err);
  S.db.collection('packs').onSnapshot(s=>{packs=docs(s);compose();got('packs',s)},err);
  S.db.collection('overrides').onSnapshot(s=>{S.over=Object.fromEntries(docs(s).map(d=>[d.id,d]));got('overrides',s)},err);
  S.db.collection('meta').onSnapshot(s=>{S.meta=Object.fromEntries(docs(s).map(d=>[d.id,d]));got('meta',s)},err);
  S.db.collection('log').orderBy('day','desc').limit(30).onSnapshot(s=>{S.log=docs(s);bump()},()=>{});
}
let visited=false;
async function visit(){ // «qué ha cambiado desde la última vez»: una visita nueva empieza tras 30 min
  if(visited) return; visited=true;
  const v=S.meta.seen||{}, now=new Date().toISOString();
  S.since=v.at&&Date.now()-new Date(v.at)>18e5?v.at:v.prev||null;
  try{await S.db.doc('meta/seen').set({at:now,prev:S.since});}catch{}
  // Copia diaria de lo irreemplazable: tus correcciones
  const o=plain(S.over); if(Object.keys(o).length){ const body={day:isoLocal(),overrides:o}; if(JSON.stringify(body).length<24e4&&S.meta.backup?.day!==body.day) try{await S.db.doc('backups/correcciones-'+body.day).set(body);await S.db.doc('meta/backup').set({day:body.day,n:Object.keys(o).length})}catch{} }
}
/* escritura en serie */
let chain=Promise.resolve(); function run(f){const p=chain.then(f);chain=p.catch(()=>{});return p}
export const audit=entries=>run(async()=>{
  const day=isoLocal(), ref=S.db.doc('log/'+day), snap=await ref.get();
  const old=snap.exists?arr(plain(snap.data()).entries):[];
  const add=entries.map(e=>({t:new Date().toISOString(),by:'hugo',...e}));
  await ref.set({day,entries:[...add,...old].slice(0,600)});
});
const nameOf=(c,id)=>{const d=S.eff[c]?.get(id);return d?.name||d?.title||id};
const setOver=(k,v)=>run(async()=>{ if(v){await S.db.doc('overrides/'+k).set(v);S.over={...S.over,[k]:{...v,id:k}}} else {await S.db.doc('overrides/'+k).delete();const o={...S.over};delete o[k];S.over=o} bump(); });
export async function edit(coll,id,fields){
  const k=oKey(coll,id), prev=S.over[k]&&plain(S.over[k]), cur=S.eff[coll].get(id)||{};
  const {id:_,...base}=prev||{};
  await setOver(k,{...base,coll,ref:id,fields:{...(prev?.fields||{}),...fields},at:new Date().toISOString()});
  await audit(Object.entries(fields).map(([f,v])=>({ref:`${coll}:${id}`,name:nameOf(coll,id),field:f,from:plain(cur[f]),to:plain(v)})));
  return ()=>{const p=prev&&(({id:_,...r})=>r)(prev);return setOver(k,p||null)};
}
export const unlock=(coll,id,field)=>{const k=oKey(coll,id),o=plain(S.over[k]);if(!o)return;delete o.fields[field];delete o.id;return setOver(k,Object.keys(o.fields).length?o:null)};
export async function merge(coll,dup,keep){
  const k=oKey(coll,dup), n=nameOf(coll,dup); await setOver(k,{coll,ref:dup,mergedInto:keep,fields:{},at:new Date().toISOString()});
  await audit([{ref:`${coll}:${keep}`,name:nameOf(coll,keep),field:'fusión',from:n,to:nameOf(coll,keep)}]); return ()=>setOver(k,null);
}
export async function remove(coll,id){ // borra el contenido y deja solo una marca para que no vuelva al sincronizar
  await setOver(oKey(coll,id),{coll,ref:id,deleted:true,fields:{},at:new Date().toISOString()});
  await drop(coll,id); await audit([{ref:`${coll}:${id}`,name:'(registro borrado)',field:'borrado',from:null,to:null}]);
}
export async function create(coll,id,data,by='hugo',why){
  if(S.eff[coll].has(id)) id+='-'+Date.now().toString(36).slice(-4);
  await run(()=>S.db.doc(`${coll}/${id}`).set({...plain(data),src:by,createdAt:new Date().toISOString()}));
  await audit([{by,ref:`${coll}:${id}`,name:data.name||data.title,field:'alta',from:null,to:data.name||data.title,why}]); return id;
}
export async function patchBase(coll,id,fields,{by='sync',why,evidence,quiet}={}){
  const d=S.raw[coll].find(x=>x.id===id); if(!d) return; const old={};
  for(const f in fields) old[f]=plain(d[f]);
  await put(coll,id,{...d,...fields,...(evidence?.length?{evidence:[...evidence,...arr(d.evidence)].slice(0,8)}:{})});
  if(!quiet) await audit(Object.keys(fields).map(f=>({by,ref:`${coll}:${id}`,name:d.name||d.title,field:f,from:old[f],to:plain(fields[f]),why,ev:evidence?.[0]?{s:evidence[0].s,d:evidence[0].d,ref:evidence[0].ref,url:evidence[0].url||null}:null})));
}
export const setMeta=(id,v)=>run(()=>S.db.doc('meta/'+id).set(plain(v)));
export const putReview=(id,r)=>run(()=>S.db.doc('reviews/'+id).set(plain({...r,status:'pendiente',at:new Date().toISOString()})));
export async function resolveReview(id,decision,note){ const r=S.raw.reviews.find(x=>x.id===id); if(r) await put('reviews',id,{...r,status:'resuelta',decision,note:note||null,resolvedAt:new Date().toISOString()}); await audit([{ref:`reviews:${id}`,name:r?.title,field:'revisión',from:null,to:decision}]); }
export async function dump(){ const out={version:1,at:new Date().toISOString(),data:{}}; for(const c of COLLS) out.data[c]=plain(S.raw[c]); for(const c of ['overrides','meta','log']) out.data[c]=docs(await S.db.collection(c).get()); return out; }
export async function restore(b,tick){ if(b?.version!==1||!b.data) throw Error('El archivo no es una copia de esta aplicación.'); let n=0;
  for(const c of ['overrides','meta','log']) for(const {id,...d} of arr(b.data[c])){ await run(()=>S.db.doc(`${c}/${id}`).set(d)); tick?.(++n); }
  const kept=new Set(arr(b.data.overrides).map(o=>o.id)); for(const c of COLLS) for(const d of arr(b.data[c])){ const k=oKey(c,d.id); if(S.over[k]?.deleted&&!kept.has(k)) await setOver(k,null); } // lo restaurado vuelve a verse
  for(const c of COLLS){ const m=new Map([...S.raw[c],...arr(b.data[c])].map(d=>[d.id,body(d)])); await repack(c,m); tick?.(n+=arr(b.data[c]).length); } return n; }
export function chunk(m,max=2e5){ const out=[]; let cur={},sz=0; const te=new TextEncoder(); for(const [id,d] of m){ const l=te.encode(JSON.stringify(d)).length+id.length+6; if(sz&&sz+l>max){out.push(cur);cur={};sz=0} cur[id]=d; sz+=l; } if(sz) out.push(cur); return out; }
const repack=(c,m)=>run(async()=>{ const l=chunk(m), old=packs.filter(p=>p.coll===c).map(p=>p.id), had=loose[c].map(d=>d.id); // primero se escribe, luego se borra lo sustituido
  for(let i=0;i<l.length;i++) await S.db.doc(`packs/${c}-${i}`).set({coll:c,docs:l[i]});
  for(const id of old) if(!l[+id.slice(c.length+1)]) await S.db.doc('packs/'+id).delete(); for(const id of had) await S.db.doc(`${c}/${id}`).delete(); });
export async function purge(source,tick){ // revocar: elimina lo que solo se apoyaba en esa fuente, también dentro de los paquetes
  let del=0,cut=0; const is=x=>x.s===source, sift=d=>{ const e=arr(d.evidence), k=e.filter(x=>!is(x)); if(k.length===e.length) return d; if(!k.length){del++;return null} cut++; return {...d,evidence:k}; };
  const seen=new Set(); for(const c of COLLS) for(const d of [...loose[c]]){ seen.add(c+'/'+d.id); const r=sift(d); if(!r) await run(()=>S.db.doc(`${c}/${d.id}`).delete()); else if(r!==d) await put(c,d.id,r); tick?.(del+cut); }
  for(const p of [...packs]){ const n=plain(p); let ch=false; for(const id in n.docs){ if(seen.has(p.coll+'/'+id)){ delete n.docs[id]; ch=true; continue } const r=sift(n.docs[id]); if(!r) delete n.docs[id]; else if(r!==n.docs[id]) n.docs[id]=r; else continue; ch=true; } if(ch) await run(()=>setPack(n)); tick?.(del+cut); }
  await audit([{ref:'sistema',name:'Fuente '+source,field:'revocada',from:null,to:`${del} registros borrados, ${cut} depurados`}]); return {del,cut}; }
