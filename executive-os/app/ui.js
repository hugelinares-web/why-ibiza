import {S} from './store.js'; import {arr,AREAS,daysSince,daysTo,isoLocal,parseDay,wordy,norm} from './core.js';
export const $=(s,e=document)=>e.querySelector(s);
export const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const day=(s,y)=>{const d=parseDay(s);return d?d.toLocaleDateString('es-ES',{day:'numeric',month:'short',...(y||d.getFullYear()!==new Date().getFullYear()?{year:'numeric'}:{})}):''};
export const ago=s=>{const n=daysSince(s);return n==null?'sin fecha':n<=0?'hoy':n===1?'ayer':n<60?`hace ${n} d`:`hace ${Math.round(n/30)} meses`};
export const due=s=>{const n=daysTo(s);return n==null?'':`<span class="${n<0?'late':n<=3?'warn':''}">${n<0?`vencida ${day(s)}`:n===0?'hoy':n===1?'mañana':day(s)}</span>`};
export const rec=(c,id)=>S.eff[c]?.get(id);
export const nm=(id)=>id==='hugo'?'Tú':rec('people',id)?.name||id;
export const lk=(c,id,t,k='')=>rec(c,id)?`<button class="lk ${k}" data-open="${esc(c+':'+id)}">${esc(t??rec(c,id).name??rec(c,id).title)}</button>`:esc(t??id);
export const people=(ids,n=4)=>{const a=arr(ids).filter(i=>rec('people',i));return a.slice(0,n).map(i=>lk('people',i)).join(', ')+(a.length>n?` y ${a.length-n} más`:'')};
export const area=a=>AREAS[a]?`<span class="ar" style="--c:var(--${a})">${AREAS[a]}</span>`:'';
export const money=v=>v&&typeof v.amount==='number'?`${esc(v.currency||'')} ${wordy(v.amount)}`:'';
export const asunto=id=>rec('deals',id)?lk('deals',id):rec('projects',id)?lk('projects',id):'';
export const safe=u=>/^https:\/\//.test(u||'')?u:null;
export const SRC={whatsapp:'WhatsApp',outlook:'Outlook','outlook-cal':'Calendario',gmail:'Gmail',gcal:'Google Calendar',granola:'Granola',notion:'Notion',strava:'Strava',doc:'Documento'};
export const evid=l=>arr(l).length?`<ul class="l">${arr(l).map(e=>{const u=safe(e.url)||safe(e.ref);return `<li><div>${esc(e.n||'Referencia')}<small>${esc(SRC[e.s]||e.s)} · ${esc(day(e.d,1))}</small></div>${u?`<a class="r" href="${esc(u)}" target="_blank" rel="noopener">Abrir</a>`:''}</li>`}).join('')}</ul>`:'<p class="soft">Sin fuente registrada.</p>';
export const li=(main,sub,right='',pre='')=>`<li>${pre}<div>${main}${sub?`<small>${sub}</small>`:''}</div>${right?`<div class="r">${right}</div>`:''}</li>`;
export const list=(rows,none='Nada pendiente aquí.')=>rows.length?`<ul class="l">${rows.join('')}</ul>`:`<p class="none">${none}</p>`;
export const opts=(l,v)=>l.map(o=>{const [k,t]=Array.isArray(o)?o:[o,o];return `<option value="${esc(k)}"${String(k)===String(v??'')?' selected':''}>${esc(t)}</option>`}).join('');
export const taskRow=t=>li(lk('tasks',t.id,t.title,'st'),[area(t.area),t.owner&&t.owner!=='hugo'?lk('people',t.owner):'',t.waitingOn?'espera a '+(t.waitingOn==='hugo'?'ti':lk('people',t.waitingOn)):'',asunto(t.project)].filter(Boolean).join(' · '),due(t.due)||(t.since?'desde '+day(t.since):''),`<input type="checkbox" class="chk" data-done="${esc(t.id)}" ${t.status==='done'?'checked':''} aria-label="Completar ${esc(t.title)}">`);
let tt=0;export function toast(m,undo){const e=$('#toast');e.textContent=m;if(undo){const b=document.createElement('button');b.textContent='Deshacer';b.onclick=async()=>{await undo();e.classList.remove('on')};e.append(b)}e.classList.add('on');clearTimeout(tt);tt=setTimeout(()=>e.classList.remove('on'),undo?7000:3500)}
export const fail=e=>toast('No se ha guardado: '+(e?.code==='quota_exceeded'?'almacén lleno':e?.message||e?.code||'error'));
export const tip=(x,y,h)=>{const e=$('#tip');if(!h){e.hidden=true;return}e.textContent=h;e.hidden=false;e.style.left=Math.min(x+12,innerWidth-e.offsetWidth-8)+'px';e.style.top=Math.min(y+14,innerHeight-e.offsetHeight-8)+'px'};
/* Ámbito: separa empresas, familia y patrimonio al trabajar o compartir pantalla */
export const UI={route:'dashboard',scope:'todo',f:{}};
export const inScope=(c,d)=>{const s=UI.scope;if(s==='todo')return true;const as=[d.area,...arr(d.areas)].filter(Boolean);
  if(s==='pro')return c==='people'?(+d.impPro||0)>0:c==='deals'?d.entity!=='Personal':as.length?as.some(a=>a==='A'||a==='B')&&d.entity!=='Personal':true;
  if(s==='per')return c==='people'?(+d.impPersonal||0)>0:c==='deals'?d.entity==='Personal':as.length?as.some(a=>a==='C'||a==='D')||d.entity==='Personal':false;
  const e=norm(s); if(c==='tasks'){const p=rec('deals',d.project)||rec('projects',d.project);return norm(d.entity||p?.entity)===e} if(c==='people')return [...S.eff.deals.values(),...S.eff.projects.values()].some(x=>norm(x.entity)===e&&[...arr(x.people),...arr(x.team),x.owner,...arr(x.parties).map(p=>p.p)].includes(d.id)); return norm(d.entity)===e};
export const all=c=>[...S.eff[c].values()].filter(d=>inScope(c,d));
export const today=()=>isoLocal();

/* Nombres visibles de valores guardados; el dato no cambia */
const ES={fundraising:'captación de fondos','m&a':'fusiones y adquisiciones',advisory:'asesoría',prospect:'prospecto'};
export const es=v=>ES[v]||v||'';
export const phone=()=>matchMedia('(max-width:820px)').matches;
/* Barra de filtros: en el móvil quedan tras un botón que indica cuántos hay activos */
export const filt=(lead,more,keys,tail='')=>{const n=keys.filter(k=>UI.f[k]).length,o=!!UI.f.fo;return `<div class="bar filt${o?' open':''}">${lead}<button class="btn q fb" data-act="filters" aria-expanded="${o}">${o?'Ocultar':'Filtrar'}${n?` (${n})`:''}</button><div class="more">${more}</div>${tail}</div>`};
export const add=(act,t)=>`<button class="btn q add" data-act="${act}" aria-label="${t}"><span>${t}</span></button>`;
