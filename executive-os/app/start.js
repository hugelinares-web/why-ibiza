// Arranque como aplicación propia: acceso con passkey y conexión con la API privada (/api).
const $=s=>document.querySelector(s), esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
let gate=null;
export async function api(path,body,opt={}){
  let r; try{r=await fetch('/api'+path,{method:body===undefined?'GET':'POST',headers:body===undefined?{}:{'content-type':'application/json'},body:body===undefined?undefined:JSON.stringify(body),credentials:'same-origin',...opt})}catch(e){if(e.name==='AbortError')throw e;throw Object.assign(Error('Sin conexión'),{code:'offline'})}
  if(r.ok) return opt.raw?r:r.json();
  const j=await r.json().catch(()=>({})); if(r.status===401&&!path.startsWith('/auth')) lock(); throw Object.assign(Error(j.error||'Error '+r.status),{code:j.code||'http_'+r.status,status:r.status});
}
const wa=()=>globalThis.SimpleWebAuthnBrowser, human=e=>e?.name==='NotAllowedError'?'Has cancelado o ha caducado la verificación.':e?.name==='InvalidStateError'?'Este dispositivo ya está autorizado.':e.message;
export async function enroll(code){const {options,cid}=await api('/auth/register-options',{code});const response=await wa().startRegistration({optionsJSON:options});const ua=navigator.userAgent;await api('/auth/register',{code,cid,response,name:/iPhone/.test(ua)?'iPhone':/iPad/.test(ua)?'iPad':/Mac/.test(ua)?'Mac':/Windows/.test(ua)?'Windows':'Dispositivo'})}
async function login(){const {options,cid}=await api('/auth/login-options',{});const response=await wa().startAuthentication({optionsJSON:options});await api('/auth/login',{cid,response})}
function lock(first){ if(gate) return; gate=document.createElement('div');gate.id='gate';gate.innerHTML=`<form><h1>Executive OS</h1><p class="soft">Acceso privado con Face ID, Touch ID o tu llave de seguridad.</p><button type="button" class="btn" id="g-in">Entrar</button><details ${first?'open':''}><summary>${first?'Primer acceso':'Autorizar este dispositivo'}</summary><label>Código de alta<input id="g-code" autocomplete="off" autocapitalize="off" spellcheck="false"></label><button class="btn q">Autorizar</button></details><p id="g-err" class="late" role="alert"></p></form>`; if(first)gate.querySelector('#g-in').hidden=true; document.body.append(gate); document.body.classList.add('locked');
  const run=async f=>{const b=gate.querySelectorAll('button');b.forEach(x=>x.disabled=true);$('#g-err').textContent='';try{await f();location.reload()}catch(e){$('#g-err').textContent=human(e)}finally{b.forEach(x=>x.disabled=false)}};
  $('#g-in').onclick=()=>run(login); gate.querySelector('form').onsubmit=e=>{e.preventDefault();run(()=>enroll($('#g-code').value.trim()))}; }
