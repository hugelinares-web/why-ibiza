import {S,onChange,boot,edit,unlock,merge,remove,create,setMeta,resolveReview,patchBase,dump,restore,purge} from './store.js';
import {$,esc,UI,toast,fail,tip,rec,nm,li,list,day,opts,SRC,es,phone} from './ui.js'; import {V,sheet,msgs,pending,FORM,LB} from './views.js'; import * as Net from './network.js';
import {search,arr,norm,slug,isoLocal,openTask,uniq} from './core.js'; import {sync,connectors,call,T} from './sync.js'; import {ask,chat} from './assistant.js';
const NAV=[['dashboard','Inicio'],['relationships','Contactos'],['network','Mapa de relaciones'],['deals','Operaciones'],['projects','Proyectos'],['tasks','Tareas'],['family','Personal y familia'],['self','Desarrollo personal'],['assistant','Asistente'],['review','Por revisar'],0,['system','Sistema']];
let open=null, stack=[], editing=false, dirty=false;
const kv=f=>f;
function nav(){ document.body.classList.remove('menu'); $('[data-menu]').setAttribute('aria-expanded','false'); for(const a of document.querySelectorAll('[data-tab]')) a.toggleAttribute('aria-current',a.dataset.tab===UI.route); $('[data-menu]').classList.toggle('on',!$(`[data-tab="${UI.route}"]`)); const n={review:pending().length,tasks:[...S.eff.tasks.values()].filter(t=>openTask(t)&&t.kind==='inbox').length}; $('#links').innerHTML=NAV.map(x=>x?`<a href="#${x[0]}"${UI.route===x[0]?' aria-current="page"':''}>${x[1]}${n[x[0]]?`<b>${n[x[0]]}</b>`:''}</a>`:'<hr>').join('');
  const en=uniq([...S.eff.deals.values(),...S.eff.projects.values()].map(d=>d.entity).filter(Boolean)).sort(); $('#scope').innerHTML=opts([['todo','Todos los ámbitos'],['pro','Solo profesional'],['per','Solo personal'],...en.map(e=>[e,e])],UI.scope); $('#scopel').classList.toggle('on',UI.scope!=='todo'); }
