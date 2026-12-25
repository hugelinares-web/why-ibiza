// Lógica pura (sin DOM): fusión con correcciones, prioridades, rutas de presentación, validación de propuestas.
export const COLLS = ['people','orgs','deals','projects','tasks','links','goals','reviews','events'];
export const AREAS = {A:'Ingresos e inversiones',B:'Administración y gobierno',C:'Personal y familia',D:'Desarrollo personal'};
export const STAGES = {
  fundraising:['prospect','contacto','reunión','interés','due diligence','compromiso','cierre'],
  'm&a':['originación','cualificación','análisis','negociación','due diligence','documentación','cierre'],
  'inversión':['originación','cualificación','análisis','negociación','due diligence','documentación','cierre'],
  inmobiliario:['originación','cualificación','análisis','negociación','due diligence','documentación','cierre'],
  advisory:['prospect','conversación','propuesta','mandato','ejecución','cobro'],
  otro:['originación','cualificación','análisis','negociación','due diligence','documentación','cierre'],
};
export const KINDS = {inbox:'Bandeja de entrada',accion:'Próxima acción',decision:'Decisión mía',delegada:'Delegada',espera:'En espera',compromiso:'Compromiso con fecha',idea:'Idea futura'};
const DAY = 864e5;
export const arr = v => Array.isArray(v) ? v : v == null || v === '' ? [] : [v];
export const norm = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
export const slug = s => norm(s).replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,80) || 'x';
export const isoLocal = (d=new Date()) => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
export const parseDay = s => { const m=/^(\d{4})-(\d\d)-(\d\d)/.exec(s||''); return m ? new Date(+m[1],m[2]-1,+m[3]) : null; };
export const daysSince = (s,today=isoLocal()) => { const a=parseDay(s), b=parseDay(today); return a&&b ? Math.round((b-a)/DAY) : null; };
export const daysTo = (s,today) => { const d=daysSince(s,today); return d==null ? null : -d; };

/* ---------- Correcciones del dueño: viven en una colección aparte y siempre ganan ---------- */
export const oKey = (coll,id) => `${coll}--${id}`;
export function effective(raw, overrides) {
  const out={}, alias={};
  for (const c of COLLS) {
    const m=new Map();
    for (const d of raw[c]||[]) {
      const o=overrides[oKey(c,d.id)];
      if (o?.deleted) continue;
      if (o?.mergedInto) { alias[d.id]=o.mergedInto; continue; }
      m.set(d.id,{...d,...(o?.fields||{}),_locked:Object.keys(o?.fields||{})});
    }
    out[c]=m;
  }
  const res=id=>{ let n=0; while(alias[id]&&n++<9) id=alias[id]; return id; };
  for (const c of ['people','orgs']) for (const d of raw[c]||[]) {
    if (!alias[d.id]) continue;
    const k=out[c].get(res(d.id)); if(!k) continue;
    for (const f of ['emails','phones','orgs','relation','circles','interests','commitments','evidence','aliases'])
      if(!k._locked.includes(f)) k[f]=uniq([...arr(k[f]),...arr(d[f]),...(f==='aliases'?[d.name]:[])]);
    if ((d.lastContact||'')>(k.lastContact||'')) { k.lastContact=d.lastContact; k.lastChannel=d.lastChannel; k.lastBy=d.lastBy; }
  }
  const ids=v=>uniq(arr(v).map(res));
  for (const d of out.people.values()) d.orgs=ids(d.orgs);
  for (const c of ['deals','projects','tasks','events']) for (const d of out[c].values()) {
    for (const f of ['people','team','orgs']) if(d[f]) d[f]=ids(d[f]);
    for (const f of ['owner','waitingOn','introducedBy']) if(d[f]) d[f]=res(d[f]);
    if(d.parties) d.parties=arr(d.parties).map(p=>({...p,p:res(p.p)}));
  }
  for (const [k,l] of out.links) { const a=res(l.a),b=res(l.b); if(a===b) out.links.delete(k); else out.links.set(k,{...l,a,b}); }
  return out;
}
export function uniq(a){ const s=new Set(); return a.filter(x=>{const k=typeof x==='object'?JSON.stringify(x):x; return s.has(k)?false:s.add(k)}); }

