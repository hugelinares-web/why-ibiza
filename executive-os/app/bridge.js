// Copia local de la base con suscripciones. La usan el navegador (por red) y el servidor (directo) con la misma interfaz.
export function makeDb({load,write}){
  const m=new Map(), subs=[]; let rev=0, busy=null; const copy=o=>o==null?o:structuredClone(o);
  const snap=(id,d)=>({id,exists:d!=null,data:()=>copy(d)}), C=c=>m.get(c)||m.set(c,new Map()).get(c);
  const q=(c,o)=>{let l=[...C(c)];if(o.by)l.sort((a,b)=>(a[1][o.by]<b[1][o.by]?-1:1)*(o.dir==='desc'?-1:1));return {docs:l.slice(0,o.n||1e5).map(([i,d])=>snap(i,d)),metadata:{fromCache:false}}};
  const fire=cs=>{for(const s of subs) if(cs.has(s.c)) s.f(q(s.c,s.o))};
  const pull=async()=>{const r=await load(rev), cs=new Set();for(const [c,i,d] of r.docs){d==null?C(c).delete(i):C(c).set(i,d);cs.add(c)}rev=r.rev;fire(cs)};
  const refresh=()=>busy??=pull().finally(()=>{busy=null});
  const w=async o=>{await write([o]);if(busy) await busy.catch(()=>{});await refresh()};
  const doc=p=>{const [coll,id]=p.split('/');return {get:async()=>{await refresh();return snap(id,C(coll).get(id))},set:data=>w({op:'set',coll,id,data}),update:data=>w({op:'update',coll,id,data}),delete:()=>w({op:'delete',coll,id})}};
  const collection=(c,o={})=>({orderBy:(by,dir)=>collection(c,{...o,by,dir}),limit:n=>collection(c,{...o,n}),get:async()=>{await refresh();return q(c,o)},onSnapshot(f,err){const s={c,o,f};subs.push(s);refresh().then(()=>f(q(c,o)),e=>err?.({code:e.message||'error'}));return ()=>subs.splice(subs.indexOf(s),1)}});
  return {doc,collection,refresh};
}