async function sample(messages,{tools=[],signal,onText}={}){
  const T=tools.map(t=>({name:t.name,description:t.description,input_schema:t.inputSchema})), ms=[...messages]; let text='';
  for(let i=0;i<12;i++){ let r; try{r=await api('/ai',{messages:ms,tools:T},{raw:true,signal})}catch(e){throw e.name==='AbortError'?{code:'cancelled',text}:Object.assign(e,{text})}
    const rd=r.body.getReader(), dec=new TextDecoder(); let buf='', msg=null; if(text) text+='\n\n';
    try{for(;;){const {done,value}=await rd.read();if(done)break;buf+=dec.decode(value,{stream:true});let n;while((n=buf.indexOf('\n'))>=0){const o=JSON.parse(buf.slice(0,n));buf=buf.slice(n+1);if(o.text){text+=o.text;onText?.({text})}if(o.error)throw Object.assign(Error(o.error),{text});if(o.message)msg=o.message}}}catch(e){throw e.name==='AbortError'?{code:'cancelled',text}:e}
    if(!msg) throw Object.assign(Error('Respuesta interrumpida'),{text}); if(msg.stop_reason==='refusal') throw Object.assign(Error('Claude ha declinado esta petición'),{text});
    if(msg.stop_reason!=='tool_use') return {text:text.trim(),truncated:msg.stop_reason==='max_tokens'};
    const uses=msg.content.filter(b=>b.type==='tool_use'); ms.push({role:'assistant',content:msg.content});
    ms.push({role:'user',content:await Promise.all(uses.map(async u=>{try{const t=tools.find(x=>x.name===u.name);if(!t)throw Error('Herramienta desconocida');for(const k of t.inputSchema.required||[])if(typeof u.input?.[k]!=='string')throw Error('Falta '+k);const v=await t.execute(u.input);return {type:'tool_result',tool_use_id:u.id,content:(typeof v==='string'?v:JSON.stringify(v)??'').slice(0,60000)||'Sin resultados'}}catch(e){return {type:'tool_result',tool_use_id:u.id,is_error:true,content:String(e.message||e.code)}}}))}); }
  return {text:text.trim(),truncated:true};
}
sample.json=prompt=>api('/ai/json',{prompt});
async function save({filename,data}){ const f=new File([data],filename,{type:data.type}); if(/iPhone|iPad/.test(navigator.userAgent)&&navigator.canShare?.({files:[f]})){try{return await navigator.share({files:[f]})}catch(e){if(e.name==='AbortError')return}} const a=document.createElement('a');a.href=URL.createObjectURL(f);a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),6e4); }
/* panel de Sistema */
let info=null;
const panel=()=>{ if(!info){api('/host').then(i=>{info=i;draw()},()=>{});return '<div id="host"><p class="soft">Cargando…</p></div>'} return `<div id="host">${body()}</div>`; };
const draw=()=>{const h=$('#host');if(h)h.innerHTML=body()};
const st=(ok,t)=>`<span class="${ok?'ok':'warn'}">${t}</span>`;
const body=()=>`<ul class="list"><li><b>Outlook</b> ${info.ms?st(1,'Conectado: '+esc(info.ms)):st(0,'Sin conectar')} ${info.ms?'<button class="lk" data-host="ms-off">Desconectar</button>':info.msReady?'<button class="lk" data-host="ms-on">Conectar</button>':'<span class="soft">falta registrar la app en Microsoft</span>'}</li><li><b>WhatsApp</b> ${info.whatsapp?st(1,'Configurado'):st(0,'Sin configurar')}</li><li><b>Asistente</b> ${info.ai?st(1,'Configurado'):st(0,'Sin configurar')}</li><li><b>Sincronización diaria</b> ${info.daily?st(1,'Activa'):st(0,'Sin configurar')}</li></ul>
<h3>Dispositivos</h3><ul class="list">${info.devices.map(d=>`<li><b>${esc(d.name)}</b> <span class="soft">desde ${esc(d.at.slice(0,10))}</span> <button class="lk" data-host="dev-off" data-id="${esc(d.id)}">Quitar</button></li>`).join('')}</ul><p><button class="btn q" data-host="dev-new">Añadir otro dispositivo</button> <button class="btn q" data-host="out">Cerrar sesión</button> <button class="btn q" data-host="out-all">Cerrar en todos</button></p><p id="h-msg" role="status"></p>`;
document.addEventListener('click',async e=>{const b=e.target.closest('[data-host]');if(!b)return;const a=b.dataset.host,m=t=>{$('#h-msg').textContent=t};b.disabled=true;try{
  if(a==='ms-on')location.href=(await api('/ms/connect',{})).url; if(a==='ms-off'){await api('/ms/disconnect',{});info=await api('/host');draw()}
  if(a==='dev-new')m('Abre esta dirección en el otro dispositivo, elige «Autorizar este dispositivo» y escribe '+(await api('/device/code',{})).code+'. Caduca en 10 minutos.');
  if(a==='dev-off'){if(b.dataset.sure){await api('/device/remove',{id:b.dataset.id});location.reload()}else{b.dataset.sure=1;b.textContent='Confirmar: quitar y cerrar todas las sesiones'}}
  if(a==='out'||a==='out-all'){await api('/logout',{all:a==='out-all'});location.reload()}
}catch(x){m(x.message)}finally{b.disabled=false}});
if(globalThis.claude) await import('./main.js');
else { const s=await api('/session').catch(e=>({err:e}));
  if(s.err) $('#view').innerHTML=`<p class="load">${esc(s.err.message)}. Comprueba la red y vuelve a abrir la aplicación.</p>`;
  else if(!s.ok) lock(s.empty);
  else { const {makeDb}=await import('./bridge.js'), db=makeDb({load:r=>api('/db?since='+r),write:ops=>api('/db',{ops})});
    const mcp={listTools:()=>api('/tools'),callTool:(_,tool,input)=>api('/tool',{tool,input})}, all={db,mcp,sample,downloads:{save}};
    globalThis.claude={use:async n=>all[n]??null}; globalThis.__host={panel};
    const again=()=>{if(!document.hidden&&!gate)db.refresh().catch(()=>{})}; document.addEventListener('visibilitychange',again); setInterval(again,60000);
    await import('./main.js'); const q=new URLSearchParams(location.search); if(q.has('ms')) history.replaceState(null,'','/#system'); } }