/* ---------- Relaciones entre registros ---------- */
export const dealPeople = d => uniq([...arr(d.parties).map(p=>p.p),...arr(d.team),d.owner,d.introducedBy].filter(x=>x&&x!=='hugo'));
export const itemPeople = (c,d) => c==='deals'?dealPeople(d):uniq([...arr(d.people),d.owner,d.waitingOn].filter(x=>x&&x!=='hugo'));
export function related(db, pid) {
  const f=c=>[...db[c].values()].filter(d=>itemPeople(c,d).includes(pid));
  return {deals:f('deals'),projects:f('projects'),tasks:f('tasks'),events:f('events').sort((a,b)=>(a.start||'')<(b.start||'')?-1:1),
    links:[...db.links.values()].filter(l=>l.a===pid||l.b===pid)};
}
export const openTask = t => t.status!=='done';
export const liveDeal = d => !['cerrado','perdido'].includes(d.status);
export const liveProject = p => p.status!=='terminado';

/* ---------- Prioridad: puntuación transparente ---------- */
export function scoreTask(t, db, today) {
  const why=[]; let s={1:30,2:15,3:5}[t.priority]||8;
  if(t.priority===1) why.push('prioridad alta');
  const d=daysTo(t.due,today);
  if (d!=null) {
    if (d<-30) { s-=10; why.push(`vencida hace ${-d} días: confirma si sigue viva`); }
    else if (d<0) { s+=35; why.push(`vencida hace ${-d} d`); }
    else if (d<=1) { s+=35; why.push(d?'vence mañana':'vence hoy'); }
    else if (d<=3) { s+=25; why.push(`vence en ${d} días`); }
    else if (d<=7) { s+=15; why.push(`vence en ${d} días`); }
  }
  if (t.kind==='decision') { s+=12; why.push('solo tú puedes decidir'); }
  if (t.area==='A') { s+=8; }
  const deal=db.deals.get(t.project);
  if (deal&&liveDeal(deal)) { s+=10; why.push(`mueve «${deal.name}»`); if(deal.revenue?.amount) { s+=5; why.push('con ingresos documentados'); } }
  if (t.confidence==='baja') s-=12;
  return {score:s,why:why.join(' · ')||'siguiente acción abierta'};
}
export function topPriorities(db, today, n=3, exclude=[]) {
  const c=[...db.tasks.values()].filter(t=>openTask(t)&&(!t.owner||t.owner==='hugo')&&['accion','decision','compromiso'].includes(t.kind)&&!exclude.includes(t.id))
    .map(t=>({t,...scoreTask(t,db,today)})).sort((a,b)=>b.score-a.score||(a.t.title<b.t.title?-1:1));
  const out=[], seen=new Set();
  for (const x of c) { const k=x.t.project||x.t.id; if(seen.has(k)) continue; seen.add(k); out.push(x); if(out.length===n) break; }
  return out;
}

/* ---------- Deals ---------- */
export function dealHealth(d, today) {
  if(!liveDeal(d)) return {level:'cerrado',days:null};
  const n=daysSince(d.lastActivity,today);
  if(n==null) return {level:'sin datos',days:null};
  const k=d.status==='en pausa'?2:1;
  return {level:n>30*k?'estancado':n>14*k?'atención':'al día',days:Math.max(0,n)};
}
export function reactivation(d, db, today) {
  const h=dealHealth(d,today); if(!['estancado','atención'].includes(h.level)) return null;
  const nm=id=>id==='hugo'?'ti':db.people.get(id)?.name;
  const w=[...db.tasks.values()].find(t=>openTask(t)&&t.project===d.id&&['espera','delegada'].includes(t.kind)&&nm(t.waitingOn||t.owner));
  if(w) return `La pelota está en ${nm(w.waitingOn||w.owner)}: reclama «${w.title}».`;
  const mine=[...db.tasks.values()].find(t=>openTask(t)&&t.project===d.id&&(!t.owner||t.owner==='hugo'));
  if(mine) return `Depende de ti: «${mine.title}».`;
  const i=arr(d.parties).find(p=>/intermediario/i.test(p.role)&&nm(p.p));
  if(i) return `Reabre a través de ${nm(i.p)}, que actúa de intermediario.`;
  const dec=arr(d.parties).find(p=>/decisor/i.test(p.role)&&nm(p.p));
  if(dec) return `Escribe a ${nm(dec.p)} (decisor) con una pregunta cerrada: seguir o archivar.`;
  return d.next?`Retoma el siguiente paso: ${d.next}`:'No hay siguiente paso definido: fíjalo o archiva la operación.';
}
export function sumBy(deals, field) {
  const m={}; for(const d of deals){ const v=d[field]; if(v&&typeof v.amount==='number'&&v.amount>0) m[v.currency||'?']=(m[v.currency||'?']||0)+v.amount; }
  return Object.entries(m).sort((a,b)=>b[1]-a[1]);
}