function paint(force){
  const v=$('#view'), a=document.activeElement;
  if(!force&&v.contains(a)&&/INPUT|TEXTAREA/.test(a.tagName)&&a.type!=='checkbox'){dirty=true;return}
  dirty=false; const id=a?.id, y=scrollY, prog=$('#prog')?.hasChildNodes()?$('#prog'):null; nav();
  if(!S.ready&&!S.eff.people.size){v.innerHTML=`<p class="load">${esc(S.error||'Abriendo tus datos…')}</p>`;return}
  v.innerHTML=(S.error?`<div class="err">${esc(S.error)}</div>`:'')+V[UI.route](); if(prog&&$('#prog')) $('#prog').replaceWith(prog); if(UI.route==='network') Net.draw(); if(id&&v.querySelector('#'+CSS.escape(id))) $('#'+CSS.escape(id)).focus({preventScroll:true}); scrollTo(0,y);
}
function show(k,ed=false){ const e=$('#sheet'); if(!k){open=null;stack=[];e.hidden=$('#veil').hidden=true;document.body.style.overflow='';last?.focus?.();return} const [c,id]=k.split(/:(.*)/s), h=sheet(c,id,ed); if(!h){toast('Ese registro ya no existe.');return show(stack.pop()||null)} open=k;editing=ed;e.innerHTML=(stack.length?'<button class="lk" data-act="back">Volver</button>':'')+h;e.hidden=$('#veil').hidden=false;document.body.style.overflow='hidden'; }
let last=null; const go=k=>{ if(!k) return; if(open&&open!==k) stack.push(open); else if(!open) last=document.activeElement; tip(); show(k); $('#sheet').scrollTop=0; $('#sheet .x')?.focus(); };
document.addEventListener('open-rec',e=>go(e.detail));
onChange(()=>{paint(); if(open&&!editing&&!$('#live')?.innerHTML&&!$('#confirm')?.innerHTML){const t=$('#sheet').scrollTop;show(open);$('#sheet').scrollTop=t}});
const route=()=>{const r=location.hash.slice(1); if(r==='view'){return} UI.route=V[r]?r:'dashboard'; UI.f.fo=false; if(open) show(null); paint(true); scrollTo(0,0); document.title='Executive OS';};
addEventListener('hashchange',route); const nb=r=>{if(location.hash==='#'+r) route(); else location.hash=r};
let rz=0;addEventListener('resize',()=>{clearTimeout(rz);rz=setTimeout(()=>UI.route==='network'&&paint(true),250)});
document.addEventListener('focusout',()=>setTimeout(()=>dirty&&paint(),80));
/* tooltips */
document.addEventListener('mouseover',e=>{const t=e.target.closest?.('[data-tip]');if(t)tip(e.clientX,e.clientY,t.dataset.tip);else if(!e.target.closest?.('.node'))tip()});
/* acciones */
const doneT=async id=>{const t=rec('tasks',id), u=await edit('tasks',id,{status:t.status==='done'?'open':'done',closedAt:t.status==='done'?null:isoLocal()});toast(t.status==='done'?'Tarea reabierta':'Tarea completada',u)};
const dayMeta=()=>S.meta.day?.date===isoLocal()?{date:S.meta.day.date,picks:arr(S.meta.day.picks),skip:arr(S.meta.day.skip)}:{date:isoLocal(),picks:[],skip:[]};
document.addEventListener('click',async e=>{ const b=e.target.closest('button,[data-open],a'); if(!b||b.tagName==='A'&&!b.dataset.open) return; const D=b.dataset; try{
  if(D.open) return go(D.open);
  if(D.done&&b.tagName==='BUTTON') return await doneT(D.done);
  if(D.skip){const m=dayMeta();m.skip.push(D.skip);m.picks=m.picks.filter(x=>x!==D.skip);return await setMeta('day',m)}
  if(D.pick){const m=dayMeta();m.picks=[D.pick,...m.picks.filter(x=>x!==D.pick)].slice(0,3);await setMeta('day',m);return toast('Añadida a las prioridades de hoy')}
  if(D.net){UI.f.net=D.net;return paint(true)} if(D.tk){UI.f.tk=D.tk;return paint(true)} if('rt' in D){UI.f.rt=D.rt;return paint(true)}
  if(D.rot){await setMeta('rotation',{...S.meta.rotation,id:undefined,[D.rot]:isoLocal()});return toast('Registrado')}
  if(D.ask) return send(D.ask);
  if(D.copy) {await navigator.clipboard.writeText(D.copy);return toast('Borrador copiado')}
  if(D.rev) return await review(D.rev,D.d);
  if(D.unlock){const [c,id]=open.split(/:(.*)/s);await unlock(c,id,D.unlock);return toast('Vuelve a mandar el dato sincronizado')}
  if(D.view) {const {name,id,...f}=S.meta.views.list[D.view].f;UI.f={...UI.f,rel:'',circ:'',city:'',pq:'',...f};return paint(true)}
  if(D.delview) return await setMeta('views',{list:S.meta.views.list.filter((_,i)=>i!=D.delview)});
  if(D.src) return await source(D.src,D.off==='1',b);
  if(D.act) await act(D.act,b);
}catch(x){console.error(x);fail(x)} });
async function act(a,b){ const [c,id]=(open||':').split(/:(.*)/s), box=$('#confirm');
  if(a==='close') return show(null); if(a==='back') return show(stack.pop()); if(a==='edit') return show(open,true); if(a==='view') return show(open);
  if(a==='center'){UI.f.net='map';UI.f.center=id;return nb('network')} if(a==='dealnet'){UI.f.net='deal';UI.f.deal=id;return nb('network')}
  if(a==='askabout'){const n=rec(c,id);show(null);nb('assistant');return setTimeout(()=>{const t=$('#askt');t.value=`Sobre ${n.name||n.title} (${c}:${id}): `;t.focus()},60)}
  if(a==='del'){box.innerHTML=`<div class="err"><p>Se borra el contenido de esta ficha y no volverá al sincronizar. No afecta a la fuente original.</p><button class="btn" data-act="delyes">Borrar definitivamente</button> <button class="btn q" data-act="view">Cancelar</button></div>`;return}
  if(a==='delyes'){show(null);await remove(c,id);return toast('Ficha borrada')}
  if(a==='mergeui'){box.innerHTML=`<div class="err"><label>Unir esta ficha dentro de <select id="mk">${opts([['','Elige persona'],...[...S.eff.people.values()].filter(p=>p.id!==id).sort((x,y)=>x.name.localeCompare(y.name)).map(p=>[p.id,p.name])])}</select></label> <button class="btn" data-act="mergeyes">Fusionar</button></div>`;return}
  if(a==='mergeyes'){const k=$('#mk').value;if(!k)return;const u=await merge('people',id,k);stack=[];show('people:'+k);return toast('Fichas fusionadas',u)}
  if(a==='newtask'){const t=await create('tasks',slug('tarea '+Date.now().toString(36)),{title:'Nueva tarea',kind:'accion',status:'open',owner:'hugo',project:id,area:rec(c,id).area||'A',priority:2,since:isoLocal()});return setTimeout(()=>{stack.push(open);show('tasks:'+t,true)},120)}
  if(a.startsWith('new:')){const k=a.slice(4),n={people:'Nueva persona',deals:'Nueva operación',projects:'Nuevo proyecto'}[k];const t=await create(k,slug(n+' '+Date.now().toString(36)),{name:n,...(k==='deals'?{pipeline:'otro',status:'activo',stage:'originación',lastActivity:isoLocal(),owner:'hugo'}:k==='projects'?{area:'A',status:'activo',owner:'hugo'}:{})});return setTimeout(()=>{last=b;show(k+':'+t,true)},120)}
  if(a==='filters'){UI.f.fo=!UI.f.fo;paint(true);return $('.fb')?.focus({preventScroll:true})} if(a==='wholenet'){UI.f.center='';return paint(true)}
  if(a==='more'){UI.f.n=(+UI.f.n||80)+120;return paint(true)}
  if(a==='saveview'){const f=UI.f, n=[f.rel,f.circ,f.city,f.pq].filter(Boolean).join(' · ')||'Vista '+(arr(S.meta.views?.list).length+1);const {rel,circ,city,pq,sort}=f;await setMeta('views',{list:[...arr(S.meta.views?.list),{name:n,f:JSON.parse(JSON.stringify({rel,circ,city,pq,sort}))}]});return toast('Vista guardada')}
  if(a==='live') return await live(id);
  if(a==='export'){const d=await globalThis.claude?.use?.('downloads');if(!d)return toast('Las descargas no están disponibles en esta vista');b.disabled=true;try{await d.save({filename:`executive-os-${isoLocal()}.json`,data:new Blob([JSON.stringify(await dump())],{type:'application/json'})})}finally{b.disabled=false}return}
  if(a==='probe'){const m=await connectors().catch(x=>{throw x});$('#probe').innerHTML=m?list(m._list.map(s=>li(esc(s.name),`${s.n} herramientas de lectura permitidas`,esc(s.auth||'')))):'<p class="late">Los conectores no están disponibles en esta vista.</p>'}
}
async function live(id){ const p=rec('people',id), o=$('#live'); o.innerHTML='<p class="soft">Buscando…</p>'; const R=[]; const em=arr(p.emails)[0], tryy=async f=>{try{R.push(...await f())}catch(e){R.push({d:'',h:`<li class="late">${esc(e.message||e.code)}</li>`})}};
  if(em) await tryy(async()=>(await call(T.mail,{sender:em,limit:6})).filter(m=>m?.id).map(m=>({d:m.receivedDateTime,h:li(m.webLink?.startsWith('https://')?`<a class="lk" href="${esc(m.webLink)}" target="_blank" rel="noopener">${esc(m.subject)}</a>`:esc(m.subject),'Correo',day(m.receivedDateTime))})));
  if(p.jid) await tryy(async()=>arr((await call(T.msgs,{jid:p.jid,limit:12,reason:'Show latest messages on a contact record'}))[0]?.messages).filter(m=>m.text).map(m=>({d:m.timestamp,h:li(esc(m.text.slice(0,240)),'WhatsApp · '+(m.fromMe?'tú':esc(p.name)),day(m.timestamp))})));
  o.innerHTML=em||p.jid?list(R.sort((a,b)=>a.d<b.d?1:-1).map(r=>r.h),'Sin conversaciones recientes.')+'<p class="soft">Se muestran en directo; no se guardan.</p>':'<p class="soft">Sin correo ni WhatsApp asociados.</p>'; }
