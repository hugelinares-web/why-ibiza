// Vistas de red. Trazo continuo = vínculo documentado; discontinuo = inferido. Compartir empresa se ve por agrupación, nunca como línea.
import {S} from './store.js'; import {$,esc,all,rec,lk,li,list,opts,tip,UI,people,day,nm,safe} from './ui.js';
import {arr,connect,introRoutes,itemPeople,dealPeople,liveDeal,liveProject,norm,uniq} from './core.js'; import {cityXY,cityKey,countryKey,countryEN} from './geo.js';
const G=[['familia','Familia','#257de0'],['amigo','Amigos','#00b894'],['negocio','Negocio','#f47230'],['asesor','Asesores y proveedores','#8a3fb0'],['equipo','Equipo y compañeros','#c99700'],['social','Social, deporte, colegio','#8b949b']];
export const group=p=>{const r=arr(p.relation).map(norm);return r.includes('familia')?0:r.includes('amigo')?1:r.some(x=>['socio','inversor','cliente'].includes(x))?2:r.some(x=>['asesor','proveedor'].includes(x))?3:r.some(x=>['equipo','companero'].includes(x))?4:5};
const imp=p=>UI.f.by==='per'?+p.impPersonal||0:UI.f.by==='pro'?+p.impPro||0:Math.max(+p.impPersonal||0,+p.impPro||0);
const key=(l=1)=>`<div class="key">${G.map(g=>`<span><i style="--c:${g[2]}"></i>${g[1]}</span>`).join('')}${l?'<span><i class="ln"></i>documentado</span><span><i class="ln d"></i>inferido</span>':''}</div>`;
const V=[['map','Relationship Map'],['org','Company Clusters'],['geo','Geographic Map'],['circles','Social Circles'],['explore','Connection Explorer'],['deal','Deal Network']];
const ppl=(sel)=>`<option value="">Elige persona</option>`+opts([...S.eff.people.values()].sort((a,b)=>a.name.localeCompare(b.name)).map(p=>[p.id,p.name]),sel);
export function html(){
  const f=UI.f, v=f.net||'map'; let c='';
  if(v==='map') c=`<div class="bar"><label>Centrar en <select id="n-c" data-f="center">${ppl(f.center).replace('Elige persona','Toda mi red')}</select></label><select id="n-g" data-f="grp" aria-label="Tipo">${opts([['','Todos los tipos'],...G.map((g,i)=>[i,g[1]])],f.grp)}</select><select id="n-m" data-f="min" aria-label="Importancia mínima">${opts([[3,'Importancia 3 o más'],[4,'Importancia 4 o más'],[5,'Solo 5'],[0,'Todos']],f.min??3)}</select><select id="n-b" data-f="by" aria-label="Tamaño">${opts([['','Tamaño: máxima'],['per','Tamaño: personal'],['pro','Tamaño: profesional']],f.by)}</select></div><div class="canvas"><svg id="g" role="img" aria-label="Mapa de relaciones"></svg></div>${key()}<p class="soft" id="gn"></p>`;
  if(v==='org') c=`<div class="split"><div><div class="canvas"><svg id="g" role="img" aria-label="Personas por organización"></svg></div>${key(0)}</div><div class="side" id="pane"></div></div>`;
  if(v==='geo') c=`<div class="split"><div class="canvas"><svg id="g" role="img" aria-label="Mapa mundial de contactos"></svg></div><div class="side" id="pane"></div></div>`;
  if(v==='circles') c=`<div class="canvas"><svg id="g" role="img" aria-label="Círculos sociales"></svg></div>${key(0)}`;
  if(v==='explore') c=`<div class="bar"><select id="n-a" data-f="xa" aria-label="Persona A">${ppl(f.xa)}</select><span>con</span><select id="n-z" data-f="xb" aria-label="Persona B">${ppl(f.xb)}</select></div><div id="pane">${explorer()}</div>`;
  if(v==='deal'){const ds=all('deals').filter(d=>dealPeople(d).length||arr(d.orgs).length).sort((a,b)=>a.name.localeCompare(b.name)); if(!rec('deals',f.deal)) f.deal=ds.sort((a,b)=>dealPeople(b).length-dealPeople(a).length)[0]?.id;
    c=`<div class="bar"><select id="n-d" data-f="deal" aria-label="Operación">${opts(ds.map(d=>[d.id,d.name]),f.deal)}</select>${f.deal?lk('deals',f.deal,'Abrir ficha'):''}</div><div class="split"><div><div class="canvas"><svg id="g" role="img" aria-label="Participantes de la operación"></svg></div>${key()}</div><div class="side" id="pane">${dealSide(f.deal)}</div></div>`;}
  return `<h1>Network Map</h1><div class="tabs">${V.map(([k,t])=>`<button data-net="${k}" aria-pressed="${k===v}">${t}</button>`).join('')}</div>${c}`;
}
const roleOf=(d,p)=>uniq(arr(d.parties).filter(x=>x.p===p).map(x=>x.role)).join(', ')||(d.owner===p?'responsable':d.introducedBy===p?'presentó la operación':'equipo');
const dealSide=id=>{const d=rec('deals',id);return d?`<h2>Participantes</h2>${list(dealPeople(d).filter(p=>rec('people',p)).map(p=>li(lk('people',p),esc([roleOf(d,p),arr(rec('people',p).orgs).map(o=>rec('orgs',o)?.name).filter(Boolean).join(', ')].filter(Boolean).join(' · ')))),'Sin participantes identificados.')}${arr(d.orgs).length?`<h2 style="margin-top:18px">Organizaciones</h2>${list(arr(d.orgs).map(o=>li(lk('orgs',o),'')))}`:''}`:'<p class="none">No hay operaciones con participantes.</p>'};
function explorer(){
  const {xa,xb}=UI.f; if(!xa) return '<p class="none">Elige una persona para ver quién podría presentártela, o dos para descubrir qué las conecta.</p>';
  if(!xb||xa===xb){const r=introRoutes(S.eff,xa),p=rec('people',xa);return `<h2>Quién conecta con ${esc(p?.name)}</h2>${list(r.map(x=>li(lk('people',x.via.id),`${esc(x.link.kind)} · ${x.link.level}${x.link.note?' · '+esc(x.link.note):''}`)),'No hay vínculos de terceros documentados con esta persona. Tu relación directa está en su ficha.')}`}
  const r=connect(S.eff,xa,xb), chain=p=>p.map(i=>lk('people',i)).join(' → ');
  return `<div class="cols"><section><h2>Ruta entre ambos</h2>${r.documented?`<p>${chain(r.documented)}</p><p class="ok">Todos los pasos están documentados.</p>`:r.any?`<p>${chain(r.any)}</p><p class="warn">Incluye al menos un vínculo inferido. Confírmalo antes de usarlo.</p>`:'<p>No hay ruta documentada entre ellos, aparte de que tú conoces a ambos.</p>'}${r.direct.map(l=>`<p class="soft">Vínculo directo: ${esc(l.kind)} (${l.level})${l.note?'. '+esc(l.note):''}</p>`).join('')}</section>
  <section><h2>Contactos en común</h2>${list(r.common.map(i=>li(lk('people',i),'')),'Ninguno documentado, aparte de ti.')}</section><section><h2>Asuntos compartidos</h2>${list([...r.deals.map(d=>li(lk('deals',d.id),'Deal')),...r.projects.map(d=>li(lk('projects',d.id),'Proyecto')),...r.events.map(d=>li(esc(d.title),'Reunión · '+day(d.start)))],'Ninguno.')}</section>
  <section><h2>Coincidencias sin confirmar</h2>${list(r.sameOrg.map(o=>li(lk('orgs',o),'Ambos figuran en esta organización. No prueba que se conozcan.')),'Ninguna.')}</section></div>`;
}
const openRec=k=>document.dispatchEvent(new CustomEvent('open-rec',{detail:k}));
const hook=(sel,t)=>sel.attr('tabindex',0).on('mousemove',(e,d)=>tip(e.clientX,e.clientY,t(d))).on('mouseleave',()=>tip()).on('keydown',(e,d)=>{if(e.key==='Enter')e.currentTarget.dispatchEvent(new MouseEvent('click',{bubbles:true}))});
let sim=null;
// Oculta las etiquetas que chocan con otra más importante o con otro nodo.
function tidy(texts,prio,wants){ const T=[...texts.nodes()].map(n=>({n,d:n.__data__})).sort((a,b)=>prio(b.d)-prio(a.d)), used=[];
  for(const {n,d} of T){ n.style.display=''; if(!wants(d)){n.style.display='none';continue} const b=n.getBoundingClientRect(); if(used.some(u=>b.left<u.right&&b.right>u.left&&b.top<u.bottom&&b.bottom>u.top)) n.style.display='none'; else used.push(b); } }