/* ---------- Relaciones que cuidar ---------- */
export function careList(db, today) {
  const cad={5:21,4:45};
  return [...db.people.values()].map(p=>{
    if(p.doNotNudge) return null;
    const i=Math.max(+p.impPersonal||0,+p.impPro||0), c=+p.cadence||cad[i], n=daysSince(p.lastContact,today);
    return c&&n!=null&&n>c?{p,days:n,cadence:c,over:n/c}:null;
  }).filter(Boolean).sort((a,b)=>b.over-a.over);
}

/* ---------- Connection Explorer ---------- */
export function connect(db, a, b, me='hugo') {
  const adj=new Map(); const add=(x,y,l)=>{ if(!adj.has(x)) adj.set(x,[]); adj.get(x).push({to:y,l}); };
  for(const l of db.links.values()){ add(l.a,l.b,l); add(l.b,l.a,l); }
  const path=(s,t,ok)=>{ const q=[[s]], seen=new Set([s]);
    while(q.length){ const p=q.shift(), u=p.at(-1); if(u===t) return p; if(p.length>5) continue;
      for(const e of adj.get(u)||[]) if(ok(e.l)&&!seen.has(e.to)&&e.to!==me){ seen.add(e.to); q.push([...p,e.to]); } } return null; };
  const nb=x=>new Set((adj.get(x)||[]).map(e=>e.to));
  const na=nb(a), common=[...nb(b)].filter(x=>na.has(x)&&x!==me);
  const oa=arr(db.people.get(a)?.orgs), ob=arr(db.people.get(b)?.orgs);
  const shared=(c)=>[...db[c].values()].filter(d=>{const p=itemPeople(c,d);return p.includes(a)&&p.includes(b)});
  return {documented:path(a,b,l=>l.level==='documentada'),any:path(a,b,()=>true),direct:(adj.get(a)||[]).filter(e=>e.to===b).map(e=>e.l),common,
    sameOrg:oa.filter(x=>ob.includes(x)),deals:shared('deals'),projects:shared('projects'),events:shared('events')};
}
export function introRoutes(db, target) {
  const out=[]; for(const l of db.links.values()) if(l.a===target||l.b===target){ const v=l.a===target?l.b:l.a, p=db.people.get(v); if(p) out.push({via:p,link:l}); }
  return out.sort((x,y)=>(y.link.level==='documentada')-(x.link.level==='documentada')||Math.max(y.via.impPersonal||0,y.via.impPro||0)-Math.max(x.via.impPersonal||0,x.via.impPro||0));
}

/* ---------- Búsqueda ---------- */
export function search(db, q, colls=['people','orgs','deals','projects','tasks'], limit=20) {
  const w=norm(q).split(/\s+/).filter(x=>x.length>1); if(!w.length) return [];
  const r=[];
  for(const c of colls) for(const d of db[c].values()) {
    const name=norm(d.name||d.title), alt=norm([d.aliases,d.emails,d.phones,d.title,d.city,d.country,arr(d.orgs).map(o=>db.orgs.get(o)?.name),d.entity].flat(3).join(' ')),
      body=norm([d.summary,d.desc,d.goal,d.next,d.interests,d.commitments,d.relation,d.circles,d.stage].flat(3).join(' '));
    let s=name===norm(q)?15:0, ok=true;
    for(const t of w){ const k=name.startsWith(t)?12:name.includes(t)?9:alt.includes(t)?5:body.includes(t)?2:0; if(!k) ok=false; s+=k; }
    if(ok) r.push({c,d,s:s+(c==='people'?Math.max(d.impPersonal||0,d.impPro||0)/3:0)-(c==='tasks'&&d.status==='done'?6:0)});
  }
  return r.sort((a,b)=>b.s-a.s).slice(0,limit);
}

