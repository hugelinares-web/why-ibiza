// Extremo a extremo de la aplicación propia: passkey, base cifrada, copia, asistente, Outlook, WhatsApp y tarea diaria. npm run web [-- capturas copia.json]
import {createRequire} from 'node:module'; import assert from 'node:assert/strict'; import {readFile} from 'node:fs/promises'; import {start} from './server.mjs'; import {seed} from './seed.mjs';
const {chromium,devices}=createRequire(import.meta.url)('playwright'), [,,shots,file]=process.argv, sv=await start(), O=sv.origin, J={'content-type':'application/json',origin:O}, post=(p,b,h={})=>fetch(O+'/api'+p,{method:'POST',headers:{...J,...h},body:JSON.stringify(b)});
// sin sesión no se ve ni se escribe nada
for(const p of ['/db','/tools','/host']) assert.equal((await fetch(O+'/api'+p)).status,401,p);
for(const p of ['/db','/tool','/ai','/ai/json','/ms/connect','/ms/disconnect','/device/code','/device/remove','/logout']) assert.equal((await post(p,{})).status,401,p);
assert.equal((await post('/auth/login-options',{},{origin:'https://malo.test'})).status,403); assert.equal((await fetch(O+'/api/cron')).status,401); assert.equal((await fetch(O+'/api/ms/callback?state=x&code=y')).status,400);
assert.equal((await post('/auth/register-options',{code:'incorrecto'})).status,403);
const b=await chromium.launch(), errs=[], ctx=await b.newContext({...devices['iPhone 15'],timezoneId:'Asia/Dubai'}), p=await ctx.newPage(); p.setDefaultTimeout(8000); p.on('pageerror',e=>errs.push(e.message)); p.on('console',m=>m.type()==='error'&&errs.push(m.text()));
const cdp=await ctx.newCDPSession(p); await cdp.send('WebAuthn.enable'); await cdp.send('WebAuthn.addVirtualAuthenticator',{options:{protocol:'ctap2',transport:'internal',hasResidentKey:true,hasUserVerification:true,isUserVerified:true,automaticPresenceSimulation:true}});
await p.goto(O); await p.waitForSelector('#gate'); if(shots) await p.screenshot({path:shots+'/w-login.png'});
await p.fill('#g-code',sv.env.SETUP_CODE); await p.click('#gate .btn.q'); await p.waitForSelector('#gate',{state:'detached'}); await p.waitForSelector('#view h1');
assert.equal((await post('/auth/register-options',{code:sv.env.SETUP_CODE})).status,403,'el código de alta es de un solo uso');
// restaurar la copia
const s=seed(), data=file?JSON.parse(await readFile(file)):{version:1,at:new Date().toISOString(),data:Object.fromEntries(Object.entries({...s,meta:{...s.meta,config:{...s.meta.config,email:'me@x.test'}}}).map(([c,m])=>[c,Object.entries(m).map(([id,d])=>({id,...d}))]))}; const N=data.data.people.length;
await p.evaluate(()=>location.hash='system'); await p.waitForSelector('#host li'); await p.setInputFiles('#imp',{name:'c.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))}); await p.click('#go'); await p.waitForFunction(n=>document.querySelector('.figs b')?.textContent===String(n),N,{timeout:30000});
const raw=(await sv.g.query('select data from docs where data is not null')).rows.map(r=>r.data).join(''); assert.ok(raw.length>1000&&!raw.includes(data.data.people[0].name),'cifrado en reposo');
// recargar conserva sesión y datos
await p.evaluate(()=>location.hash='dashboard'); await p.reload(); await p.waitForSelector('.top3');
for(const r of ['dashboard','relationships','network','deals','projects','tasks','family','self','assistant','review','system']){await p.evaluate(r=>location.hash=r,r);await p.waitForTimeout(r==="network"?900:200);assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'desborda '+r);if(shots)await p.screenshot({path:`${shots}/w-${r}.png`})}
if(shots){ const d=await (await b.newContext({storageState:await ctx.storageState(),viewport:{width:1440,height:900},deviceScaleFactor:2,timezoneId:'Asia/Dubai'})).newPage(); await d.goto(O); await d.waitForSelector('#nav a'); for(const r of ['dashboard','network','relationships','deals']){ await d.evaluate(r=>location.hash=r,r); await d.waitForTimeout(1500); await d.screenshot({path:`${shots}/d-${r}.png`}); } await d.close(); }
await p.evaluate(()=>location.hash='relationships'); await p.click('[data-act=filters]'); await p.waitForSelector('.filt.open #f-rel',{state:'visible'}); if(shots) await p.screenshot({path:shots+'/w-filters.png'}); await p.selectOption('#f-sort','az'); assert.match(await p.textContent('.fb'),/Ocultar \(1\)/); await p.click('[data-act=filters]'); assert.equal(await p.isVisible('#f-rel'),false); await p.evaluate(()=>location.hash='network'); if(await p.$('[data-act=wholenet]')){ await p.click('[data-act=wholenet]'); await p.waitForTimeout(900); assert.equal(await p.locator('[data-act=wholenet]').count(),0); if(shots) await p.screenshot({path:shots+'/w-net-all.png'}); } assert.ok(await p.locator('#g .node').count()>1);
await p.evaluate(()=>location.hash='dashboard'); await p.click('[data-menu]'); await p.waitForSelector('#nav #links a'); if(shots) await p.screenshot({path:shots+'/w-menu.png'}); await p.click('#links a[href="#family"]'); await p.waitForFunction(()=>!document.body.classList.contains('menu')); await p.click('[data-tab=deals]'); await p.waitForFunction(()=>location.hash==='#deals');
// Outlook
await p.evaluate(()=>location.hash='system'); await p.waitForSelector('[data-host=ms-on]'); const state=await p.evaluate(async()=>new URL((await (await fetch('/api/ms/connect',{method:'POST',headers:{'content-type':'application/json'},body:'{}'})).json()).url).searchParams.get('state'));
if(!file){ await p.goto(`${O}/api/ms/callback?state=${state}&code=c`); await p.waitForSelector('text=Conectado: me@x.test'); assert.equal((await fetch(`${O}/api/ms/callback?state=${state}&code=c`)).status,400,'estado de un solo uso');
  // asistente con herramienta local
  await p.evaluate(()=>location.hash='assistant'); await p.fill('#askt','¿Quién es Ana?'); await p.click('#ask .btn'); await p.waitForSelector('#msgs [data-open="people:p0"]'); assert.equal(sv.seen.ai[1].messages[1].content[0].type,'thinking'); assert.match(sv.seen.ai[1].messages[2].content[0].content,/Ana Prueba/); if(shots) await p.screenshot({path:shots+'/w-chat.png'});
  // herramienta fuera de la lista
  assert.equal(await p.evaluate(async()=>(await fetch('/api/tool',{method:'POST',headers:{'content-type':'application/json'},body:'{"tool":"send-text-message"}'})).status),403);
  // tarea diaria en el servidor: escribe y respeta la separación de correcciones; dos pasadas seguidas
  for(let i=0;i<2;i++){const r=await fetch(O+'/api/cron',{headers:{authorization:'Bearer '+sv.env.CRON_SECRET}}), j=await r.json(); assert.equal(r.status,200,JSON.stringify(j)); assert.equal(j.errors,0,JSON.stringify(j)); assert.equal(j.by,'diaria'); if(!i) assert.equal(j.auto+j.review,1)}
  assert.ok(sv.seen.graph.every(x=>x.startsWith('GET ')));
  await p.reload(); await p.waitForSelector('#askt');
  assert.ok(await p.evaluate(async()=>JSON.stringify(await (await fetch('/api/db?since=0')).json()).includes('Recibir contrato de Ben')));
  // salir y volver con Face ID
  await p.evaluate(()=>location.hash='system'); await p.click('[data-host=out]'); await p.waitForSelector('#g-in'); assert.equal(await p.locator('#view h1').count(),0); await p.click('#g-in'); await p.waitForSelector('#gate',{state:'detached'}); await p.waitForSelector('#view h1'); }
assert.deepEqual(errs.filter(e=>!/status of 40[13]/.test(e)),[]); await b.close(); sv.close(); console.log('WEB OK'); process.exit(0);