export function draw(){
  sim?.stop(); const el=$('#g'); if(!el) return; if(!globalThis.d3){el.outerHTML='<p class="none" style="padding:20px">La librería de gráficos no ha cargado. Recarga la página.</p>';return}
  const d3=globalThis.d3, W=el.clientWidth||800, H=el.clientHeight||560, svg=d3.select(el), root=svg.append('g'); svg.attr('viewBox',[0,0,W,H]);
  const zoom=d3.zoom().scaleExtent([.4,10]).on('zoom',e=>{root.attr('transform',e.transform);root.style('--k',e.transform.k);onz?.(e.transform.k)}); let onz=null; svg.call(zoom);
  const v=UI.f.net||'map', orgN=p=>arr(p.orgs).map(o=>rec('orgs',o)?.name).filter(Boolean).join(', ');
  const force=(nodes,links,fx,fy,label)=>{
    const L=root.append('g').selectAll('line').data(links).join('line').attr('stroke','var(--soft)').attr('stroke-opacity',.55).attr('stroke-width',1.5).attr('stroke-dasharray',l=>l.level==='documentada'?null:'4 4');
    const N=root.append('g').selectAll('g').data(nodes).join('g').attr('class','node').call(d3.drag().on('start',(e,d)=>{if(!e.active)sim.alphaTarget(.2).restart();d.fx=d.x;d.fy=d.y}).on('drag',(e,d)=>{d.fx=e.x;d.fy=e.y}).on('end',(e,d)=>{if(!e.active)sim.alphaTarget(0);d.fx=d.fy=null}));
    N.append('circle').attr('r',d=>d.r).attr('fill',d=>d.color); const t=root.append('g').style('pointer-events','none').selectAll('text').data(nodes).join('text').attr('dy',d=>d.r+13).attr('text-anchor','middle').text(d=>d.label), names=(k)=>tidy(t,d=>d.r,d=>label(d)||k>1.6); let zk=1;
    onz=k=>{zk=k;t.style('font-size',12/Math.max(1,k*.8)+'px');names(k)};
    hook(N,d=>d.tip); N.on('click',(e,d)=>d.open&&openRec(d.open));
    const tick=()=>{nodes.forEach(d=>{d.x=Math.max(d.r+4,Math.min(W-d.r-4,d.x));d.y=Math.max(d.r+4,Math.min(H-d.r-16,d.y))});L.attr('x1',d=>d.source.x).attr('y1',d=>d.source.y).attr('x2',d=>d.target.x).attr('y2',d=>d.target.y);N.attr('transform',d=>`translate(${d.x},${d.y})`);t.attr('x',d=>d.x).attr('y',d=>d.y)};
    sim=d3.forceSimulation(nodes).force('l',d3.forceLink(links).id(d=>d.id).distance(nodes.length<45?120:70).strength(.25)).force('c',d3.forceCollide(d=>d.r+(label(d)?15:5)).iterations(2)).force('q',d3.forceManyBody().strength(nodes.length<45?-420:-45)).force('x',d3.forceX(fx).strength(.13)).force('y',d3.forceY(fy).strength(.15)).stop();
    for(let i=0;i<220;i++) sim.tick(); tick(); onz(1); sim.on('tick',tick).on('end',()=>names(zk));
  };
  const node=p=>({id:p.id,label:p.name,color:G[group(p)][2],r:5+imp(p)*3,imp:imp(p),g:group(p),open:'people:'+p.id,tip:`${p.name}${p.title?' · '+p.title:''}${orgN(p)?' · '+orgN(p):''}`});
  const edges=ids=>[...S.eff.links.values()].filter(l=>ids.has(l.a)&&ids.has(l.b)).map(l=>({source:l.a,target:l.b,level:l.level}));
  if(v==='map'){
    const f=UI.f; let ps=all('people'), note;
    if(f.center&&rec('people',f.center)){ const c=f.center, ids=new Set([c]), extra=[], el2=[];
      for(const l of S.eff.links.values()) if(l.a===c||l.b===c) ids.add(l.a===c?l.b:l.a);
      for(const [k,col] of [['deals','var(--ink)'],['projects','var(--soft)']]) for(const d of S.eff[k].values()){const pp=itemPeople(k,d);if(!pp.includes(c))continue;extra.push({id:k+d.id,label:d.name,color:col,r:9,open:k+':'+d.id,tip:(k==='deals'?'Deal: ':'Proyecto: ')+d.name});pp.forEach(p=>{if(rec('people',p)){ids.add(p);el2.push({source:k+d.id,target:p,level:'documentada'})}})}
      for(const o of arr(rec('people',c).orgs)) if(rec('orgs',o)){extra.push({id:'o'+o,label:rec('orgs',o).name,color:'var(--accent)',r:10,open:'orgs:'+o,tip:'Organización: '+rec('orgs',o).name});el2.push({source:'o'+o,target:c,level:'documentada'})}
      const ns=[...ids].map(i=>rec('people',i)).filter(Boolean).map(node); ns.find(n=>n.id===c).r=26; ns.push(...extra);
      force(ns,[...edges(ids),...el2],W/2,H/2,()=>true); note=`Vista centrada en ${rec('people',c).name}. Negro: deals; gris: proyectos; rojo: organizaciones.`;
    } else { const min=+(f.min??3); ps=ps.filter(p=>imp(p)>=min&&(f.grp===undefined||f.grp===''||group(p)===+f.grp)).sort((a,b)=>imp(b)-imp(a)); const tot=ps.length; ps=ps.slice(0,110); const ids=new Set(ps.map(p=>p.id));
      const pos=[[.2,.27],[.5,.24],[.8,.35],[.76,.8],[.45,.78],[.17,.76]], one=f.grp!==undefined&&f.grp!=='';
      force(ps.map(node),edges(ids),d=>one?W/2:pos[d.g][0]*W,d=>one?H/2:pos[d.g][1]*H,d=>d.imp>=(ps.length>60?5:4)||ps.length<30); note=`${ps.length} de ${tot} personas con este filtro. Acerca para ver más nombres; elige una persona para centrar la vista.`; }
    $('#gn').textContent=note;
  }
  if(v==='circles'){ const m=new Map(); for(const p of all('people')) for(const c of arr(p.circles)) if(c!=='trabajo') (m.get(c)||m.set(c,[]).get(c)).push(p);
    const cs=[...m].sort((a,b)=>b[1].length-a[1].length); packed(cs.map(([k,l])=>({name:k,ps:l})),null); }
  if(v==='org'){ const m=new Map(); for(const p of all('people')) for(const o of arr(p.orgs)) if(rec('orgs',o)) (m.get(o)||m.set(o,[]).get(o)).push(p);
    const os=[...m].sort((a,b)=>b[1].length-a[1].length||rec('orgs',a[0]).name.localeCompare(rec('orgs',b[0]).name));
    packed(os.slice(0,70).map(([o,l])=>({name:rec('orgs',o).name,id:o,ps:l})),d=>pane(d.id)); const pane=o=>{const l=m.get(o)||[];$('#pane').innerHTML=o?`<h2>${esc(rec('orgs',o).name)}</h2><p>${lk('orgs',o,'Abrir organización')}</p>${list(l.sort((a,b)=>imp(b)-imp(a)).map(p=>li(lk('people',p.id),esc(p.title||'Cargo sin confirmar'))))}`:`<h2>${os.length} organizaciones</h2>${list(os.map(([k,l])=>`<li><div><button class="lk" data-orgpick="${esc(k)}">${esc(rec('orgs',k).name)}</button></div><div class="r">${l.length}</div></li>`))}`; $('#pane').querySelectorAll('[data-orgpick]').forEach(b=>b.onclick=()=>pane(b.dataset.orgpick))}; pane(UI.f.org&&m.has(UI.f.org)?UI.f.org:null); }
  function packed(gs,pick){ if(!gs.length){root.append('text').attr('x',W/2).attr('y',H/2).attr('text-anchor','middle').text('Sin datos con este ámbito.');return}
    const h=d3.pack().size([W,H]).padding(d=>d.depth?3:9)(d3.hierarchy({ch:gs.map(g=>({...g,ch:g.ps.map(p=>({p}))}))},d=>d.ch).sum(d=>d.p?3+imp(d.p):0).sort((a,b)=>b.value-a.value));
    const O=root.append('g').selectAll('g').data(h.children).join('g').attr('class','node'); O.append('circle').attr('cx',d=>d.x).attr('cy',d=>d.y).attr('r',d=>d.r).attr('fill','var(--bg)').style('stroke','var(--rule)');
    hook(O,d=>`${d.data.name}: ${d.data.ps.length} personas`); O.on('click',(e,d)=>{pick?.(d.data);const k=Math.min(8,H/(d.r*2.4));svg.transition().duration(matchMedia('(prefers-reduced-motion:reduce)').matches?0:450).call(zoom.transform,d3.zoomIdentity.translate(W/2-d.x*k,H/2-d.y*k).scale(k))});
    const N=root.append('g').selectAll('g').data(h.leaves().filter(d=>d.data.p)).join('g').attr('class','node'); N.append('circle').attr('cx',d=>d.x).attr('cy',d=>d.y).attr('r',d=>d.r).attr('fill',d=>G[group(d.data.p)][2]).style('stroke-width',.5); hook(N,d=>node(d.data.p).tip); N.on('click',(e,d)=>openRec('people:'+d.data.p.id));
    const t=O.append('text').attr('x',d=>d.x).attr('y',d=>d.y-d.r+4).attr('text-anchor','middle').text(d=>d.data.name), t2=N.append('text').attr('x',d=>d.x).attr('y',d=>d.y).attr('text-anchor','middle').text(d=>d.data.p.name.split(' ').slice(0,2).join(' '));
    const TL=root.append('g').style('pointer-events','none'); t.nodes().concat(t2.nodes()).forEach(n=>TL.node().append(n));
    onz=k=>{t.style('font-size',13/k+'px').style('stroke-width',3/k);t2.style('font-size',11/k+'px').style('stroke-width',2.5/k);tidy(t,d=>d.r,d=>d.r*k>30);tidy(t2,d=>d.r,d=>d.r*k>19)}; onz(1); }
  if(v==='geo') geo();
  async function geo(){ const m=new Map(), noc=new Map(); let un=0; for(const p of all('people')){ const xy=p.city&&cityXY(p.city); if(xy){const k=cityKey(p.city);(m.get(k)||m.set(k,{name:p.city,xy,ps:[]}).get(k)).ps.push(p)} else if(p.country){const k=countryKey(p.country);(noc.get(k)||noc.set(k,{name:p.country,ps:[]}).get(k)).ps.push(p)} else un++; }
    const cs=[...m.values()].sort((a,b)=>b.ps.length-a.ps.length), pr=d3.geoNaturalEarth1().rotate([-20,0]).fitExtent([[60,60],[W-60,H-60]],{type:'MultiPoint',coordinates:cs.length>1?cs.map(c=>c.xy):[[-90,55],[130,-30]]}), path=d3.geoPath(pr);
    const pane=g=>{const el=$('#pane');if(!el)return;el.innerHTML=g?`<p><button class="lk" id="gb">Todas las ciudades</button></p><h2>${esc(g.name)}</h2><p class="soft">Con quién podrías reunirte, por importancia.</p>${list(g.ps.sort((a,b)=>imp(b)-imp(a)).map(p=>li(lk('people',p.id),esc([p.title,orgN(p)].filter(Boolean).join(' · ')),p.lastContact?day(p.lastContact):'')))}`:`<h2>${cs.length} ciudades</h2>${list([...cs,...[...noc.values()].map(x=>({...x,c:1}))].map((g,i)=>`<li><div><button class="lk" data-i="${i}">${esc(g.name)}</button>${g.c?'<small>país, ciudad sin confirmar</small>':''}</div><div class="r">${g.ps.length}</div></li>`))}<p class="soft" style="margin-top:10px">${un} personas sin ubicación documentada.</p>`; const a=[...cs,...noc.values()]; el.querySelectorAll('[data-i]').forEach(b=>b.onclick=()=>pane(a[b.dataset.i])); $('#gb')&&($('#gb').onclick=()=>pane())};
    pane(); try{const w=await (await fetch('world.json')).json(); root.append('g').selectAll('path').data(globalThis.topojson.feature(w,w.objects.countries).features).join('path').attr('d',path).attr('fill','var(--bg)').attr('stroke','var(--rule)').attr('stroke-width',.6)}catch{}
    const N=root.append('g').selectAll('g').data(cs).join('g').attr('class','node').attr('transform',d=>`translate(${pr(d.xy)})`), c=N.append('circle').attr('fill','var(--A)').attr('fill-opacity',.8), t=N.append('text').attr('text-anchor','middle').text(d=>`${d.name} ${d.ps.length}`); const R=d=>4+Math.sqrt(d.ps.length)*3;
    onz=k=>{const s=1/Math.pow(k,.8);c.attr('r',d=>R(d)*s);t.attr('y',d=>-(R(d)+4)*s).style('font-size',12*s+'px').style('stroke-width',3*s);tidy(t,d=>d.ps.length,()=>true)}; onz(1); hook(N,d=>`${d.name}: ${d.ps.length}`); N.on('click',(e,d)=>pane(d)); }
  if(v==='deal'){ const d=rec('deals',UI.f.deal); if(!d) return; const ps=dealPeople(d).map(i=>rec('people',i)).filter(Boolean), ids=new Set(ps.map(p=>p.id)); const ns=ps.map(p=>({...node(p),r:12,label:`${p.name} (${roleOf(d,p.id)})`,tip:`${p.name}: ${roleOf(d,p.id)}`})); ns.push({id:'*',label:d.name,color:'var(--ink)',r:26,open:'deals:'+d.id,tip:d.name}); const ls=[...edges(ids),...ps.map(p=>({source:'*',target:p.id,level:'documentada'}))];
    for(const o of uniq([...arr(d.orgs),...ps.flatMap(p=>arr(p.orgs))])) if(rec('orgs',o)){ns.push({id:'o'+o,label:rec('orgs',o).name,color:'var(--accent)',r:9,open:'orgs:'+o,tip:rec('orgs',o).name});if(arr(d.orgs).includes(o))ls.push({source:'*',target:'o'+o,level:'documentada'});ps.filter(p=>arr(p.orgs).includes(o)).forEach(p=>ls.push({source:p.id,target:'o'+o,level:'documentada'}))} force(ns,ls,W/2,H/2,()=>true); }
}