/* ---------- Propuestas de sincronización: el modelo propone, este código decide ---------- */
const NEWABLE={people:['name','emails','phones','jid','title','orgs','city','country','relation','summary'],
  deals:['name','pipeline','entity','stage','desc','next','parties','introducedBy','size'],
  tasks:['title','area','kind','owner','waitingOn','project','people','due','priority']};
const UPD={people:['title','orgs','city','country','nextStep'],deals:['stage','next','nextDate','status','lastActivity'],projects:['status','next','due'],tasks:['due','status','waitingOn']};
export function triage(raw, ctx) {
  // ctx: {db, items: Map(id -> {s,d,url}), today}. Devuelve {auto:[ops], review:[docs], dropped:n}
  const auto=[], review=[]; let dropped=0;
  const ev=x=>arr(x.ev).map(i=>ctx.items.get(String(i))&&{...ctx.items.get(String(i)),n:String(x.why||'').slice(0,200)}).filter(Boolean);
  const pick=(o,f)=>Object.fromEntries(f.filter(k=>o?.[k]!=null&&o[k]!=='').map(k=>[k,o[k]]));
  for(const x of arr(raw?.changes)) {
    const e=ev(x), c=x.coll, d=ctx.db[c]?.get(x.id), f=pick(x.fields,UPD[c]||[]);
    if(!e.length||!d) { dropped++; continue; }
    for(const k of Object.keys(f)) if(d._locked?.includes(k)||JSON.stringify(d[k])===JSON.stringify(f[k])) delete f[k];
    if(!Object.keys(f).length) { dropped++; continue; }
    const closes=c==='tasks'&&f.status==='done'&&Object.keys(f).length===1;
    const safe=x.certainty==='hecho'&&(closes||(c==='deals'&&Object.keys(f).every(k=>k==='lastActivity')));
    if(safe) auto.push({coll:c,id:x.id,fields:f,evidence:e,why:x.why});
    else review.push({title:`Actualizar ${d.name||d.title}`,type:c==='people'&&(f.title||f.orgs)?'cambio de cargo':'actualización',detail:x.why||'',refs:[x.id],patch:{op:'update',coll:c,id:x.id,fields:f},evidence:e,options:[]});
  }
  for(const x of arr(raw?.new)) {
    const e=ev(x), c=x.coll, f=pick(x.fields,NEWABLE[c]||[]), name=f.name||f.title;
    if(!e.length||!name||!NEWABLE[c]) { dropped++; continue; }
    if([...ctx.db[c].values()].some(d=>norm(d.name||d.title)===norm(name)||arr(d.emails).some(m=>arr(f.emails).map(norm).includes(norm(m))))) { dropped++; continue; }
    if(c==='tasks') {
      if(f.project&&!ctx.db.deals.get(f.project)&&!ctx.db.projects.get(f.project)) delete f.project;
      f.people=arr(f.people).filter(p=>ctx.db.people.get(p));
      for(const k of ['owner','waitingOn']) if(f[k]&&f[k]!=='hugo'&&!ctx.db.people.get(f[k])) delete f[k];
      auto.push({coll:'tasks',create:true,id:slug(name)+'-'+(ctx.today||isoLocal()).slice(2).replace(/-/g,''),fields:{...f,suggested:f.kind||'accion',kind:'inbox',status:'open',since:ctx.today,confidence:x.certainty==='hecho'?'alta':'media'},evidence:e,why:x.why});
    } else review.push({title:`${c==='deals'?'Nueva oportunidad':'Nuevo contacto'}: ${name}`,type:c==='deals'?'oportunidad':'contacto nuevo',detail:x.why||'',refs:[],patch:{op:'create',coll:c,id:slug(name),fields:f},evidence:e,options:[]});
  }
  return {auto,review,dropped};
}
export const num = (n,d=1) => typeof n==='number'?n.toLocaleString('es-ES',{maximumFractionDigits:d,useGrouping:'always'}):String(n??'');
export const wordy = n => Math.abs(n)>=1e6?`${num(n/1e6)} M`:Math.abs(n)>=1e4?`${num(n/1e3,0)} mil`:num(n,0);