async function review(id,d){ const r=S.raw.reviews.find(x=>x.id===id); if(!r) return;
  if(d==='fusionar'){const [k,...ds]=arr(r.refs).filter(x=>rec('people',x));for(const x of ds)await merge('people',x,k)}
  if(d==='aceptada'&&r.patch){const p=r.patch;if(p.op==='create')await create(p.coll,p.id,{...p.fields,evidence:r.evidence||[]},'hugo','Aprobado en revisión');else{await edit(p.coll,p.id,p.fields)}}
  await resolveReview(id,d); toast(d==='descartada'?'Descartada':'Decisión registrada'); }
async function source(k,off,b){ if(off&&b.dataset.sure!=='1'){b.dataset.sure='1';b.textContent='Confirmar: borrar sus datos y dejar de leer';b.classList.add('late');return} const st=JSON.parse(JSON.stringify(S.meta.sync));delete st.id;st.sources[k].off=off;await setMeta('sync',st);if(off){const r=await purge(k);toast(`${r.del} registros borrados y ${r.cut} depurados`)}else toast('Fuente reactivada') }
/* formularios y filtros */
document.addEventListener('submit',async e=>{ e.preventDefault(); try{
  if(e.target.id==='cap'){const i=$('#capt'),t=i.value.trim();if(!t)return;await create('tasks',slug(t).slice(0,50)+'-'+Date.now().toString(36).slice(-4),{title:t,kind:'inbox',status:'open',owner:'hugo',since:isoLocal()});i.value='';UI.f.tk='inbox';i.blur();paint(true)}
  if(e.target.id==='ask'){if(chat.busy)return chat.ctl?.abort();const t=$('#askt'),q=t.value.trim();if(q){t.value='';send(q)}}
  if(e.target.id==='edf'){ const [c,id]=open.split(/:(.*)/s), d=rec(c,id), F={}; const find=(k,v)=>[...S.eff[k].values()].find(x=>norm(x.name)===norm(v))?.id;
    for(const s of FORM[c]){ const f=s.replace(/[*@#$+~]/g,''), el=$('#e-'+f), raw=el.value.trim(); let v;
      if(s.includes('$')){const n=parseFloat(raw.replace(/[^\d.-]/g,''));v=raw&&!isNaN(n)?{...(d[f]||{}),amount:n,currency:$('#e-'+f+'-c').value.trim()}:null}
      else if(s.includes('*')){v=raw?raw.split(';').map(x=>x.trim()).filter(Boolean):[];if(s.includes('@'))v=v.map(x=>find('people',x)).filter(Boolean);if(f==='orgs'){const o=[];for(const x of v)o.push(find('orgs',x)||(S.eff.orgs.has(x)?x:await create('orgs',slug(x),{name:x,type:'empresa'})));v=o}}
      else if(['impPersonal','impPro','priority','progress','probHugo','cadence'].includes(f))v=raw===''?null:+raw; else v=raw||null;
      const old=d[f]??(s.includes('*')?[]:null); if(JSON.stringify(v)!==JSON.stringify(old)&&!(typeof old==='number'&&v===old)&&String(v??'')!==String(old??'')||typeof v==='object'&&v&&JSON.stringify(v)!==JSON.stringify(old)) F[f]=v; }
    if(!Object.keys(F).length) return show(open); const u=await edit(c,id,F); show(open); toast('Guardado',u); }
}catch(x){console.error(x);fail(x)} });
document.addEventListener('change',async e=>{const t=e.target,D=t.dataset;try{
  if(D.f){UI.f[D.f]=t.value;paint(true)} if(t.id==='scope'){UI.scope=t.value;paint(true)} if(D.done&&t.type==='checkbox')await doneT(D.done);
  if(D.class&&t.value){const u=await edit('tasks',D.class,{kind:t.value});toast('Clasificada',u)}
  if(t.id==='imp'&&t.files[0]){const j=JSON.parse(await t.files[0].text());$('#prog').innerHTML=`La copia es del ${esc(day(j.at,1))}. Reescribirá los registros con el mismo identificador. <button class="btn" id="go">Restaurar</button>`;$('#go').onclick=async()=>{try{const n=await restore(j,n=>{$('#prog').textContent=n+' registros restaurados'});toast(n+' registros restaurados')}catch(x){fail(x)}}}
}catch(x){fail(x)}});
document.addEventListener('input',e=>{if(e.target.id==='pq'){clearTimeout(rz);const v=e.target.value;rz=setTimeout(()=>{UI.f.pq=v;const p=e.target.selectionStart;paint(true);const n=$('#pq');n.focus();n.setSelectionRange(p,p)},200)}});
document.addEventListener('keydown',e=>{ const inp=/INPUT|TEXTAREA|SELECT/.test(e.target.tagName);
  if(e.key==='Escape'){if(!$('#hits').hidden)$('#hits').hidden=true;else if(open)stack.length?show(stack.pop()):show(null)}
  if(e.key==='/'&&!inp){e.preventDefault();$('#q').focus()} if(e.key==='Enter'&&!e.shiftKey&&e.target.id==='askt'&&!e.isComposing){e.preventDefault();$('#ask').requestSubmit()}
  if(e.key==='Enter'&&e.target.classList?.contains('card'))go(e.target.dataset.open);
  if(e.key==='Tab'&&open){const f=[...$('#sheet').querySelectorAll('button,a,input,select,textarea,summary')].filter(x=>x.offsetParent);if(e.shiftKey&&document.activeElement===f[0]){e.preventDefault();f.at(-1).focus()}else if(!e.shiftKey&&document.activeElement===f.at(-1)){e.preventDefault();f[0].focus()}} });
$('#veil').onclick=()=>show(null);
$('[data-menu]').onclick=e=>{const o=document.body.classList.toggle('menu');e.currentTarget.setAttribute('aria-expanded',o)};
/* búsqueda global */
const KN={people:'Persona',orgs:'Organización',deals:'Operación',projects:'Proyecto',tasks:'Tarea'};let hi=-1;
$('#q').addEventListener('input',e=>{const r=search(S.eff,e.target.value,undefined,12);hi=-1;$('#hits').innerHTML=r.map(x=>`<button data-open="${x.c}:${esc(x.d.id)}"><span>${esc(x.d.name||x.d.title)}<br><small>${esc(x.c==='people'?[x.d.title,x.d.city].filter(Boolean).join(' · '):x.d.entity||es(x.d.stage))}</small></span><small>${KN[x.c]}</small></button>`).join('')||'<p class="none" style="padding:12px 14px;margin:0">Sin resultados.</p>';$('#hits').hidden=!e.target.value.trim()});
$('#q').addEventListener('keydown',e=>{const b=[...$('#hits').children];if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();b[hi]?.classList.remove('on');hi=(hi+(e.key==='ArrowDown'?1:-1)+b.length)%b.length;b[hi]?.classList.add('on')}if(e.key==='Enter'){e.preventDefault();(b[hi]||b[0])?.click()}});
document.addEventListener('click',e=>{if(!e.target.closest('.find'))$('#hits').hidden=true});
/* arrastrar entre fases */
document.addEventListener('dragstart',e=>{const c=e.target.closest?.('[data-drag]');if(c)e.dataTransfer.setData('text/plain',c.dataset.drag)});
document.addEventListener('dragover',e=>{const s=e.target.closest?.('[data-stage]');document.querySelectorAll('.drop').forEach(x=>x!==s&&x.classList.remove('drop'));if(s){e.preventDefault();s.classList.add('drop')}});
document.addEventListener('drop',async e=>{const s=e.target.closest?.('[data-stage]');if(!s)return;e.preventDefault();s.classList.remove('drop');const id=e.dataTransfer.getData('text/plain'),d=rec('deals',id);if(d&&d.stage!==s.dataset.stage)try{const u=await edit('deals',id,{stage:s.dataset.stage});toast(`${d.name}: ${es(s.dataset.stage)}`,u)}catch(x){fail(x)}});
$('#sync').onclick=async()=>{const b=$('#sync'),l=$('span',b);b.disabled=true;b.classList.add('busy');try{const r=await sync(t=>{l.textContent=t+'…';if(phone())toast(t+'…')});toast(r.errors?`Sincronizado con ${r.errors} avisos: míralos en Sistema`:`${r.contacts} contactos al día, ${r.auto} cambios, ${r.review} por revisar`)}catch(x){fail(x)}finally{b.disabled=false;b.classList.remove('busy');l.textContent='Sincronizar'}};
const pm=live=>{const m=$('#msgs');if(!m)return;m.innerHTML=msgs();if(!live){const b=$('#ask .btn');b.textContent=chat.busy?'Detener':'Preguntar';$('.asks')?.remove()}m.lastElementChild?.scrollIntoView({block:'nearest'})};
const send=q=>{if(!chat.busy)ask(q,pm)};
const start=d=>{if(d?.f){UI.f=d.f;UI.scope=d.scope||'todo';chat.msgs=d.msgs||[];chat.src=new Map(d.src||[])}UI.route=V[location.hash.slice(1)]?location.hash.slice(1):'dashboard';nav();boot()};
const hot=globalThis.claude?.hot; hot?.snapshot?.(()=>({f:UI.f,scope:UI.scope,msgs:chat.msgs.filter(m=>!m.wait),src:[...chat.src]})); hot?.ready?hot.ready(start):start(hot?.data);
